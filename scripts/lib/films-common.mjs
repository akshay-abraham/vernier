import { execFile } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  for (const raw of readFileSync(filePath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const value = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export function slugifyFilm(title, year) {
  const base = String(title)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${year}`;
}

export function sanitizeFilmText(value) {
  const clean = String(value ?? '')
    .replace(/\u2014/g, ',')
    .trim();
  return clean || undefined;
}

export function sortFilmsByArchive(list) {
  return [...list].sort((a, b) => {
    const da = a.archiveDate || a.releaseDate || `${a.year}-01-01`;
    const db = b.archiveDate || b.releaseDate || `${b.year}-01-01`;
    if (db !== da) return db.localeCompare(da);
    return a.title.localeCompare(b.title);
  });
}

export function writeFilmsAtomic(filePath, list) {
  const sorted = sortFilmsByArchive(list);
  const tmpPath = `${filePath}.tmp`;
  writeFileSync(tmpPath, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
  renameSync(tmpPath, filePath);
  return sorted;
}

export function isBearerToken(key) {
  return key.length > 48 || key.startsWith('eyJ');
}

export async function fetchWithRetry(url, options = {}, attempt = 1) {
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

export async function tmdbFetch(apiKey, endpoint, params = {}) {
  if (!apiKey) {
    throw new Error('TMDB_API_KEY is missing in .env.local');
  }
  const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }
  const headers = { Accept: 'application/json' };
  if (isBearerToken(apiKey)) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    url.searchParams.set('api_key', apiKey);
  }
  const res = await fetchWithRetry(url, { headers });
  if (!res.ok) {
    throw new Error(`TMDB ${endpoint} returned ${res.status}`);
  }
  return res.json();
}

export async function downloadAndFormatPoster(posterPath, destWebp) {
  const url = `https://image.tmdb.org/t/p/w500${posterPath}`;
  const res = await fetchWithRetry(url);
  if (!res.ok) throw new Error(`Poster download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  mkdirSync(resolve(destWebp, '..'), { recursive: true });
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
    if (existsSync(tmpFile)) unlinkSync(tmpFile);
  }
}

export function removePosterForFilm(postersDir, film) {
  const rootDir = resolve(postersDir);
  const candidates = new Set();
  if (film?.poster && typeof film.poster === 'string') {
    candidates.add(basename(film.poster));
  }
  if (film?.slug && typeof film.slug === 'string') {
    candidates.add(`${basename(film.slug)}.webp`);
    candidates.add(`${basename(film.slug)}.jpg`);
  }
  const deleted = [];
  for (const fileName of candidates) {
    if (!/^[a-z0-9._-]+$/i.test(fileName)) continue;
    const fullPath = resolve(rootDir, fileName);
    if (!fullPath.startsWith(`${rootDir}/`)) continue;
    if (existsSync(fullPath)) {
      unlinkSync(fullPath);
      deleted.push(fileName);
    }
  }
  return deleted;
}
