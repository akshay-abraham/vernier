import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_SKILLS } from '../src/data/skills';
import { getBrandIconPath } from '../src/lib/brand-icons';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 6B: Skills Patchbay, Swiss Print Resume, and Links Portal', () => {
  it('resolves a bespoke or official monochrome SVG path for every skill', () => {
    expect(ALL_SKILLS.length).toBeGreaterThanOrEqual(35);
    for (const skill of ALL_SKILLS) {
      const d = getBrandIconPath(skill.iconSlug);
      expect(d, `Missing SVG icon path for skill ${skill.name}`).toBeTruthy();
      expect((d ?? '').length).toBeGreaterThanOrEqual(16);
    }
  });

  it('enforces Solid Matte Material Law (zero glass blur, zero purple, zero em dashes) across Slice 6B files', () => {
    const files = [
      'src/components/islands/SkillsPatchbay.svelte',
      'src/styles/skills.css',
      'src/pages/skills.astro',
      'src/styles/resume.css',
      'src/pages/resume.astro',
      'src/styles/links.css',
      'src/pages/links.astro',
      'scripts/generate-resume.mjs',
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

  it('includes print layout rules on /resume, DefinedTermSet JSON-LD on /skills, and rel="me" on /links', () => {
    const skillsPage = fs.readFileSync(
      path.join(ROOT, 'src/pages/skills.astro'),
      'utf8'
    );
    const resumeCss = fs.readFileSync(
      path.join(ROOT, 'src/styles/resume.css'),
      'utf8'
    );
    const linksPage = fs.readFileSync(
      path.join(ROOT, 'src/pages/links.astro'),
      'utf8'
    );
    expect(skillsPage).toContain('DefinedTermSet');
    expect(resumeCss).toContain('@media print');
    expect(resumeCss).toContain('size: A4 portrait');
    expect(resumeCss).toContain('print-color-adjust: exact');
    expect(resumeCss).toContain('.vernier-header');
    expect(resumeCss).toContain('.vernier-footer');
    expect(resumeCss).toContain('.glb-backdrop');
    expect(linksPage).toContain('me noopener noreferrer');

    const resumePage = fs.readFileSync(
      path.join(ROOT, 'src/pages/resume.astro'),
      'utf8'
    );
    expect(resumePage).not.toContain('resumePrintBtn');
    expect(resumePage).not.toContain('Print / Save PDF');
    expect(resumePage).toContain('Open PDF ↗');
    expect(resumePage).toContain('resume-action-btn is-primary');

    const pdfPath = path.join(ROOT, 'public/Portfolio.pdf');
    expect(fs.existsSync(pdfPath)).toBe(true);
    expect(fs.statSync(pdfPath).size).toBeGreaterThan(50_000);

    const pdfRaw = fs.readFileSync(pdfPath, 'latin1');
    const countMatch = pdfRaw.match(/\/Type\s*\/Pages[\s\S]*?\/Count\s+(\d+)/);
    const pageMatches = pdfRaw.match(/\/Type\s*\/Page\b/g) ?? [];
    const pageCount = countMatch ? Number(countMatch[1]) : pageMatches.length;
    expect(pageCount).toBe(1);

    const uris = [...pdfRaw.matchAll(/\/URI\s*\(([^)]+)\)/g)].map((m) => m[1]);
    expect(uris.length).toBeGreaterThanOrEqual(20);
    expect(
      uris.some((u) => /^https?:\/\/(localhost|127\.0\.0\.1)\b/i.test(u))
    ).toBe(false);
    const normalizedUris = uris.map((u) => u.replace(/\/$/, '').toLowerCase());
    expect(new Set(normalizedUris).size).toBe(normalizedUris.length);
    expect(uris.some((u) => u.endsWith('/resume'))).toBe(true);
  });
});
