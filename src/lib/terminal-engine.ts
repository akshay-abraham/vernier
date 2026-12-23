export interface TerminalProjectItem {
  id: string;
  name: string;
  tagline: string;
  category: string;
  discipline: string;
  status: string;
  description: string;
  tags: string[];
  metrics: Array<{ label: string; value: string }>;
  website?: string;
  github?: string;
  href: string;
}

export interface TerminalAwardItem {
  title: string;
  project: string;
  date: string;
  summary: string;
}

export interface TerminalSkillBank {
  title: string;
  skills: Array<{ name: string; projects: string[] }>;
}

export interface TerminalFilmItem {
  title: string;
  year: number;
  director?: string;
  mediaType: 'movie' | 'tv';
  featured?: boolean;
}

export interface TerminalProfileItem {
  id: string;
  label: string;
  handle: string;
  url: string;
}

export interface TerminalSnapshot {
  name: string;
  alternateName: string;
  role: string;
  location: string;
  coordinates: string;
  email: string;
  whatsappUrl: string;
  summary: string;
  projects: TerminalProjectItem[];
  awards: TerminalAwardItem[];
  skillBanks: TerminalSkillBank[];
  profiles: TerminalProfileItem[];
  github: {
    username: string;
    total: number;
    activeDays: number;
    longestStreak: number;
    fetchedAt: string;
  };
  cinema: {
    total: number;
    featuredCount: number;
    earliestYear: number;
    latestYear: number;
    items: TerminalFilmItem[];
  };
}

export interface TerminalLine {
  kind: 'text' | 'accent' | 'muted' | 'success' | 'error' | 'ascii' | 'link';
  text: string;
  href?: string;
  external?: boolean;
}

export interface TerminalResult {
  lines: TerminalLine[];
  clear?: boolean;
  close?: boolean;
  navigate?: string;
  sfx?: 'on' | 'off' | 'toggle';
  pulse?: boolean;
  companion?: string;
}

const BASE_COMMANDS = [
  'help',
  'whoami',
  'projects',
  'ls',
  'open',
  'cat',
  'awards',
  'wins',
  'skills',
  'watch',
  'economist',
  'github',
  'links',
  'contact',
  'sfx',
  'pulse',
  'companion',
  'neofetch',
  'uname',
  'pwd',
  'date',
  'echo',
  'clear',
  'exit',
] as const;

const ROUTE_MAP: Record<string, string> = {
  home: '/',
  '/': '/',
  projects: '/projects',
  builds: '/projects',
  journey: '/journey',
  story: '/journey',
  about: '/journey',
  skills: '/skills',
  patchbay: '/skills',
  watch: '/watch',
  cinema: '/watch',
  films: '/watch',
  resume: '/resume',
  cv: '/resume',
  links: '/links',
  portal: '/links',
  terminal: '/terminal',
};

export function getTerminalCompletions(
  rawInput: string,
  snapshot: TerminalSnapshot
): string[] {
  const trimmed = rawInput.trimStart();
  if (!trimmed) return [...BASE_COMMANDS];

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1 && !rawInput.endsWith(' ')) {
    const prefix = parts[0].toLowerCase();
    const projectSlugs = snapshot.projects.map((p) => p.id);
    return [...BASE_COMMANDS, ...projectSlugs].filter((cmd) =>
      cmd.startsWith(prefix)
    );
  }

  const head = parts[0].toLowerCase();
  const argPrefix = rawInput.endsWith(' ')
    ? ''
    : (parts[parts.length - 1] ?? '').toLowerCase();

  if (head === 'open' || head === 'cat') {
    const candidates = [
      ...Object.keys(ROUTE_MAP).filter((k) => k !== '/'),
      ...snapshot.projects.map((p) => p.id),
    ];
    return Array.from(new Set(candidates))
      .filter((c) => c.startsWith(argPrefix))
      .map((c) => `${head} ${c}`);
  }

  if (head === 'sfx') {
    return ['on', 'off', 'toggle']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `sfx ${opt}`);
  }

  if (head === 'companion') {
    return ['cat', 'wisp', 'fold', 'off']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `companion ${opt}`);
  }

  return [];
}

