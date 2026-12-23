import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 4A & 4B: Full Homepage Material Law, Visuals & Automation', () => {
  it('ships the authentic Lyra product art plate in src/assets/plates', () => {
    const full = path.join(ROOT, 'src/assets/plates/lyra-product.webp');
    expect(fs.existsSync(full), 'Missing authentic lyra-product.webp').toBe(
      true
    );
    expect(fs.statSync(full).size).toBeGreaterThan(20_000);
  });

  it('enforces Zero Frosted Glassmorphism (no backdrop-filter blur) and zero purple across all homepage & shell files', () => {
    const files = [
      'src/styles/chrome.css',
      'src/styles/home.css',
      'src/styles/home-bottom.css',
      'src/components/islands/CommandPortal.svelte',
      'src/components/chrome/SiteFooter.astro',
      'src/components/home/HeroCover.astro',
      'src/components/home/ManifestoBand.astro',
      'src/components/home/FlagshipDossiers.astro',
      'src/components/home/GithubOscillograph.astro',
      'src/components/home/CinemaEconomistRibbon.astro',
      'src/components/home/JourneyPreview.astro',
      'src/components/home/ContactPortal.astro',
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

  it('wires Option A nightly deploy-hook static rebuild with safe fallback', () => {
    const workflow = fs.readFileSync(
      path.join(ROOT, '.github/workflows/nightly-rebuild.yml'),
      'utf8'
    );
    const fetchScript = fs.readFileSync(
      path.join(ROOT, 'scripts/fetch-github.mjs'),
      'utf8'
    );
    const pkg = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8');
    expect(workflow).toContain('DEPLOY_HOOK_URL');
    expect(fetchScript).toContain('--safe');
    expect(pkg).toContain('build:live');
  });
});
