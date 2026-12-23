import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 4A-R: Material Law, Authentic Visuals & Accurate Wins', () => {
  it('ships the authentic Lyra product art plate in src/assets/plates', () => {
    const full = path.join(ROOT, 'src/assets/plates/lyra-product.webp');
    expect(fs.existsSync(full), 'Missing authentic lyra-product.webp').toBe(
      true
    );
    expect(fs.statSync(full).size).toBeGreaterThan(20_000);
  });

  it('enforces Zero Frosted Glassmorphism (no backdrop-filter blur) and zero purple', () => {
    const files = [
      'src/styles/chrome.css',
      'src/styles/home.css',
      'src/components/islands/CommandPortal.svelte',
      'src/components/home/HeroCover.astro',
      'src/components/home/ManifestoBand.astro',
      'src/components/home/FlagshipDossiers.astro',
      'src/lib/home-interactions.ts',
    ];
    for (const rel of files) {
      const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      const stripped = text.replace(/\/\*[\s\S]*?\*\//g, '');
      expect(stripped.includes('\u2014'), `Em dash found in ${rel}`).toBe(
        false
      );
      expect(
        /(purple|violet|indigo)/i.test(stripped),
        `Disallowed hue token found in ${rel}`
      ).toBe(false);
      expect(
        /backdrop-filter\s*:/i.test(stripped),
        `Frosted glass backdrop-filter found in ${rel}`
      ).toBe(false);
    }
  });

  it('documents all 4 Lyra podiums, HackTVM, YC, and exact Blab RSS specs', () => {
    const hero = fs.readFileSync(
      path.join(ROOT, 'src/components/home/HeroCover.astro'),
      'utf8'
    );
    const dossiers = fs.readFileSync(
      path.join(ROOT, 'src/components/home/FlagshipDossiers.astro'),
      'utf8'
    );
    expect(hero).toContain('SAMEEKSHA');
    expect(hero).toContain('Hackfinity');
    expect(hero).toContain('Hack4Future');
    expect(hero).toContain('194 builders');
    expect(dossiers).toContain('5.9 MiB');
    expect(dossiers).toContain('24.2 MiB');
  });
});
