#!/usr/bin/env node
/**
 * Vernier Developer-Only Local Movie Manager Studio
 * Strictly lives in tools/ (never bundled into dist/).
 * Run locally via: pnpm run films:studio
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  downloadAndFormatPoster,
  loadEnvFile,
  removePosterForFilm,
  sanitizeFilmText,
  slugifyFilm,
  tmdbFetch as tmdbRequest,
  writeFilmsAtomic,
} from '../../scripts/lib/films-common.mjs';

const THIS_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)));
const ROOT = resolve(THIS_DIR, '../..');
const FILMS_PATH = join(ROOT, 'src/data/films.json');
const POSTERS_DIR = join(ROOT, 'public/films');
const HTML_PATH = join(THIS_DIR, 'index.html');
const PORT = Number(process.env.MOVIE_MANAGER_PORT || 4399);

loadEnvFile(join(ROOT, '.env.local'));
loadEnvFile(join(ROOT, '.env'));

const TMDB_KEY = process.env.TMDB_API_KEY?.trim() || '';

function readFilms() {
  return JSON.parse(readFileSync(FILMS_PATH, 'utf8'));
}

function writeFilms(list) {
  return writeFilmsAtomic(FILMS_PATH, list);
}

function tmdbFetch(endpoint, params = {}) {
  return tmdbRequest(TMDB_KEY, endpoint, params);
}

async function downloadPosterWebp(posterPath, slug) {
  if (!posterPath) return undefined;
  mkdirSync(POSTERS_DIR, { recursive: true });
  const outFile = join(POSTERS_DIR, `${slug}.webp`);
  try {
    await downloadAndFormatPoster(posterPath, outFile);
    return `/films/${slug}.webp`;
  } catch {
    const imgUrl = `https://image.tmdb.org/t/p/w500${posterPath}`;
    const res = await fetch(imgUrl, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return undefined;
    const buf = Buffer.from(await res.arrayBuffer());
    const fallbackOut = join(POSTERS_DIR, `${slug}.jpg`);
    writeFileSync(fallbackOut, buf);
    return `/films/${slug}.jpg`;
  }
}

function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let raw = '';
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      raw += chunk;
      if (raw.length > 1_000_000) {
        settled = true;
        req.destroy();
        rejectBody(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch (err) {
        rejectBody(err);
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      rejectBody(err);
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function isTrustedLocalMutation(req) {
  const host = req.headers.host || '';
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) {
    return false;
  }
  const secFetchSite = req.headers['sec-fetch-site'];
  if (secFetchSite && secFetchSite !== 'same-origin') {
    return false;
  }
  const origin = req.headers.origin;
  if (
    origin &&
    origin !== `http://127.0.0.1:${PORT}` &&
    origin !== `http://localhost:${PORT}`
  ) {
    return false;
  }
  if (req.method === 'POST' || req.method === 'PATCH') {
    const ct = (req.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('application/json')) return false;
  }
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const pathname = url.pathname;

    if (
      (req.method === 'POST' ||
        req.method === 'PATCH' ||
        req.method === 'DELETE') &&
      !isTrustedLocalMutation(req)
    ) {
      sendJson(res, 403, { error: 'Forbidden cross-origin request' });
      return;
    }

    // Serve Studio HTML
    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(readFileSync(HTML_PATH, 'utf8'));
      return;
    }

    // Serve local WebP covers for preview (strictly confined inside POSTERS_DIR)
    if (req.method === 'GET' && pathname.startsWith('/films/')) {
      const requested = basename(pathname.slice('/films/'.length));
      if (!/^[a-z0-9._-]+$/i.test(requested) || requested.includes('..')) {
        res.writeHead(400);
        res.end('Invalid filename');
        return;
      }
      const rootDir = resolve(POSTERS_DIR);
      const fullPath = resolve(rootDir, requested);
      if (fullPath.startsWith(`${rootDir}/`) && existsSync(fullPath)) {
        const mime = requested.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
        res.writeHead(200, { 'Content-Type': mime });
        res.end(readFileSync(fullPath));
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    // GET /api/films -> return full local collection + status
    if (req.method === 'GET' && pathname === '/api/films') {
      sendJson(res, 200, {
        hasTmdbKey: Boolean(TMDB_KEY),
        films: readFilms(),
      });
      return;
    }

    // GET /api/tmdb/search?q=... -> live TMDB search with duplicate check
    if (req.method === 'GET' && pathname === '/api/tmdb/search') {
      const q = (url.searchParams.get('q') || '').trim();
      if (!q) {
        sendJson(res, 200, { results: [] });
        return;
      }
      const existing = readFilms();
      const byTmdb = new Map(
        existing.map((f) => [`${f.mediaType}:${f.tmdbId}`, f.slug])
      );
      const bySlug = new Set(existing.map((f) => f.slug));

      const data = await tmdbFetch('/search/multi', {
        query: q,
        include_adult: 'false',
      });

      const results = (data.results || [])
        .filter(
          (item) => item.media_type === 'movie' || item.media_type === 'tv'
        )
        .slice(0, 12)
        .map((item) => {
          const mediaType = item.media_type;
          const title = mediaType === 'tv' ? item.name : item.title;
          const dateStr =
            mediaType === 'tv' ? item.first_air_date : item.release_date;
          const year = dateStr ? Number(dateStr.slice(0, 4)) : 0;
          const candidateSlug = year ? slugifyFilm(title, year) : '';
          const existingSlug =
            byTmdb.get(`${mediaType}:${item.id}`) ||
            (bySlug.has(candidateSlug) ? candidateSlug : null);

          return {
            tmdbId: item.id,
            mediaType,
            title,
            year,
            releaseDate: dateStr || '',
            language: item.original_language || 'en',
            overview: sanitizeFilmText(item.overview) || '',
            posterUrl: item.poster_path
              ? `https://image.tmdb.org/t/p/w185${item.poster_path}`
              : null,
            existingSlug,
          };
        });

      sendJson(res, 200, { results });
      return;
    }

    // POST /api/films/add -> fetch full TMDB details, optimize WebP poster, save to films.json
    if (req.method === 'POST' && pathname === '/api/films/add') {
      const body = await readJsonBody(req);
      const tmdbId = Number(body.tmdbId);
      const mediaType = body.mediaType === 'tv' ? 'tv' : 'movie';
      if (!tmdbId) {
        sendJson(res, 400, { error: 'tmdbId is required' });
        return;
      }

      const initialFilms = readFilms();
      const dup = initialFilms.find(
        (f) => f.tmdbId === tmdbId && f.mediaType === mediaType
      );
      if (dup) {
        sendJson(res, 409, {
          error: 'Already in collection',
          existingSlug: dup.slug,
        });
        return;
      }

      const detail = await tmdbFetch(`/${mediaType}/${tmdbId}`, {
        append_to_response: 'credits,external_ids',
      });

      const title = mediaType === 'tv' ? detail.name : detail.title;
      const releaseDate =
        (mediaType === 'tv' ? detail.first_air_date : detail.release_date) ||
        '';
      const year = releaseDate
        ? Number(releaseDate.slice(0, 4))
        : new Date().getFullYear();
      const slug = slugifyFilm(title, year);

      if (initialFilms.some((f) => f.slug === slug)) {
        sendJson(res, 409, {
          error: 'Already in collection',
          existingSlug: slug,
        });
        return;
      }

      const directors =
        mediaType === 'tv'
          ? (detail.created_by || []).map((c) => c.name)
          : (detail.credits?.crew || [])
              .filter((c) => c.job === 'Director')
              .map((c) => c.name);

      const cast = (detail.credits?.cast || []).slice(0, 3).map((c) => c.name);
      const genres = (detail.genres || []).map((g) => g.name);
      const imdbId =
        detail.imdb_id || detail.external_ids?.imdb_id || undefined;
      const country =
        detail.origin_country?.[0] ||
        detail.production_countries?.[0]?.iso_3166_1 ||
        undefined;
      const tagline = sanitizeFilmText(detail.tagline);
      const overview = sanitizeFilmText(detail.overview);
      const review = sanitizeFilmText(body.review);
      const verdict = ['standout', 'worth', 'pass'].includes(body.verdict)
        ? body.verdict
        : undefined;
      const poster = await downloadPosterWebp(detail.poster_path, slug);

      const record = {
        slug,
        title,
        year,
        mediaType,
        tmdbId,
        ...(imdbId ? { imdbId } : {}),
        ...(releaseDate ? { releaseDate } : {}),
        genres,
        language: detail.original_language || 'en',
        ...(country ? { country } : {}),
        ...(directors.length ? { director: directors.join(', ') } : {}),
        ...(cast.length ? { cast } : {}),
        ...(tagline ? { tagline } : {}),
        ...(overview ? { overview } : {}),
        ...(poster ? { poster } : {}),
        ...(verdict ? { verdict } : {}),
        ...(verdict === 'standout' ? { featured: true } : {}),
        ...(review ? { review } : {}),
        ...(body.letterboxdUrl?.trim()
          ? { letterboxdUrl: body.letterboxdUrl.trim() }
          : {}),
        syncedAt: new Date().toISOString().slice(0, 10),
      };

      // Re-read right before writing so concurrent PATCH/DELETE edits are never lost.
      const freshFilms = readFilms();
      if (
        freshFilms.some(
          (f) =>
            f.slug === slug ||
            (f.tmdbId === tmdbId && f.mediaType === mediaType)
        )
      ) {
        sendJson(res, 409, {
          error: 'Already in collection',
          existingSlug: slug,
        });
        return;
      }
      freshFilms.push(record);
      writeFilms(freshFilms);
      sendJson(res, 201, { film: record, total: freshFilms.length });
      return;
    }

    // PATCH /api/films/:slug -> update verdict, review, letterboxdUrl
    if (req.method === 'PATCH' && pathname.startsWith('/api/films/')) {
      const slug = decodeURIComponent(pathname.slice('/api/films/'.length));
      const body = await readJsonBody(req);
      const films = readFilms();
      const target = films.find((f) => f.slug === slug);
      if (!target) {
        sendJson(res, 404, { error: 'Film not found' });
        return;
      }

      if ('verdict' in body) {
        if (['standout', 'worth', 'pass'].includes(body.verdict)) {
          target.verdict = body.verdict;
        } else {
          delete target.verdict;
        }
        if (target.verdict === 'standout') target.featured = true;
        else delete target.featured;
      }

      if ('review' in body) {
        const clean = sanitizeFilmText(body.review);
        if (clean) target.review = clean;
        else delete target.review;
        delete target.note;
      }

      if ('letterboxdUrl' in body) {
        const cleanUrl = String(body.letterboxdUrl || '').trim();
        if (cleanUrl) target.letterboxdUrl = cleanUrl;
        else delete target.letterboxdUrl;
      }

      writeFilms(films);
      sendJson(res, 200, { film: target });
      return;
    }

    // DELETE /api/films/:slug -> remove from collection and delete local poster file(s)
    if (req.method === 'DELETE' && pathname.startsWith('/api/films/')) {
      const slug = decodeURIComponent(pathname.slice('/api/films/'.length));
      const films = readFilms();
      const removedFilm = films.find((f) => f.slug === slug);
      if (!removedFilm) {
        sendJson(res, 404, { error: 'Film not found' });
        return;
      }
      const next = films.filter((f) => f.slug !== slug);
      writeFilms(next);
      const stillReferenced = new Set(
        next.map((f) => f.poster).filter(Boolean)
      );
      const deletedPosters =
        removedFilm.poster && stillReferenced.has(removedFilm.poster)
          ? []
          : removePosterForFilm(POSTERS_DIR, removedFilm);
      sendJson(res, 200, {
        removed: slug,
        deletedPosters,
        total: next.length,
      });
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `Vernier Local Movie Manager Studio running at http://127.0.0.1:${PORT}`
  );
  console.log(`Editing: ${FILMS_PATH}`);
  if (!TMDB_KEY) {
    console.warn(
      'Note: TMDB_API_KEY not found in .env.local (search disabled).'
    );
  }
});
