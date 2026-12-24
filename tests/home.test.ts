import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FEATURED_FILMS } from '../src/lib/films';
import {
  calibrateContributionLevel,
  computeContributionThresholds,
} from '../src/lib/github';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 4A, 4B & 6A-R: Material Law, Visuals, Curated Reel & Clean Chrome', () => {
  it('ships the authentic Lyra product art plate in src/assets/plates', () => {
    const full = path.join(ROOT, 'src/assets/plates/lyra-product.webp');
    expect(fs.existsSync(full), 'Missing authentic lyra-product.webp').toBe(
      true
    );
    expect(fs.statSync(full).size).toBeGreaterThan(20_000);
  });

  it('enforces Zero Frosted Glassmorphism (no backdrop-filter blur) and zero purple across all homepage & shell files', () => {
    const files = [
      'src/styles/tokens.css',
      'src/styles/chrome.css',
      'src/styles/home.css',
      'src/styles/home-bottom.css',
      'src/layouts/AtelierLayout.astro',
      'src/components/islands/TerminalConsole.svelte',
      'src/components/chrome/Header.astro',
      'src/components/chrome/PhotoLightbox.astro',
      'src/components/chrome/SiteFooter.astro',
      'src/components/chrome/VernierRuler.astro',
      'src/components/home/HeroCover.astro',
      'src/components/home/ManifestoBand.astro',
      'src/components/home/FlagshipDossiers.astro',
      'src/components/home/GithubOscillograph.astro',
      'src/components/home/CinemaEconomistRibbon.astro',
      'src/components/home/JourneyPreview.astro',
      'src/components/home/ContactPortal.astro',
      'src/lib/shutter.ts',
      'src/lib/chrome.ts',
      'src/lib/modal-focus.ts',
      'src/lib/home-interactions.ts',
      'src/lib/brand-icons.ts',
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

  it('curates standout favorites for the moving 35mm reel without arbitrary 30 cap', () => {
    expect(FEATURED_FILMS.length).toBeGreaterThanOrEqual(15);
    const titles = FEATURED_FILMS.map((f) => f.title);
    expect(titles).toContain('Dune: Part Three');
    expect(titles).toContain('Flow');
    expect(titles).toContain('Everything Everywhere All at Once');
    expect(titles).toContain('Wildwood');
    expect(titles).toContain('You Can See Everything');
    expect(titles).toContain('Parasite');
    expect(titles).toContain('Kishkindha Kaandam');
    expect(titles).toContain('Attack on Titan');
    expect(titles).toContain('Squid Game');
    expect(titles).toContain('Spider-Man: Across the Spider-Verse');
    expect(titles).toContain('The Shawshank Redemption');
    expect(titles).not.toContain('Past Lives');
    expect(titles).not.toContain('The Brutalist');
  });

  it('keeps top header uncluttered, moves SFX to bottom-right pill, and mounts global lightbox on body', () => {
    const header = fs.readFileSync(
      path.join(ROOT, 'src/components/chrome/Header.astro'),
      'utf8'
    );
    const layout = fs.readFileSync(
      path.join(ROOT, 'src/layouts/AtelierLayout.astro'),
      'utf8'
    );
    const portal = fs.readFileSync(
      path.join(ROOT, 'src/components/home/ContactPortal.astro'),
      'utf8'
    );
    expect(header).not.toContain('kottayamClock');
    expect(header).not.toContain('sfxToggleBtn');
    expect(layout).toContain('corner-sfx-pill');
    expect(layout).toContain('<PhotoLightbox />');
    expect(layout).toContain('client:media="(min-width: 901px)"');
    expect(portal).not.toContain('Verified External References');
  });

  it('documents all 4 Lyra podiums, HackTVM, YC, and exact Blab PSS specs', () => {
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
    expect(dossiers).toContain('4.0 MiB');
    expect(dossiers).toContain('11.9 MiB');
  });

  it('includes curated GitHub organizations (lyraedu, brave, zen-browser only) and inline Economist SVG wordmark', () => {
    const ghComp = fs.readFileSync(
      path.join(ROOT, 'src/components/home/GithubOscillograph.astro'),
      'utf8'
    );
    const identity = fs.readFileSync(
      path.join(ROOT, 'src/data/identity.ts'),
      'utf8'
    );
    const ribbon = fs.readFileSync(
      path.join(ROOT, 'src/components/home/CinemaEconomistRibbon.astro'),
      'utf8'
    );
    expect(identity).toContain("id: 'lyraedu'");
    expect(identity).toContain("iconSlug: 'lyra'");
    expect(identity).toContain("id: 'brave'");
    expect(identity).toContain("id: 'zen-browser'");
    expect(identity).not.toMatch(/me50|code50|revanth/i);
    expect(ghComp).toContain('GITHUB_ORGS');
    expect(ghComp).not.toContain('LYRA · MITRA · BLAB · RUSTLE');
    expect(ghComp).not.toContain('gh-org-verified');
    expect(ribbon).toContain('EconomistWordmark');

    const foley = fs.readFileSync(path.join(ROOT, 'src/lib/foley.ts'), 'utf8');
    expect(foley).toContain('public hover(');
    expect(foley).toContain('public cell(');
    expect(foley).toContain('public verdict(');
    expect(foley).toContain('public drawer(');
    expect(foley).toContain('public patch(');
    expect(foley).toContain('public shutterTick(');
    expect(foley).toContain('public ripple(');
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

  it('calibrates GitHub activity levels across all 5 tiers and strips dev jargon from production UI', () => {
    const fixtureDays = Array.from({ length: 60 }, (_, i) => ({
      date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      count: i % 5 === 0 ? 0 : i === 59 ? 52 : (i % 14) + 1,
      level: 0 as const,
    }));
    const thresholds = computeContributionThresholds(fixtureDays);
    const countsByLevel = [0, 0, 0, 0, 0];
    for (const d of fixtureDays) {
      countsByLevel[calibrateContributionLevel(d.count, thresholds)]++;
    }
    expect(countsByLevel[0]).toBeGreaterThan(0);
    expect(countsByLevel[1]).toBeGreaterThan(0);
    expect(countsByLevel[2]).toBeGreaterThan(0);
    expect(countsByLevel[3]).toBeGreaterThan(0);
    expect(countsByLevel[4]).toBeGreaterThan(0);

    const footer = fs.readFileSync(
      path.join(ROOT, 'src/components/chrome/SiteFooter.astro'),
      'utf8'
    );
    const reel = fs.readFileSync(
      path.join(ROOT, 'src/components/home/CinemaEconomistRibbon.astro'),
      'utf8'
    );
    const ghComp = fs.readFileSync(
      path.join(ROOT, 'src/components/home/GithubOscillograph.astro'),
      'utf8'
    );
    expect(footer).not.toContain('Fedora KDE');
    expect(footer).not.toContain('Dotfiles');
    expect(footer).not.toContain('statically');
    expect(reel).not.toContain('VERNIER');
    expect(reel).not.toContain('LAZY-LOADED');
    expect(reel).not.toContain('rolling on 35mm');
    expect(reel).not.toContain('35MM FAVORITES REEL');
    expect(reel).toContain('data-film-reel');
    expect(ghComp).not.toContain('STATIC SNAPSHOT');
    expect(ghComp).not.toContain('Zero Client Fetch');
  });

  it('protects sticky cascading Flagship Dossiers, Stage 2 interactive compass surfaces, monumental v3 footer, tilted moments, SFX label, and new-tab PDF links', () => {
    const atelierCss = fs.readFileSync(
      path.join(ROOT, 'src/styles/atelier.css'),
      'utf8'
    );
    const homeCss = fs.readFileSync(
      path.join(ROOT, 'src/styles/home.css'),
      'utf8'
    );
    const homeBottomCss = fs.readFileSync(
      path.join(ROOT, 'src/styles/home-bottom.css'),
      'utf8'
    );
    const footer = fs.readFileSync(
      path.join(ROOT, 'src/components/chrome/SiteFooter.astro'),
      'utf8'
    );
    const dossiers = fs.readFileSync(
      path.join(ROOT, 'src/components/home/FlagshipDossiers.astro'),
      'utf8'
    );
    const layout = fs.readFileSync(
      path.join(ROOT, 'src/layouts/AtelierLayout.astro'),
      'utf8'
    );
    const chrome = fs.readFileSync(
      path.join(ROOT, 'src/lib/chrome.ts'),
      'utf8'
    );
    const resumePage = fs.readFileSync(
      path.join(ROOT, 'src/pages/resume.astro'),
      'utf8'
    );
    const skillsPage = fs.readFileSync(
      path.join(ROOT, 'src/pages/skills.astro'),
      'utf8'
    );

    // Sticky dossiers stay crisp solid matte without distracting compass overlay
    expect(atelierCss).not.toMatch(
      /\[data-compass-surface\]\s*\{[^}]*position:\s*relative/
    );
    expect(homeCss).toMatch(/\.dossier-card\s*\{[\s\S]*?position:\s*sticky;/);
    expect(dossiers).not.toContain('data-compass-surface=');

    const compassLib = fs.readFileSync(
      path.join(ROOT, 'src/lib/compass-surfaces.ts'),
      'utf8'
    );
    expect(compassLib).toContain('alignRadius');
    expect(compassLib).toContain('colorRadius');

    // Compact horizontal monumental footer with centered watermark & social icon row
    expect(footer).toContain('AKSHAY ABRAHAM');
    expect(footer).toContain('footer-watermark-band');
    expect(footer).toContain('footer-social-row');
    expect(footer).toContain('data-compass-surface="dark"');
    expect(footer).not.toContain('llms.txt');
    expect(footer).not.toContain('RSS Feed');
    expect(footer).not.toContain('Sitemap');

    // Tilted archival photo prints in Moments section
    expect(homeBottomCss).toMatch(
      /\.print-card:nth-child\(1\)[\s\S]*?rotate\(/
    );

    // Corner button uses SFX on / SFX off (never Sound on)
    expect(layout).toContain('>SFX on<');
    expect(chrome).toContain("'SFX on'");
    expect(chrome).toContain("'SFX off'");
    expect(chrome).not.toContain("'Sound on'");

    // PDF links always open in a new tab (strictly within the same <a> tag)
    expect(resumePage).toMatch(
      /href=\{IDENTITY\.resumePdf\}[^>]*target="_blank"/
    );
    expect(skillsPage).toMatch(
      /href=\{IDENTITY\.resumePdf\}[^>]*target="_blank"/
    );
  });
});
