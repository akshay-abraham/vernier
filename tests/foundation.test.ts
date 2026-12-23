import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GOOGLE_SITE_VERIFICATION } from '@/data/identity';

const root = process.cwd();

describe('Slice 1 foundation invariants', () => {
  it('preserves the exact Google site verification tag via single-source identity', () => {
    expect(GOOGLE_SITE_VERIFICATION).toBe(
      '-ggF-eMSfmD9YH-4yLzcQDEjUmv9WBmZuwxjsFAHifA'
    );
    const layout = readFileSync(
      join(root, 'src/layouts/AtelierLayout.astro'),
      'utf8'
    );
    expect(layout).toContain('GOOGLE_SITE_VERIFICATION');
  });

  it('provides the Signal Vermilion ak. favicon and preserved Vercel redirects', () => {
    expect(existsSync(join(root, 'public/favicon.svg'))).toBe(true);
    const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
    expect(vercel.redirects).toEqual(
      expect.arrayContaining([
        {
          source: '/sitemap.xml',
          destination: '/sitemap-index.xml',
          permanent: true,
        },
        { source: '/about', destination: '/journey', permanent: true },
      ])
    );
    for (const asset of ['apple-icon.png', 'favicon.ico', 'Portfolio.pdf']) {
      expect(existsSync(join(root, 'public', asset))).toBe(true);
    }
  });

  it('defines zero purple colors in the core token layer', () => {
    const tokens = readFileSync(
      join(root, 'src/styles/tokens.css'),
      'utf8'
    ).replace(/\/\*[\s\S]*?\*\//g, '');
    expect(tokens).toContain('#e63b1e');
    expect(tokens).toContain('#f6f2e9');
    expect(tokens.toLowerCase()).not.toContain('purple');
    expect(tokens.toLowerCase()).not.toContain('violet');
    expect(tokens.toLowerCase()).not.toContain('indigo');
  });
});
