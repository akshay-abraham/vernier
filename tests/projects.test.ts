import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

const ALL_SLUGS = [
  'lyra',
  'mitra',
  'blab',
  'rustle',
  'mnemo',
  'm57',
  'driver-guard',
  'nephra',
  'tachyon-dots',
  'quantalink',
];

describe('Slice 5: Projects Catalog & Deep Case Studies', () => {
  it('ships authentic real product plates for Lyra, M57, Driver Guard, and Vernier plus official Obsidian/Fedora/KDE marks', () => {
    for (const file of [
      'lyra-product.webp',
      'm57-product.webp',
      'driver-guard-product.webp',
      'vernier-product.webp',
    ]) {
      const full = path.join(ROOT, 'src/assets/plates', file);
      expect(fs.existsSync(full), `Missing ${file}`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(20_000);
    }

    const specimen = fs.readFileSync(
      path.join(ROOT, 'src/components/projects/ProjectSpecimen.astro'),
      'utf8'
    );
    expect(specimen).toContain("getBrandIconPath('obsidian')");
    expect(specimen).toContain("getBrandIconPath('fedora')");
    expect(specimen).toContain("getBrandIconPath('kdeplasma')");
    expect(specimen).not.toContain('REAL PRODUCT CAPTURE');
  });

  it('enforces Solid Matte Law (zero backdrop-filter blur, zero purple, zero em dashes) on Slice 5 files', () => {
    const files = [
      'src/styles/projects.css',
      'src/components/projects/ProjectSpecimen.astro',
      'src/lib/projects-interactions.ts',
      'src/pages/projects/index.astro',
      'src/pages/projects/[slug].astro',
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

  it('covers all 10 MDX project dossiers cleanly', () => {
    for (const slug of ALL_SLUGS) {
      const mdx = path.join(ROOT, 'src/content/projects', `${slug}.mdx`);
      expect(fs.existsSync(mdx), `Missing MDX for ${slug}`).toBe(true);
    }
  });
});
