import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { IDENTITY } from '../src/data/identity';
import { SKILL_BANKS } from '../src/data/skills';
import { FEATURED_FILMS, FILMS } from '../src/lib/films';
import { getGithubCalendar } from '../src/lib/github';
import {
  executeTerminalCommand,
  getInlineGhostSuggestion,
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
        metrics: [{ label: 'Idle PSS', value: '4.0 MiB' }],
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
        featured: f.verdict === 'standout',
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
      if (rel !== 'src/styles/terminal.css') {
        expect(
          /backdrop-filter\s*:/i.test(stripped),
          `Frosted blur in ${rel}`
        ).toBe(false);
      }
    }

    const css = fs.readFileSync(
      path.join(ROOT, 'src/styles/terminal.css'),
      'utf8'
    );
    const svelte = fs.readFileSync(
      path.join(ROOT, 'src/components/islands/TerminalConsole.svelte'),
      'utf8'
    );
    const layout = fs.readFileSync(
      path.join(ROOT, 'src/layouts/AtelierLayout.astro'),
      'utf8'
    );

    // Floating terminal guarantees: Vernier-native palette (no foot.ini green), thin 28px titlebar,
    // subtle Foot translucency on terminal only, official Fedora SVG prop, inline ghost autocomplete
    expect(css).not.toContain('pattern-compass');
    expect(css).toContain('rgba(20, 18, 16, 0.88)');
    expect(css).toContain('backdrop-filter: blur(10px)');
    expect(css).toContain('height: 28px');
    expect(css).not.toContain('#5acb76');
    expect(css).not.toContain('#56d364');
    expect(css).not.toContain('foot-quick-bar');
    expect(svelte).not.toContain('foot-quick-bar');
    expect(svelte).toContain('foot-ghost-layer');
    expect(svelte).toContain('fedoraIconPath');
    expect(layout).toContain("getBrandIconPath('fedora')");
  });

  it('supports custom ak. monogram fetch, stateful cd + eza ls, and credible Fedora/KDE commands', () => {
    const snap = makeSnapshot();

    const ff = executeTerminalCommand('fastfetch', snap);
    expect(ff.exitCode).toBe(0);
    expect(ff.lines.some((l) => l.text.includes('Fedora Linux 45'))).toBe(true);
    expect(ff.lines.some((l) => l.text.includes('7.3.10-300.fc45'))).toBe(true);
    expect(ff.lines.some((l) => l.text.includes('KDE Plasma 6.8.4'))).toBe(
      true
    );
    expect(ff.lines.some((l) => l.text.includes('foot 1.28.0'))).toBe(true);
    expect(
      ff.lines.some((l) => l.segments?.some((s) => s.tone === 'vermilion'))
    ).toBe(true);

    const nf = executeTerminalCommand('neofetch', snap);
    expect(nf.exitCode).toBe(0);
    expect(nf.lines.some((l) => l.text.includes('KDE Plasma 6.8.4'))).toBe(
      true
    );

    // Stateful cd & pwd & eza-style ls
    const cdProj = executeTerminalCommand('cd projects', snap);
    expect(cdProj.exitCode).toBe(0);
    expect(cdProj.cwd).toBe('~/vernier/projects');

    const lsProj = executeTerminalCommand('eza -la', snap, cdProj.cwd);
    expect(lsProj.exitCode).toBe(0);
    expect(lsProj.lines.some((l) => l.text.includes('lyra/'))).toBe(true);
    expect(lsProj.lines.some((l) => l.text.includes('drwxr-xr-x'))).toBe(true);

    const cdLyra = executeTerminalCommand('cd lyra', snap, cdProj.cwd);
    expect(cdLyra.exitCode).toBe(0);
    expect(cdLyra.cwd).toBe('~/vernier/projects/lyra');

    const pwdLyra = executeTerminalCommand('pwd', snap, cdLyra.cwd);
    expect(pwdLyra.lines[0]?.text).toBe('/home/akshay/vernier/projects/lyra');

    const catReadme = executeTerminalCommand('cat README.md', snap, cdLyra.cwd);
    expect(catReadme.exitCode).toBe(0);
    expect(catReadme.lines.some((l) => l.text.includes('Lyra'))).toBe(true);

    const cdUp = executeTerminalCommand('cd ..', snap, cdLyra.cwd);
    expect(cdUp.cwd).toBe('~/vernier/projects');

    const cdHome = executeTerminalCommand('cd ~', snap, cdLyra.cwd);
    expect(cdHome.cwd).toBe('~/vernier');

    const kinfo = executeTerminalCommand('kinfo', snap);
    expect(kinfo.lines.some((l) => l.text.includes('Wayland'))).toBe(true);

    const dnf = executeTerminalCommand('dnf repolist', snap);
    expect(dnf.lines.some((l) => l.text.includes('akshayabraham:blab'))).toBe(
      true
    );
    expect(dnf.lines.some((l) => l.text.includes('brave-browser'))).toBe(true);
    expect(dnf.lines.some((l) => l.text.includes('lihaohong:yazi'))).toBe(true);
    expect(dnf.lines.some((l) => l.text.includes('gh-cli'))).toBe(true);

    const blabSvc = executeTerminalCommand(
      'systemctl --user status blab',
      snap
    );
    expect(blabSvc.lines.some((l) => l.text.includes('4.0M'))).toBe(true);

    const osRel = executeTerminalCommand('cat /etc/os-release', snap);
    expect(osRel.lines.some((l) => l.text.includes('ID=fedora'))).toBe(true);

    const missing = executeTerminalCommand('doesnotexist', snap);
    expect(missing.exitCode).toBe(1);

    // Local VFS files advertised by ls/completions work in open and cat
    const openPdf = executeTerminalCommand('open Portfolio.pdf', snap);
    expect(openPdf.exitCode).toBe(0);
    expect(openPdf.navigate).toBe('/Portfolio.pdf');
    expect(openPdf.external).toBe(true);

    const openLive = executeTerminalCommand('open live.url', snap, cdLyra.cwd);
    expect(openLive.exitCode).toBe(0);
    expect(openLive.navigate).toBe('https://lyraedu.app');
    expect(openLive.external).toBe(true);

    const catPatchbay = executeTerminalCommand(
      'cat patchbay.toml',
      snap,
      '~/vernier/skills'
    );
    expect(catPatchbay.exitCode).toBe(0);

    const catStandouts = executeTerminalCommand(
      'cat standouts.log',
      snap,
      '~/vernier/watch'
    );
    expect(catStandouts.exitCode).toBe(0);
    expect(
      catStandouts.lines.some((l) => l.text.includes('Disclosure Day'))
    ).toBe(true);

    expect(getTerminalCompletions('fast', snap)).toEqual(['fastfetch']);
    expect(getTerminalCompletions('ki', snap)).toEqual(['kinfo']);
    expect(getInlineGhostSuggestion('fast', [], snap)).toBe('fastfetch');
    expect(getInlineGhostSuggestion('cd p', [], snap)).toBe('cd projects');
    expect(
      getInlineGhostSuggestion('cd l', [], snap, '~/vernier/projects')
    ).toBe('cd lyra');
    expect(getInlineGhostSuggestion('sys', [], snap)).toBe(
      'systemctl --user status blab'
    );
    expect(getInlineGhostSuggestion('ly', ['lyra'], snap)).toBe('lyra');
  });
});
