#!/usr/bin/env node
/**
 * Vernier Developer-Only Local Movie Manager Studio
 * Strictly lives in tools/ (never bundled into dist/).
 * Run locally via: pnpm run films:studio
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const THIS_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)));
const ROOT = resolve(THIS_DIR, '../..');
const FILMS_PATH = join(ROOT, 'src/data/films.json');
const POSTERS_DIR = join(ROOT, 'public/films');
const HTML_PATH = join(THIS_DIR, 'index.html');
const PORT = Number(process.env.MOVIE_MANAGER_PORT || 4399);

function loadEnvLocal() {
  const envFile = join(ROOT, '.env.local');
  if (!existsSync(envFile)) return;
  for (const raw of readFileSync(envFile, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const value = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) process.env[key] = value;
  }
}

loadEnvLocal();

const TMDB_KEY = process.env.TMDB_API_KEY?.trim() || '';

function slugify(title, year) {
  const base = String(title)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${year}`;
}

function readFilms() {
  return JSON.parse(readFileSync(FILMS_PATH, 'utf8'));
}

function writeFilms(list) {
  list.sort((a, b) => {
    const da = a.archiveDate || a.releaseDate || `${a.year}-01-01`;
    const db = b.archiveDate || b.releaseDate || `${b.year}-01-01`;
    if (db !== da) return db.localeCompare(da);
    return a.title.localeCompare(b.title);
  });
  writeFileSync(FILMS_PATH, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
}

async function tmdbFetch(endpoint, params = {}) {
  if (!TMDB_KEY) {
    throw new Error('TMDB_API_KEY is missing in .env.local');
  }
  const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
  url.searchParams.set('api_key', TMDB_KEY);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`TMDB returned HTTP ${res.status}`);
  return res.json();
}

async function downloadPosterWebp(posterPath, slug) {
  if (!posterPath) return undefined;
  mkdirSync(POSTERS_DIR, { recursive: true });
  const imgUrl = `https://image.tmdb.org/t/p/w500${posterPath}`;
  const res = await fetch(imgUrl);
  if (!res.ok) return undefined;
  const buf = Buffer.from(await res.arrayBuffer());
  const tmpFile = join('/tmp', `vernier-${slug}.jpg`);
  const outFile = join(POSTERS_DIR, `${slug}.webp`);
  writeFileSync(tmpFile, buf);
  try {
    await execFileAsync('magick', [
      tmpFile,
      '-strip',
      '-resize',
      '360x540^',
      '-gravity',
      'center',
      '-extent',
      '360x540',
      '-quality',
      '82',
      outFile,
    ]);
    return `/films/${slug}.webp`;
  } catch {
    const fallbackOut = join(POSTERS_DIR, `${slug}.jpg`);
    writeFileSync(fallbackOut, buf);
    return `/films/${slug}.jpg`;
  }
}

function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) rejectBody(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch (err) {
        rejectBody(err);
      }
    });
    req.on('error', rejectBody);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const pathname = url.pathname;

    // Serve Studio HTML
    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(readFileSync(HTML_PATH, 'utf8'));
      return;
    }

    // Serve local WebP covers for preview
    if (req.method === 'GET' && pathname.startsWith('/films/')) {
      const safeName = pathname
        .replace('/films/', '')
        .replace(/[^a-z0-9._-]/gi, '');
      const fullPath = join(POSTERS_DIR, safeName);
      if (existsSync(fullPath)) {
        const mime = safeName.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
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
          const candidateSlug = year ? slugify(title, year) : '';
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
            overview: item.overview || '',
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

      const films = readFilms();
      const dup = films.find(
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
      const slug = slugify(title, year);

      if (films.some((f) => f.slug === slug)) {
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
        ...(detail.tagline ? { tagline: detail.tagline } : {}),
        ...(detail.overview ? { overview: detail.overview } : {}),
        ...(poster ? { poster } : {}),
        ...(body.verdict ? { verdict: body.verdict } : {}),
        ...(body.featured || body.verdict === 'standout'
          ? { featured: true }
          : {}),
        ...(body.review?.trim() ? { review: body.review.trim() } : {}),
        ...(body.letterboxdUrl?.trim()
          ? { letterboxdUrl: body.letterboxdUrl.trim() }
          : {}),
        syncedAt: new Date().toISOString().slice(0, 10),
      };

      films.push(record);
      writeFilms(films);
      sendJson(res, 201, { film: record, total: films.length });
      return;
    }

    // PATCH /api/films/:slug -> update verdict, featured, review, letterboxdUrl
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
          if (body.verdict === 'standout') target.featured = true;
          if (body.verdict === 'pass') delete target.featured;
        } else {
          delete target.verdict;
        }
      }

      if ('featured' in body) {
        if (body.featured && target.verdict !== 'pass') target.featured = true;
        else delete target.featured;
      }

      if ('review' in body) {
        const clean = String(body.review || '').trim();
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

    // DELETE /api/films/:slug -> remove from collection
    if (req.method === 'DELETE' && pathname.startsWith('/api/films/')) {
      const slug = decodeURIComponent(pathname.slice('/api/films/'.length));
      const films = readFilms();
      const next = films.filter((f) => f.slug !== slug);
      if (next.length === films.length) {
        sendJson(res, 404, { error: 'Film not found' });
        return;
      }
      writeFilms(next);
      sendJson(res, 200, { removed: slug, total: next.length });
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
