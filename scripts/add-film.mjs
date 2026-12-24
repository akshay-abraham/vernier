#!/usr/bin/env node
/**
 * Add a film or web series to src/data/films.json in release-year order.
 *
 * Usage:
 *   pnpm run films:add "Anora" 2024
 *   pnpm run films:add "Dune: Part Three" 2026 --featured --sync
 *   pnpm run films:add "Attack on Titan" 2013 --tv --featured --note "Unmatched plotting."
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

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

const slug = `${title
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')}-${year}`;

const films = JSON.parse(readFileSync(FILMS_JSON, 'utf8'));
const existing = films.find((f) => f.slug === slug);
if (existing) {
  if (featured && !existing.featured) {
    existing.featured = true;
    writeFileSync(FILMS_JSON, `${JSON.stringify(films, null, 2)}\n`, 'utf8');
    console.log(`Marked existing entry as featured: ${slug}`);
    process.exit(0);
  }
  console.log(`Already exists in films.json: ${slug}`);
  process.exit(0);
}

const entry = { slug, title, year, mediaType };
if (featured) entry.featured = true;
if (note) entry.note = note.replace(/\u2014/g, ',');
films.push(entry);

films.sort((a, b) => {
  const da = a.archiveDate ?? a.releaseDate ?? `${a.year}-01-01`;
  const db = b.archiveDate ?? b.releaseDate ?? `${b.year}-01-01`;
  if (db !== da) return db.localeCompare(da);
  return a.title.localeCompare(b.title);
});

writeFileSync(FILMS_JSON, `${JSON.stringify(films, null, 2)}\n`, 'utf8');
console.log(
  `Added ${title} (${year}) [${mediaType}${featured ? ', featured' : ''}] -> ${slug}`
);

if (shouldSync) {
  execFileSync('node', [join(ROOT, 'scripts/sync-films.mjs'), '--only', slug], {
    stdio: 'inherit',
  });
}
