import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FEATURED_FILMS,
  FILMS,
  VERDICT_META,
  getFilmFacets,
  sortFilms,
} from '../src/lib/films';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice R2: Screening Room 2.0, 3-Tier Verdicts & Local Movie Studio', () => {
  it('places Doomsday after Dune without replacing the TMDB release date', () => {
    const newest = sortFilms(FILMS, 'release-desc');
    const dune = newest.findIndex(
      (film) => film.slug === 'dune-part-three-2026'
    );
    expect(dune).toBeGreaterThanOrEqual(0);
    expect(newest[dune + 1]).toMatchObject({
      slug: 'avengers-doomsday-2026',
      releaseDate: '2026-12-16',
    });
  });

  it('enforces Solid Matte Law (zero glass blur, zero purple, zero em dashes)', () => {
    const files = [
      'src/components/islands/ScreeningRoom.svelte',
      'src/components/islands/VernierSelect.svelte',
      'src/styles/watch.css',
      'src/pages/watch.astro',
      'src/lib/films.ts',
      'tools/movie-manager/server.mjs',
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

  it('implements original 3-tier personal verdict system and removes runtime/TMDB score & dev copy', () => {
    expect(Object.keys(VERDICT_META)).toEqual(['standout', 'worth', 'pass']);
    // Personal ratings and the set of titles change during curation.
    expect(FEATURED_FILMS.length).toBeGreaterThanOrEqual(15);
    expect(FEATURED_FILMS).toEqual(
      FILMS.filter((f) => f.verdict === 'standout' && f.poster)
    );
    for (const film of FILMS) {
      if (film.verdict !== undefined)
        expect(Object.keys(VERDICT_META)).toContain(film.verdict);
      if (film.poster)
        expect(
          fs.existsSync(path.join(ROOT, 'public', film.poster)),
          film.slug
        ).toBe(true);
    }

    const svelte = fs.readFileSync(
      path.join(ROOT, 'src/components/islands/ScreeningRoom.svelte'),
      'utf8'
    );
    const watchPage = fs.readFileSync(
      path.join(ROOT, 'src/pages/watch.astro'),
      'utf8'
    );
    expect(svelte).not.toContain('TMDB SCORE');
    expect(svelte).not.toContain('RUNTIME');
    expect(svelte).not.toContain('<select');
    expect(svelte).not.toContain("@/lib/films'");
    expect(svelte).toContain('@/lib/film-utils');
    expect(svelte).toContain('VernierSelect');
    expect(svelte).toContain('const PAGE_STEP = 60');
    expect(svelte).toContain('letterboxdUrl');
    expect(svelte).toContain('portalToBody');
    expect(svelte).toContain('vernierModalOpen');
    expect(watchPage).not.toContain('ZERO RUNTIME API');
    expect(watchPage).not.toContain('pnpm run films:add');
    expect(FEATURED_FILMS.every((f) => f.verdict === 'standout')).toBe(true);

    const byVerdict = sortFilms(FILMS, 'verdict-desc');
    expect(byVerdict[0].verdict).toBe('standout');
    expect(getFilmFacets(FILMS).languages).toContain('ml');
  });

  it('keeps local developer Movie Manager strictly in tools/ outside src/', () => {
    expect(
      fs.existsSync(path.join(ROOT, 'tools/movie-manager/server.mjs'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT, 'tools/movie-manager/index.html'))
    ).toBe(true);
  });
});
