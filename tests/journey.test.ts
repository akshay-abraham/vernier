import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 6A: Radical Journey Viewfinder & Verified Awards Ledger', () => {
  it('enforces Solid Matte Law (zero frosted glass blur, zero purple, zero em dashes)', () => {
    const files = [
      'src/styles/journey.css',
      'src/lib/journey-interactions.ts',
      'src/pages/journey.astro',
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

  it('wires all 7 real event photographs and ProfilePage associatedMedia JSON-LD', () => {
    const page = fs.readFileSync(
      path.join(ROOT, 'src/pages/journey.astro'),
      'utf8'
    );
    expect(page).toContain('akshay-abraham-aiboomi-kochi.webp');
    expect(page).toContain('akshay-abraham-hacktvm-access-point-2026.webp');
    expect(page).toContain('akshay-abraham-yc-startup-school-india.webp');
    expect(page).toContain('akshay-abraham-sameeksha-2026.webp');
    expect(page).toContain('akshay-abraham-hackfinity-2025.webp');
    expect(page).toContain('akshay-abraham-hack4future-2025.webp');
    expect(page).toContain('akshay-abraham-first-presentation.webp');
    expect(page).toContain('ProfilePage');
    expect(page).toContain('associatedMedia');
    expect(page).toContain('vf-mob-dots');

    const css = fs.readFileSync(
      path.join(ROOT, 'src/styles/journey.css'),
      'utf8'
    );
    expect(css).toContain('position: sticky;');
    expect(css).toContain('vf-mob-dots');
  });
});
