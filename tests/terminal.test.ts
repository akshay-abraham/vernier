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

describe('Slice R3: Floating KDE Plasma Foot Terminal & Real Oh My Posh Prompt', () => {
  it('enforces Solid Matte Law, removes CommandPortal, and omits compass background on terminal', () => {
    expect(
      fs.existsSync(
        path.join(ROOT, 'src/components/islands/CommandPortal.svelte')
      )
    ).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src/pages/terminal.astro'))).toBe(
      false
    );

    const files = [
      'src/lib/terminal-engine.ts',
      'src/lib/terminal-data.ts',
      'src/components/islands/TerminalConsole.svelte',
      'src/styles/terminal.css',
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

    const css = fs.readFileSync(
      path.join(ROOT, 'src/styles/terminal.css'),
      'utf8'
    );
    expect(css).not.toContain('pattern-compass');
    expect(css).toContain('#0d1117');
  });

  it('supports both fastfetch and neofetch plus credible Fedora and KDE Plasma commands', () => {
    const snap = makeSnapshot();

    const ff = executeTerminalCommand('fastfetch', snap);
    expect(ff.exitCode).toBe(0);
    expect(ff.lines.some((l) => l.text.includes('Fedora Linux'))).toBe(true);
    expect(ff.lines.some((l) => l.text.includes('foot 1.28.0'))).toBe(true);

    const nf = executeTerminalCommand('neofetch', snap);
    expect(nf.exitCode).toBe(0);
    expect(nf.lines.some((l) => l.text.includes('Plasma 6.3'))).toBe(true);

    const kinfo = executeTerminalCommand('kinfo', snap);
    expect(kinfo.lines.some((l) => l.text.includes('Wayland'))).toBe(true);

    const dnf = executeTerminalCommand('dnf repolist', snap);
    expect(dnf.lines.some((l) => l.text.includes('akshayabraham:blab'))).toBe(
      true
    );

    const blabSvc = executeTerminalCommand(
      'systemctl --user status blab',
      snap
    );
    expect(blabSvc.lines.some((l) => l.text.includes('5.9M'))).toBe(true);

    const osRel = executeTerminalCommand('cat /etc/os-release', snap);
    expect(osRel.lines.some((l) => l.text.includes('ID=fedora'))).toBe(true);

    const missing = executeTerminalCommand('doesnotexist', snap);
    expect(missing.exitCode).toBe(1);

    expect(getTerminalCompletions('fast', snap)).toEqual(['fastfetch']);
    expect(getTerminalCompletions('ki', snap)).toEqual(['kinfo']);
  });
});
