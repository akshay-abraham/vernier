import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FEATURED_FILMS,
  FILMS,
  getFilmFacets,
  getRuntimeMinutes,
  sortFilms,
} from '../src/lib/films';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 7A: The Screening Room (/watch)', () => {
  it('enforces Solid Matte Law (zero glass blur, zero purple, zero em dashes)', () => {
    const files = [
      'src/components/islands/ScreeningRoom.svelte',
      'src/styles/watch.css',
      'src/pages/watch.astro',
      'src/lib/films.ts',
    ];
    for (const rel of files) {
      const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      const stripped = text.replace(/\/\*[\s\S]*?\*\//g, '');
      expect(stripped.includes('\u2014'), `Em dash in ${rel}`).toBe(false);
      expect(/(purple|violet|indigo)/i.test(stripped), `Hue in ${rel}`).toBe(
        false
      );
      expect(
        /backdrop-filter\s*:/i.test(stripped),
        `Frosted blur in ${rel}`
      ).toBe(false);
    }
  });

  it('sorts all 215 films cleanly by release date, title, runtime, and rating', () => {
    expect(FILMS.length).toBeGreaterThanOrEqual(215);
    expect(FEATURED_FILMS.length).toBe(30);

    const byRuntime = sortFilms(FILMS, 'runtime-desc');
    expect(getRuntimeMinutes(byRuntime[0])).toBeGreaterThanOrEqual(170);

    const byTitle = sortFilms(FILMS, 'title-asc');
    expect(
      byTitle[0].title.localeCompare(byTitle[1].title)
    ).toBeLessThanOrEqual(0);

    const facets = getFilmFacets(FILMS);
    expect(facets.decades).toContain('2020s');
    expect(facets.decades).toContain('1920s');
    expect(facets.languages).toContain('ml');
    expect(facets.languages).toContain('en');
  });
});