function formatProjectDossier(project: TerminalProjectItem): TerminalLine[] {
  const out: TerminalLine[] = [
    {
      kind: 'accent',
      text: `${project.name.toUpperCase()} // ${project.category} [${project.status.toUpperCase()}]`,
    },
    { kind: 'text', text: project.tagline },
    { kind: 'muted', text: project.description },
  ];

  if (project.metrics.length > 0) {
    out.push({
      kind: 'success',
      text:
        'SPECS: ' +
        project.metrics.map((m) => `${m.label}: ${m.value}`).join(' · '),
    });
  }

  out.push({
    kind: 'muted',
    text: `STACK: ${project.tags.join(' · ')}`,
  });

  out.push({
    kind: 'link',
    text: `Open full dossier -> ${project.href}`,
    href: project.href,
  });

  if (project.website) {
    out.push({
      kind: 'link',
      text: `Live URL -> ${project.website}`,
      href: project.website,
      external: true,
    });
  }

  if (project.github) {
    out.push({
      kind: 'link',
      text: `Source -> ${project.github}`,
      href: project.github,
      external: true,
    });
  }

  return out;
}

export function executeTerminalCommand(
  rawInput: string,
  snapshot: TerminalSnapshot
): TerminalResult {
  const input = rawInput.trim();
  if (!input) return { lines: [] };

  const tokens = input.split(/\s+/);
  const cmd = tokens[0].toLowerCase();
  const argStr = tokens.slice(1).join(' ').trim();
  const argLower = argStr.toLowerCase();

  if (cmd === 'clear' || cmd === 'cls') {
    return { lines: [], clear: true };
  }

  if (cmd === 'exit' || cmd === 'quit' || cmd === 'close') {
    return {
      lines: [{ kind: 'muted', text: 'Closing Vernier TTY drawer.' }],
      close: true,
    };
  }

  if (cmd === 'help' || cmd === '?') {
    return {
      lines: [
        { kind: 'accent', text: 'VERNIER CLI // AVAILABLE COMMANDS' },
        {
          kind: 'text',
          text: '  whoami            Profile, role, and base coordinates',
        },
        {
          kind: 'text',
          text: '  projects | ls     List all 10 shipped builds',
        },
        {
          kind: 'text',
          text: '  lyra | blab ...   Inspect any project dossier (or `cat <slug>`)',
        },
        {
          kind: 'text',
          text: '  open <target>     Jump to a route or project (/watch, lyra, resume)',
        },
        {
          kind: 'text',
          text: '  awards | wins     Verified awards ledger (4x Lyra, HackTVM, YC)',
        },
        {
          kind: 'text',
          text: '  skills [query]    List 5 discipline banks or trace a tool',
        },
        {
          kind: 'text',
          text: '  watch [query]     Cinema stats or search Screening Room titles',
        },
        {
          kind: 'text',
          text: '  economist         Weekly print habit & Rustle note',
        },
        {
          kind: 'text',
          text: '  github            Static Option-A contribution oscillograph stats',
        },
        {
          kind: 'text',
          text: '  links | contact   Direct email, WhatsApp & verified profiles',
        },
        {
          kind: 'text',
          text: '  sfx [on|off]      Toggle tactile Web Audio foley',
        },
        {
          kind: 'text',
          text: '  pulse             Trigger magnetic canvas shockwave',
        },
        {
          kind: 'text',
          text: '  companion [mode]  Switch kinetic companion (cat | wisp | fold | off)',
        },
        {
          kind: 'text',
          text: '  neofetch          Vernier system summary',
        },
        {
          kind: 'text',
          text: '  clear | exit      Clear buffer or close drawer',
        },
        {
          kind: 'muted',
          text: 'Tip: Press Tab to autocomplete commands & project slugs, Up/Down for history.',
        },
      ],
    };
  }

  if (cmd === 'whoami') {
    return {
      lines: [
        {
          kind: 'accent',
          text: `${snapshot.name} (${snapshot.alternateName})`,
        },
        { kind: 'text', text: `${snapshot.role} · ${snapshot.location}` },
        { kind: 'muted', text: snapshot.summary },
        {
          kind: 'success',
          text: `OS: Fedora Linux (KDE Plasma Wayland) · Coordinates: ${snapshot.coordinates}`,
        },
        {
          kind: 'link',
          text: 'Inspect Field Journey & 7 event frames -> /journey',
          href: '/journey',
        },
      ],
    };
  }

  if (cmd === 'ls' || cmd === 'projects' || cmd === 'builds') {
    const lines: TerminalLine[] = [
      {
        kind: 'accent',
        text: `SHIPPED BUILDS (${snapshot.projects.length}) // TYPE A SLUG TO INSPECT`,
      },
    ];
    for (const [idx, project] of snapshot.projects.entries()) {
      lines.push({
        kind: 'link',
        text: `  ${String(idx + 1).padStart(2, '0')}  ${project.id.padEnd(14)} ${project.name.padEnd(14)} [${project.discipline.toUpperCase()}]  ${project.tagline}`,
        href: project.href,
      });
    }
    lines.push({
      kind: 'muted',
      text: 'Example: type `lyra`, `blab`, `rustle`, or `open projects`.',
    });
    return { lines };
  }

  // Direct project slug shortcut (`lyra`, `blab`, `rustle`, `mitra`, etc.)
  const directProject = snapshot.projects.find(
    (p) => p.id === cmd || p.name.toLowerCase() === cmd
  );
  if (directProject) {
    return { lines: formatProjectDossier(directProject) };
  }

  if (cmd === 'cat' || cmd === 'inspect') {
    if (!argLower) {
      return {
        lines: [
          {
            kind: 'error',
            text: 'Usage: cat <project-slug> (example: cat lyra or cat blab)',
          },
        ],
      };
    }
    const found = snapshot.projects.find(
      (p) =>
        p.id === argLower ||
        p.name.toLowerCase() === argLower ||
        p.id.includes(argLower)
    );
    if (!found) {
      return {
        lines: [
          {
            kind: 'error',
            text: `No project dossier matching "${argStr}". Run \`projects\` to list all 10.`,
          },
        ],
      };
    }
    return { lines: formatProjectDossier(found) };
  }

  if (cmd === 'open' || cmd === 'cd' || cmd === 'goto') {
    if (!argLower) {
      return {
        lines: [
          {
            kind: 'error',
            text: 'Usage: open <route-or-slug> (home, projects, journey, skills, watch, resume, links, lyra...)',
          },
        ],
      };
    }
    const route = ROUTE_MAP[argLower];
    if (route) {
      return {
        lines: [{ kind: 'success', text: `Navigating to ${route}...` }],
        navigate: route,
        close: true,
      };
    }
    const proj = snapshot.projects.find(
      (p) => p.id === argLower || p.name.toLowerCase() === argLower
    );
    if (proj) {
      return {
        lines: [
          {
            kind: 'success',
            text: `Opening ${proj.name} dossier (${proj.href})...`,
          },
        ],
        navigate: proj.href,
        close: true,
      };
    }
    return {
      lines: [
        {
          kind: 'error',
          text: `Unknown target "${argStr}". Try: projects, journey, skills, watch, resume, links, or lyra.`,
        },
      ],
    };
  }

  if (cmd === 'awards' || cmd === 'wins') {
    const lines: TerminalLine[] = [
      {
        kind: 'accent',
        text: 'VERIFIED AWARDS & RECOGNITION // 4X LYRA · 1X MITRA & MNEMO · YC INDIA',
      },
    ];
    for (const award of snapshot.awards) {
      lines.push({
        kind: 'text',
        text: `  [${award.project}] ${award.title} (${award.date})`,
      });
      lines.push({
        kind: 'muted',
        text: `      ${award.summary}`,
      });
    }
    lines.push({
      kind: 'link',
      text: 'Open Journey Viewfinder & Event Proofs -> /journey',
      href: '/journey',
    });
    return { lines };
  }

  if (cmd === 'skills' || cmd === 'stack') {
    if (argLower) {
      const matches = snapshot.skillBanks.flatMap((b) =>
        b.skills
          .filter((s) => s.name.toLowerCase().includes(argLower))
          .map((s) => ({ ...s, bank: b.title }))
      );
      if (matches.length === 0) {
        return {
          lines: [
            {
              kind: 'error',
              text: `No tool matching "${argStr}" in the 36-tool patchbay.`,
            },
          ],
        };
      }
      return {
        lines: [
          {
            kind: 'accent',
            text: `PATCHBAY TRACE // "${argStr.toUpperCase()}" (${matches.length} MATCH${matches.length === 1 ? '' : 'ES'})`,
          },
          ...matches.map<TerminalLine>((m) => ({
            kind: 'text',
            text: `  ${m.name.padEnd(18)} [${m.bank}] -> ${m.projects.join(', ')}`,
          })),
          {
            kind: 'link',
            text: 'Open Interactive Systems Patchbay -> /skills',
            href: '/skills',
          },
        ],
      };
    }
    const lines: TerminalLine[] = [
      { kind: 'accent', text: 'SYSTEMS PATCHBAY // 05 DISCIPLINE BANKS' },
    ];
    for (const bank of snapshot.skillBanks) {
      lines.push({
        kind: 'text',
        text: `  ${bank.title}: ${bank.skills.map((s) => s.name).join(', ')}`,
      });
    }
    lines.push({
      kind: 'link',
      text: 'Open Interactive Patchbay -> /skills',
      href: '/skills',
    });
    return { lines };
  }

  if (cmd === 'watch' || cmd === 'cinema' || cmd === 'films') {
    if (!argLower) {
      return {
        lines: [
          {
            kind: 'accent',
            text: `THE SCREENING ROOM // ${snapshot.cinema.total} TITLES (${snapshot.cinema.earliestYear} TO ${snapshot.cinema.latestYear})`,
          },
          {
            kind: 'text',
            text: `  Curated 35mm Reel Favorites: ${snapshot.cinema.featuredCount} titles`,
          },
          {
            kind: 'muted',
            text: '  Try `watch featured`, `watch nolan`, `watch dune`, or `open watch`.',
          },
          {
            kind: 'link',
            text: `Browse all ${snapshot.cinema.total} covers & filters -> /watch`,
            href: '/watch',
          },
        ],
      };
    }

    const matches =
      argLower === 'featured' || argLower === 'fav' || argLower === 'favorites'
        ? snapshot.cinema.items.filter((f) => f.featured)
        : snapshot.cinema.items.filter(
            (f) =>
              f.title.toLowerCase().includes(argLower) ||
              (f.director ?? '').toLowerCase().includes(argLower) ||
              String(f.year) === argLower
          );

    if (matches.length === 0) {
      return {
        lines: [
          {
            kind: 'muted',
            text: `No quick match for "${argStr}" in drawer cache. Open /watch to filter all ${snapshot.cinema.total} titles.`,
          },
          {
            kind: 'link',
            text: 'Open Screening Room -> /watch',
            href: '/watch',
          },
        ],
      };
    }

    return {
      lines: [
        {
          kind: 'accent',
          text: `SCREENING ROOM MATCHES (${matches.length})`,
        },
        ...matches.slice(0, 12).map<TerminalLine>((f) => ({
          kind: 'text',
          text: `  ${f.year}  ${f.title}${f.director ? ` (${f.director})` : ''}${f.featured ? ' [FAV]' : ''}`,
        })),
        ...(matches.length > 12
          ? [
              {
                kind: 'muted' as const,
                text: `  ...and ${matches.length - 12} more in the full archive.`,
              },
            ]
          : []),
        { kind: 'link', text: 'Open Screening Room -> /watch', href: '/watch' },
      ],
    };
  }

  if (cmd === 'economist') {
    return {
      lines: [
        { kind: 'accent', text: 'WEEKLY PRINT // THE ECONOMIST (~3 YEARS)' },
        {
          kind: 'text',
          text: '  Longest-running reading habit outside code, about three years now after reading The Hindu earlier.',
        },
        {
          kind: 'muted',
          text: '  Built Rustle (native Rust + GPUI + libmpv + SQLite) to keep offline EPUB and audio editions synced cleanly.',
        },
        {
          kind: 'link',
          text: 'Inspect Rustle dossier -> /projects/rustle',
          href: '/projects/rustle',
        },
      ],
    };
  }

  if (cmd === 'github' || cmd === 'gh') {
    return {
      lines: [
        {
          kind: 'accent',
          text: `GITHUB OSCILLOGRAPH // @${snapshot.github.username}`,
        },
        {
          kind: 'success',
          text: `  Yearly Contributions: ${snapshot.github.total.toLocaleString()}+  ·  Active Days: ${snapshot.github.activeDays}  ·  Longest Streak: ${snapshot.github.longestStreak}d`,
        },
        {
          kind: 'muted',
          text: `  Last static build sync: ${snapshot.github.fetchedAt} (Option A nightly deploy hook, zero runtime client fetches).`,
        },
        {
          kind: 'link',
          text: `Open github.com/${snapshot.github.username}`,
          href: `https://github.com/${snapshot.github.username}`,
          external: true,
        },
      ],
    };
  }

  if (cmd === 'links' || cmd === 'contact' || cmd === 'social') {
    return {
      lines: [
        { kind: 'accent', text: 'PORTAL // DIRECT & VERIFIED PROFILES' },
        {
          kind: 'link',
          text: `  Email        ${snapshot.email}`,
          href: `mailto:${snapshot.email}`,
        },
        {
          kind: 'link',
          text: '  WhatsApp     Direct chat',
          href: snapshot.whatsappUrl,
          external: true,
        },
        ...snapshot.profiles.map<TerminalLine>((p) => ({
          kind: 'link',
          text: `  ${p.label.padEnd(12)} ${p.handle}`,
          href: p.url,
          external: true,
        })),
        {
          kind: 'link',
          text: 'Open fast event /links portal -> /links',
          href: '/links',
        },
      ],
    };
  }

  if (cmd === 'sfx' || cmd === 'sound' || cmd === 'audio') {
    const mode: 'on' | 'off' | 'toggle' =
      argLower === 'on' ? 'on' : argLower === 'off' ? 'off' : 'toggle';
    return {
      lines: [
        {
          kind: 'success',
          text: `Tactile Web Audio foley -> ${mode.toUpperCase()}.`,
        },
      ],
      sfx: mode,
    };
  }

  if (cmd === 'pulse' || cmd === 'ping') {
    return {
      lines: [
        {
          kind: 'accent',
          text: 'Dispatched magnetic compass shockwave across live field canvas.',
        },
      ],
      pulse: true,
    };
  }

  if (cmd === 'companion' || cmd === 'pet') {
    const target = argLower || 'cat';
    if (!['cat', 'wisp', 'fold', 'off'].includes(target)) {
      return {
        lines: [
          {
            kind: 'error',
            text: 'Usage: companion <cat | wisp | fold | off>',
          },
        ],
      };
    }
    return {
      lines: [
        {
          kind: 'success',
          text:
            target === 'off'
              ? 'Kinetic companion docked.'
              : `Kinetic companion signal routed -> AK-${target.toUpperCase()}.`,
        },
      ],
      companion: target,
    };
  }

  if (cmd === 'neofetch' || cmd === 'fastfetch') {
    return {
      lines: [
        { kind: 'ascii', text: '   ▄▀█ █▄▀    akshay@vernier' },
        { kind: 'ascii', text: '   █▀█ █░█ ●  --------------------------' },
        {
          kind: 'text',
          text: `   IDENTITY   ${snapshot.name} (${snapshot.location})`,
        },
        {
          kind: 'text',
          text: '   ENGINE     Astro 7.5 · Svelte 5 · Tailwind v4 · Static',
        },
        {
          kind: 'text',
          text: '   MATERIAL   Signal Vermilion · Solid Matte Archival Stock',
        },
        {
          kind: 'text',
          text: '   WORKSHOP   Fedora Linux · KDE Plasma Wayland',
        },
        {
          kind: 'text',
          text: `   BUILDS     ${snapshot.projects.length} shipped · Lyra (4x podiums) · Blab (5.9 MiB RSS)`,
        },
        {
          kind: 'text',
          text: `   ARCHIVE    ${snapshot.cinema.total} films & series · ${snapshot.github.total.toLocaleString()}+ GH commits`,
        },
      ],
    };
  }

  if (cmd === 'uname') {
    return {
      lines: [
        {
          kind: 'text',
          text: 'Vernier 2.0.0 Fedora-KDE-Wayland x86_64 Signal-Vermilion',
        },
      ],
    };
  }

  if (cmd === 'pwd') {
    return { lines: [{ kind: 'text', text: '/home/akshay/vernier' }] };
  }

  if (cmd === 'date') {
    return { lines: [{ kind: 'text', text: new Date().toString() }] };
  }

  if (cmd === 'echo') {
    return { lines: [{ kind: 'text', text: argStr }] };
  }

  return {
    lines: [
      {
        kind: 'error',
        text: `Command not found: "${cmd}". Type \`help\` to inspect available commands.`,
      },
    ],
  };
}
