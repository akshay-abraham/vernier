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
    expect(FILMS.length).toBeGreaterThanOrEqual(215);
    expect(FEATURED_FILMS.length).toBeGreaterThanOrEqual(15);

    const flow = FILMS.find((f) => f.slug === 'flow-2024');
    const eeaao = FILMS.find(
      (f) => f.slug === 'everything-everywhere-all-at-once-2022'
    );
    const pastLives = FILMS.find((f) => f.slug === 'past-lives-2023');
    const quantumania = FILMS.find(
      (f) => f.slug === 'ant-man-and-the-wasp-quantumania-2023'
    );

    expect(flow?.verdict).toBe('standout');
    expect(eeaao?.verdict).toBe('standout');
    expect(pastLives?.verdict).toBe('pass');
    expect(quantumania?.verdict).toBe('pass');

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
