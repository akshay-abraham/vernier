import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_SKILLS } from '../src/data/skills';
import { getBrandIconPath } from '../src/lib/brand-icons';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Slice 6B: Skills Patchbay, Swiss Print Resume, and Links Portal', () => {
  it('resolves a bespoke or official monochrome SVG path for all 36 skills', () => {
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
    expect(resumeCss).toContain('size: A4');
    expect(linksPage).toContain('me noopener noreferrer');
  });
});
