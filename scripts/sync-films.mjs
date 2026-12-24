#!/usr/bin/env node
/**
 * Sync watched films and series metadata + posters from TMDB and format
 * local 320x480 WebP covers using ImageMagick (`magick`).
 *
 * Usage:
 *   pnpm run films:sync -- --limit 10          # test a small batch first
 *   pnpm run films:sync -- --dry-run --limit 5 # preview matches without writing
 *   pnpm run films:sync -- --only anora-2024   # refresh one specific entry
 *   pnpm run films:sync -- --force             # re-sync all entries
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const FILMS_JSON = join(ROOT, 'src/data/films.json');
const POSTERS_DIR = join(ROOT, 'public/films');

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const lines = readFileSync(filePath, 'utf8').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(join(ROOT, '.env.local'));
loadEnvFile(join(ROOT, '.env'));

const TMDB_KEY = process.env.TMDB_API_KEY?.trim() ?? '';

function parseArgs(argv) {
  const opts = {
    limit: Infinity,
    dryRun: false,
    force: false,
    only: null,
    concurrency: 3,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--limit') opts.limit = Number(argv[++i]);
    else if (arg === '--only') opts.only = argv[++i];
    else if (arg === '--concurrency')
      opts.concurrency = Math.max(1, Math.min(8, Number(argv[++i]) || 4));
  }
  return opts;
}

function isBearerToken(key) {
  return key.length > 48 || key.startsWith('eyJ');
}

async function fetchWithRetry(url, options = {}, attempt = 1) {
  try {
    const res = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(15_000),
    });
    if ((res.status === 429 || res.status >= 500) && attempt <= 4) {
      const waitMs =
        res.status === 429
          ? Number(res.headers.get('retry-after') || 2) * 1000
          : attempt * 800;
      await new Promise((r) => setTimeout(r, waitMs));
      return fetchWithRetry(url, options, attempt + 1);
    }
    return res;
  } catch (err) {
    if (attempt <= 4) {
      await new Promise((r) => setTimeout(r, attempt * 750));
      return fetchWithRetry(url, options, attempt + 1);
    }
    throw err;
  }
}

async function tmdbFetch(path, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }
  const headers = { Accept: 'application/json' };
  if (isBearerToken(TMDB_KEY)) {
    headers.Authorization = `Bearer ${TMDB_KEY}`;
  } else {
    url.searchParams.set('api_key', TMDB_KEY);
  }

  const res = await fetchWithRetry(url, { headers });
  if (!res.ok) {
    throw new Error(`TMDB ${path} returned ${res.status}`);
  }
  return res.json();
}

function normalizeTitle(str) {
  return str
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function pickBestCandidate(results, title, year, mediaType) {
  if (!Array.isArray(results) || results.length === 0) return null;
  const targetNorm = normalizeTitle(title);

  const scored = results.map((item) => {
    const name = mediaType === 'tv' ? item.name : item.title;
    const orig = mediaType === 'tv' ? item.original_name : item.original_title;
    const dateStr =
      mediaType === 'tv' ? item.first_air_date : item.release_date;
    const itemYear = dateStr ? Number(dateStr.slice(0, 4)) : null;

    let score = 0;
    const normName = normalizeTitle(name || '');
    const normOrig = normalizeTitle(orig || '');
    if (normName === targetNorm || normOrig === targetNorm) score += 60;
    else if (normName.includes(targetNorm) || targetNorm.includes(normName))
      score += 25;

    if (itemYear === year) score += 50;
    else if (itemYear !== null && Math.abs(itemYear - year) === 1) score += 22;
    else if (itemYear !== null && Math.abs(itemYear - year) <= 2) score += 8;

    if (item.poster_path) score += 10;
    score += Math.min(15, Math.log10((item.popularity || 1) + 1) * 6);
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.score >= 30 ? scored[0].item : null;
}

async function resolveTmdbEntry(film) {
  const endpoint = film.mediaType === 'tv' ? '/search/tv' : '/search/movie';
  const yearParam =
    film.mediaType === 'tv'
      ? { first_air_date_year: film.year }
      : { year: film.year };

  const primary = await tmdbFetch(endpoint, {
    query: film.title,
    include_adult: 'false',
    ...yearParam,
  });
  let match = pickBestCandidate(
    primary.results,
    film.title,
    film.year,
    film.mediaType
  );

  // Fallback without strict year filter (handles regional festival vs theatrical year drift)
  if (!match) {
    const broad = await tmdbFetch(endpoint, {
      query: film.title,
      include_adult: 'false',
    });
    match = pickBestCandidate(
      broad.results,
      film.title,
      film.year,
      film.mediaType
    );
  }
  if (!match) return null;

  const detailPath =
    film.mediaType === 'tv' ? `/tv/${match.id}` : `/movie/${match.id}`;
  const details = await tmdbFetch(detailPath, {
    append_to_response: 'credits,external_ids',
  });

  const director =
    film.mediaType === 'tv'
      ? (details.created_by ?? [])
          .map((c) => c.name)
          .slice(0, 2)
          .join(', ') || undefined
      : (details.credits?.crew ?? [])
          .filter((c) => c.job === 'Director')
          .map((c) => c.name)
          .slice(0, 2)
          .join(', ') || undefined;

  const runtime =
    film.mediaType === 'tv'
      ? details.number_of_seasons
        ? `${details.number_of_seasons} ${details.number_of_seasons === 1 ? 'season' : 'seasons'}`
        : undefined
      : details.runtime
        ? `${details.runtime} min`
        : undefined;

  const releaseDate =
    (film.mediaType === 'tv' ? details.first_air_date : details.release_date) ||
    undefined;

  const runtimeMinutes =
    film.mediaType === 'movie' &&
    typeof details.runtime === 'number' &&
    details.runtime > 0
      ? details.runtime
      : undefined;

  const seasons =
    film.mediaType === 'tv' && typeof details.number_of_seasons === 'number'
      ? details.number_of_seasons
      : undefined;

  const cast = (details.credits?.cast ?? [])
    .slice(0, 3)
    .map((c) => c.name)
    .filter(Boolean);

  const country =
    details.origin_country?.[0] ||
    details.production_countries?.[0]?.iso_3166_1 ||
    undefined;

  const voteAverage =
    typeof details.vote_average === 'number' && details.vote_average > 0
      ? Math.round(details.vote_average * 10) / 10
      : undefined;

  return {
    tmdbId: details.id,
    imdbId: details.external_ids?.imdb_id || details.imdb_id || undefined,
    releaseDate,
    genres: (details.genres ?? []).map((g) => g.name),
    language: details.original_language || undefined,
    country,
    runtime,
    runtimeMinutes,
    seasons,
    voteAverage,
    director,
    cast,
    tagline: details.tagline?.replace(/\u2014/g, ',').trim() || undefined,
    overview: details.overview?.replace(/\u2014/g, ',').trim() || undefined,
    posterPath: details.poster_path || match.poster_path || null,
  };
}

async function downloadAndFormatPoster(posterPath, destWebp) {
  const url = `https://image.tmdb.org/t/p/w500${posterPath}`;
  const res = await fetchWithRetry(url);
  if (!res.ok) throw new Error(`Poster download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const tmpFile = `${destWebp}.src.jpg`;
  writeFileSync(tmpFile, buf);

  try {
    await execFileAsync('magick', [
      tmpFile,
      '-auto-orient',
      '-resize',
      '320x480^',
      '-gravity',
      'center',
      '-extent',
      '320x480',
      '-strip',
      '-define',
      'webp:method=6',
      '-quality',
      '82',
      destWebp,
    ]);
  } finally {
    await execFileAsync('rm', ['-f', tmpFile]);
  }
}

function sortByRelease(list) {
  return [...list].sort((a, b) => {
    const da = a.archiveDate ?? a.releaseDate ?? `${a.year}-01-01`;
    const db = b.archiveDate ?? b.releaseDate ?? `${b.year}-01-01`;
    if (db !== da) return db.localeCompare(da);
    return a.title.localeCompare(b.title);
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!TMDB_KEY) {
    console.error(
      'Missing TMDB_API_KEY. Add TMDB_API_KEY=... to .env.local before running films:sync.'
    );
    process.exit(1);
  }

  mkdirSync(POSTERS_DIR, { recursive: true });
  const films = JSON.parse(readFileSync(FILMS_JSON, 'utf8'));

  const queue = films.filter((film) => {
    if (opts.only && film.slug !== opts.only) return false;
    if (opts.force) return true;
    const posterFile = join(POSTERS_DIR, `${film.slug}.webp`);
    const hasMeta = Boolean(film.tmdbId && film.syncedAt);
    const hasPoster = existsSync(posterFile);
    return !hasMeta || (!hasPoster && film.year <= new Date().getFullYear());
  });

  const batch = queue.slice(0, opts.limit);
  console.log(
    `Processing ${batch.length} of ${queue.length} pending entries (${films.length} total, concurrency=${opts.concurrency}${opts.dryRun ? ', dry-run' : ''})...`
  );

  let okCount = 0;
  let missCount = 0;
  let posterCount = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < batch.length) {
      const film = batch[cursor++];
      try {
        const meta = await resolveTmdbEntry(film);
        if (!meta) {
          missCount++;
          console.log(`  [MISS] ${film.title} (${film.year})`);
          continue;
        }
        const posterFile = join(POSTERS_DIR, `${film.slug}.webp`);
        let posterPublicPath = film.poster;

        if (meta.posterPath) {
          if (!opts.dryRun && (opts.force || !existsSync(posterFile))) {
            await downloadAndFormatPoster(meta.posterPath, posterFile);
            posterCount++;
          }
          posterPublicPath = `/films/${film.slug}.webp`;
        }

        if (!opts.dryRun) {
          film.tmdbId = meta.tmdbId;
          if (meta.imdbId) film.imdbId = meta.imdbId;
          if (meta.releaseDate) film.releaseDate = meta.releaseDate;
          if (meta.genres.length) film.genres = meta.genres;
          if (meta.language) film.language = meta.language;
          if (meta.country) film.country = meta.country;
          if (meta.runtime) film.runtime = meta.runtime;
          if (meta.runtimeMinutes) film.runtimeMinutes = meta.runtimeMinutes;
          if (meta.seasons) film.seasons = meta.seasons;
          if (meta.voteAverage) film.voteAverage = meta.voteAverage;
          if (meta.director) film.director = meta.director;
          if (meta.cast.length) film.cast = meta.cast;
          if (meta.tagline) film.tagline = meta.tagline;
          if (meta.overview) film.overview = meta.overview;
          if (posterPublicPath) film.poster = posterPublicPath;
          film.syncedAt = new Date().toISOString().slice(0, 10);
        }

        okCount++;
        console.log(
          `  [OK]   ${film.title} (${film.year}) -> ${meta.releaseDate ?? film.year} | ${meta.language ?? '?'} | ${(meta.genres ?? []).slice(0, 2).join(', ') || 'TBD'}${meta.posterPath ? ' | poster' : ' | no poster yet'}`
        );
      } catch (err) {
        missCount++;
        console.error(
          `  [ERR]  ${film.title} (${film.year}): ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(opts.concurrency, batch.length) }, worker)
  );

  if (!opts.dryRun) {
    const sorted = sortByRelease(films);
    writeFileSync(FILMS_JSON, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
  }

  console.log(
    `Done. Matched: ${okCount}, Posters formatted via ImageMagick: ${posterCount}, Missed/Skipped: ${missCount}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
