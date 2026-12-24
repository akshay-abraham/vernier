#!/usr/bin/env node
/**
 * Add a film or web series to src/data/films.json in release-year order.
 *
 * Usage:
 *   pnpm run films:add "Anora" 2024
 *   pnpm run films:add "Dune: Part Three" 2026 --featured --sync
 *   pnpm run films:add "Attack on Titan" 2013 --tv --featured --note "Unmatched plotting."
 */

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import {
  sanitizeFilmText,
  slugifyFilm,
  writeFilmsAtomic,
} from './lib/films-common.mjs';

const ROOT = process.cwd();
const FILMS_JSON = join(ROOT, 'src/data/films.json');

const args = process.argv.slice(2);
const positional = [];
let mediaType = 'movie';
let note = undefined;
let shouldSync = false;
let featured = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--tv' || args[i] === '--series') mediaType = 'tv';
  else if (args[i] === '--sync') shouldSync = true;
  else if (args[i] === '--featured' || args[i] === '-f') featured = true;
  else if (args[i] === '--note') note = args[++i];
  else positional.push(args[i]);
}

const title = positional[0]?.trim();
const year = Number(positional[1]);

if (!title || !Number.isInteger(year) || year < 1900 || year > 2100) {
  console.error(
    'Usage: pnpm run films:add "Film Title" 2026 [--tv] [--featured] [--note "..."] [--sync]'
  );
  process.exit(1);
}

const slug = slugifyFilm(title, year);

const films = JSON.parse(readFileSync(FILMS_JSON, 'utf8'));
const existing = films.find((f) => f.slug === slug);
if (existing) {
  if (featured && existing.verdict !== 'standout') {
    existing.verdict = 'standout';
    existing.featured = true;
    writeFilmsAtomic(FILMS_JSON, films);
    console.log(`Marked existing entry as standout: ${slug}`);
    process.exit(0);
  }
  console.log(`Already exists in films.json: ${slug}`);
  process.exit(0);
}

const entry = { slug, title, year, mediaType };
if (featured) {
  entry.verdict = 'standout';
  entry.featured = true;
}
const cleanNote = sanitizeFilmText(note);
if (cleanNote) entry.review = cleanNote;
films.push(entry);

writeFilmsAtomic(FILMS_JSON, films);
console.log(
  `Added ${title} (${year}) [${mediaType}${featured ? ', standout' : ''}] -> ${slug}`
);

if (shouldSync) {
  execFileSync('node', [join(ROOT, 'scripts/sync-films.mjs'), '--only', slug], {
    stdio: 'inherit',
  });
}
