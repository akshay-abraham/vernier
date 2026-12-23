import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { IDENTITY } from '../src/data/identity';
import { SKILL_BANKS } from '../src/data/skills';
import { FEATURED_FILMS, FILMS } from '../src/lib/films';
import { getGithubCalendar } from '../src/lib/github';
import {
  executeTerminalCommand,
  getTerminalCompletions,
  type TerminalSnapshot,
} from '../src/lib/terminal-engine';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeSnapshot(): TerminalSnapshot {
  const gh = getGithubCalendar();
  return {
    name: IDENTITY.name,
    alternateName: IDENTITY.alternateName,
    role: IDENTITY.role,
    location: IDENTITY.location.label,
    coordinates: IDENTITY.location.coordinates,
    email: IDENTITY.email,
    whatsappUrl: 'https://wa.me/919946141445',
    summary: IDENTITY.summary,
    projects: [
      {
        id: 'lyra',
        name: 'Lyra',
        tagline: 'A safer way to grow up with AI',
        category: 'AI & learning',
        discipline: 'ai',
        status: 'active',
        description: 'AI learning system built around independent reasoning.',
        tags: ['AI', 'TypeScript', 'Astro'],
        metrics: [{ label: 'AIBoomi Kochi', value: '1st / 81 teams' }],
        website: 'https://lyraedu.app',
        href: '/projects/lyra',
      },
      {
        id: 'blab',
        name: 'Blab',
        tagline: 'Native Rust Wayland dictation',
        category: 'Native Rust',
        discipline: 'rust',
        status: 'shipped',
        description: 'Low-memory Rust dictation on Linux Wayland.',
        tags: ['Rust', 'Wayland'],
        metrics: [{ label: 'Idle RSS', value: '5.9 MiB' }],
        github: 'https://github.com/akshay-abraham/blab',
        href: '/projects/blab',
      },
    ],
    awards: IDENTITY.awards.map((a) => ({
      title: a.title,
      project: a.project,
      date: a.date,
      summary: a.summary,
    })),
    skillBanks: SKILL_BANKS.map((b) => ({
      title: b.title,
      skills: b.skills.map((s) => ({ name: s.name, projects: s.projects })),
    })),
    profiles: IDENTITY.officialProfiles.map((p) => ({
      id: p.id,
      label: p.label,
      handle: p.handle,
      url: p.url,
    })),
    github: {
      username: gh.username,
      total: gh.total,
      activeDays: gh.activeDays,
      longestStreak: gh.longestStreak,
      fetchedAt: gh.fetchedAt,
    },
    cinema: {
      total: FILMS.length,
      featuredCount: FEATURED_FILMS.length,
      earliestYear: 1925,
      latestYear: 2026,
      items: FEATURED_FILMS.map((f) => ({
        title: f.title,
        year: f.year,
        director: f.director,
        mediaType: f.mediaType,
        featured: f.featured,
      })),
    },
  };
}

describe('Slice 7B: Vernier Interactive Terminal Engine & Drawer', () => {
  it('enforces Solid Matte Law (zero glass blur, zero purple, zero em dashes)', () => {
    const files = [
      'src/lib/terminal-engine.ts',
      'src/lib/terminal-data.ts',
      'src/components/islands/TerminalConsole.svelte',
      'src/styles/terminal.css',
      'src/pages/terminal.astro',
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

  it('executes core CLI commands and returns structured actions', () => {
    const snap = makeSnapshot();

    const who = executeTerminalCommand('whoami', snap);
    expect(who.lines.some((l) => l.text.includes('Akshay Abraham'))).toBe(true);

    const lyra = executeTerminalCommand('lyra', snap);
    expect(lyra.lines.some((l) => l.text.includes('1st / 81 teams'))).toBe(
      true
    );

    const nav = executeTerminalCommand('open watch', snap);
    expect(nav.navigate).toBe('/watch');

    const watch = executeTerminalCommand('watch dune', snap);
    expect(watch.lines.some((l) => l.text.includes('Dune: Part Three'))).toBe(
      true
    );

    const skills = executeTerminalCommand('skills rust', snap);
    expect(skills.lines.some((l) => l.text.includes('blab, rustle'))).toBe(
      true
    );

    const sfx = executeTerminalCommand('sfx off', snap);
    expect(sfx.sfx).toBe('off');

    const pulse = executeTerminalCommand('pulse', snap);
    expect(pulse.pulse).toBe(true);

    const clear = executeTerminalCommand('clear', snap);
    expect(clear.clear).toBe(true);
  });

  it('supports Tab completion for commands, project slugs, and open routes', () => {
    const snap = makeSnapshot();
    expect(getTerminalCompletions('neo', snap)).toEqual(['neofetch']);
    expect(getTerminalCompletions('open ly', snap)).toEqual(['open lyra']);
    expect(getTerminalCompletions('sfx o', snap)).toEqual([
      'sfx on',
      'sfx off',
    ]);
  });
});
