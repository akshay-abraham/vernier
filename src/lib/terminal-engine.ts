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

export type TerminalTone =
  'ivory' | 'vermilion' | 'brass' | 'muted' | 'fedora' | 'pine' | 'dim';

export interface TerminalSegment {
  text: string;
  tone: TerminalTone;
}

export interface TerminalLine {
  kind:
    | 'text'
    | 'accent'
    | 'muted'
    | 'success'
    | 'error'
    | 'ascii'
    | 'link'
    | 'fedora';
  text: string;
  segments?: TerminalSegment[];
  href?: string;
  external?: boolean;
}

export interface TerminalResult {
  lines: TerminalLine[];
  exitCode: 0 | 1;
  cwd?: string;
  clear?: boolean;
  close?: boolean;
  navigate?: string;
  external?: boolean;
  sfx?: 'on' | 'off' | 'toggle';
  pulse?: boolean;
  companion?: string;
}

interface VfsEntry {
  name: string;
  type: 'dir' | 'file';
  size: string;
  perms: string;
  modified: string;
  href?: string;
  external?: boolean;
  note?: string;
}

const ROOT_CWD = '~/vernier';

const BASE_COMMANDS = [
  'help',
  'fastfetch',
  'neofetch',
  'cd',
  'ls',
  'eza',
  'll',
  'la',
  'pwd',
  'cat',
  'open',
  'kinfo',
  'plasmashell',
  'kscreen-doctor',
  'dnf',
  'systemctl',
  'whoami',
  'projects',
  'awards',
  'skills',
  'watch',
  'economist',
  'github',
  'links',
  'sfx',
  'pulse',
  'companion',
  'uname',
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
};

const ROOT_DIRS = [
  'projects',
  'journey',
  'skills',
  'watch',
  'resume',
  'links',
] as const;

function normalizeCwd(rawCwd?: string): string {
  if (!rawCwd || rawCwd === '~' || rawCwd === '/' || rawCwd === ROOT_CWD) {
    return ROOT_CWD;
  }
  const clean = rawCwd.replace(/\/+$/, '');
  return clean.startsWith(ROOT_CWD) ? clean : ROOT_CWD;
}

function getRelativeSegments(cwd: string): string[] {
  const norm = normalizeCwd(cwd);
  if (norm === ROOT_CWD) return [];
  return norm
    .slice(ROOT_CWD.length + 1)
    .split('/')
    .filter(Boolean);
}

function isValidDir(segs: string[], snapshot: TerminalSnapshot): boolean {
  if (segs.length === 0) return true;
  if (segs.length === 1) {
    return (ROOT_DIRS as readonly string[]).includes(segs[0]);
  }
  if (segs.length === 2 && segs[0] === 'projects') {
    return snapshot.projects.some((p) => p.id === segs[1]);
  }
  return false;
}

export function resolveVirtualPath(
  cwd: string,
  target: string,
  snapshot: TerminalSnapshot
):
  { ok: true; cwd: string; segments: string[] } | { ok: false; error: string } {
  const trimmed = target.trim();
  if (
    !trimmed ||
    trimmed === '~' ||
    trimmed === '~/vernier' ||
    trimmed === '/'
  ) {
    return { ok: true, cwd: ROOT_CWD, segments: [] };
  }

  const base =
    trimmed.startsWith('~/vernier/') || trimmed.startsWith('/')
      ? []
      : getRelativeSegments(cwd);

  const stripped = trimmed
    .replace(/^~\/vernier\/?/, '')
    .replace(/^~\/?/, '')
    .replace(/^\//, '');

  const parts = stripped.split('/').filter(Boolean);
  const stack = [...base];

  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      if (stack.length > 0) stack.pop();
      continue;
    }
    stack.push(part.toLowerCase());
  }

  if (!isValidDir(stack, snapshot)) {
    return {
      ok: false,
      error: `cd: no such directory: ${trimmed}`,
    };
  }

  return {
    ok: true,
    cwd: stack.length === 0 ? ROOT_CWD : `${ROOT_CWD}/${stack.join('/')}`,
    segments: stack,
  };
}

function skillCount(snapshot: TerminalSnapshot) {
  return snapshot.skillBanks.reduce(
    (total, bank) => total + bank.skills.length,
    0
  );
}

function getDirectoryEntries(
  segs: string[],
  snapshot: TerminalSnapshot
): VfsEntry[] {
  if (segs.length === 0) {
    return [
      {
        name: 'projects',
        type: 'dir',
        size: `${snapshot.projects.length} items`,
        perms: 'drwxr-xr-x',
        modified: 'Dec 23 15:20',
        href: '/projects',
        note: '10 shipped builds',
      },
      {
        name: 'journey',
        type: 'dir',
        size: '7 items',
        perms: 'drwxr-xr-x',
        modified: 'Dec 22 18:40',
        href: '/journey',
        note: 'timeline & awards',
      },
      {
        name: 'skills',
        type: 'dir',
        size: `${skillCount(snapshot)} items`,
        perms: 'drwxr-xr-x',
        modified: 'Dec 22 14:15',
        href: '/skills',
        note: 'tools by project',
      },
      {
        name: 'watch',
        type: 'dir',
        size: `${snapshot.cinema.total} items`,
        perms: 'drwxr-xr-x',
        modified: 'Dec 23 11:05',
        href: '/watch',
        note: 'screening room archive',
      },
      {
        name: 'resume',
        type: 'dir',
        size: '2 items',
        perms: 'drwxr-xr-x',
        modified: 'Dec 23 12:30',
        href: '/resume',
        note: 'monograph & PDF',
      },
      {
        name: 'links',
        type: 'dir',
        size: `${snapshot.profiles.length} items`,
        perms: 'drwxr-xr-x',
        modified: 'Dec 22 19:00',
        href: '/links',
        note: 'identity portal',
      },
      {
        name: 'README.md',
        type: 'file',
        size: '1.8K',
        perms: '.rw-r--r--',
        modified: 'Dec 23 15:24',
        note: 'brand & identity overview',
      },
      {
        name: 'akshay.omp.json',
        type: 'file',
        size: '2.4K',
        perms: '.rw-r--r--',
        modified: 'Dec 20 09:12',
        note: 'oh-my-posh prompt config',
      },
      {
        name: 'Portfolio.pdf',
        type: 'file',
        size: '259K',
        perms: '.rw-r--r--',
        modified: 'Dec 23 12:30',
        href: '/Portfolio.pdf',
        external: true,
        note: '1-page A4 resume',
      },
    ];
  }

  if (segs.length === 1 && segs[0] === 'projects') {
    return snapshot.projects.map((p) => ({
      name: p.id,
      type: 'dir',
      size: `${p.tags.length} tags`,
      perms: 'drwxr-xr-x',
      modified: 'Dec 23 14:00',
      href: p.href,
      note: p.tagline,
    }));
  }

  if (segs.length === 2 && segs[0] === 'projects') {
    const project = snapshot.projects.find((p) => p.id === segs[1]);
    if (!project) return [];
    const list: VfsEntry[] = [
      {
        name: 'README.md',
        type: 'file',
        size: '2.1K',
        perms: '.rw-r--r--',
        modified: 'Dec 23 14:00',
        href: project.href,
        note: project.tagline,
      },
      {
        name: 'specs.toml',
        type: 'file',
        size: '640B',
        perms: '.rw-r--r--',
        modified: 'Dec 23 14:00',
        note: project.tags.slice(0, 3).join(', '),
      },
    ];
    if (project.website) {
      list.push({
        name: 'live.url',
        type: 'file',
        size: '92B',
        perms: '.rwxr-xr-x',
        modified: 'Dec 23 14:00',
        href: project.website,
        external: true,
        note: project.website,
      });
    }
    if (project.github) {
      list.push({
        name: 'repo.url',
        type: 'file',
        size: '96B',
        perms: '.rwxr-xr-x',
        modified: 'Dec 23 14:00',
        href: project.github,
        external: true,
        note: project.github,
      });
    }
    return list;
  }

  if (segs.length === 1 && segs[0] === 'journey') {
    return [
      {
        name: 'awards.md',
        type: 'file',
        size: '1.9K',
        perms: '.rw-r--r--',
        modified: 'Dec 22 18:40',
        href: '/journey',
        note: `${snapshot.awards.length} records`,
      },
      {
        name: 'timeline.log',
        type: 'file',
        size: '1.2K',
        perms: '.rw-r--r--',
        modified: 'Dec 22 18:40',
        note: '2025 to 2026 milestones',
      },
    ];
  }

  if (segs.length === 1 && segs[0] === 'skills') {
    return [
      {
        name: 'patchbay.toml',
        type: 'file',
        size: '3.4K',
        perms: '.rw-r--r--',
        modified: 'Dec 22 14:15',
        href: '/skills',
        note: `${snapshot.skillBanks.length} banks · ${skillCount(snapshot)} tools`,
      },
    ];
  }

  if (segs.length === 1 && segs[0] === 'watch') {
    return [
      {
        name: 'standouts.log',
        type: 'file',
        size: '2.8K',
        perms: '.rw-r--r--',
        modified: 'Dec 23 11:05',
        href: '/watch',
        note: `${snapshot.cinema.featuredCount} favorite standouts`,
      },
      {
        name: 'archive.json',
        type: 'file',
        size: '142K',
        perms: '.rw-r--r--',
        modified: 'Dec 23 11:05',
        note: `${snapshot.cinema.total} watched titles`,
      },
    ];
  }

  if (segs.length === 1 && segs[0] === 'resume') {
    return [
      {
        name: 'Portfolio.pdf',
        type: 'file',
        size: '259K',
        perms: '.rw-r--r--',
        modified: 'Dec 23 12:30',
        href: '/Portfolio.pdf',
        external: true,
        note: 'A4 Swiss monograph PDF',
      },
      {
        name: 'summary.txt',
        type: 'file',
        size: '980B',
        perms: '.rw-r--r--',
        modified: 'Dec 23 12:30',
        href: '/resume',
        note: 'interactive web resume',
      },
    ];
  }

  if (segs.length === 1 && segs[0] === 'links') {
    return [
      {
        name: 'profiles.toml',
        type: 'file',
        size: '1.1K',
        perms: '.rw-r--r--',
        modified: 'Dec 22 19:00',
        href: '/links',
        note: `${snapshot.profiles.length} profiles`,
      },
    ];
  }

  return [];
}

function formatEzaLines(
  entries: VfsEntry[],
  longMode: boolean,
  pathLabel: string
): TerminalLine[] {
  if (entries.length === 0) {
    return [{ kind: 'muted', text: `${pathLabel}: empty directory` }];
  }

  if (!longMode) {
    const out: TerminalLine[] = [];
    for (let i = 0; i < entries.length; i += 3) {
      const slice = entries.slice(i, i + 3);
      const segments: TerminalSegment[] = [];
      let raw = '';
      for (const entry of slice) {
        const icon = entry.type === 'dir' ? '▸ ' : '· ';
        const label = entry.type === 'dir' ? `${entry.name}/` : entry.name;
        const padded = label.padEnd(18);
        const tone: TerminalTone =
          entry.type === 'dir'
            ? 'brass'
            : entry.name.endsWith('.pdf') || entry.name.endsWith('.url')
              ? 'vermilion'
              : 'ivory';
        segments.push({
          text: icon,
          tone: entry.type === 'dir' ? 'vermilion' : 'dim',
        });
        segments.push({ text: padded, tone });
        raw += `${icon}${padded}`;
      }
      out.push({ kind: 'text', text: raw.trimEnd(), segments });
    }
    return out;
  }

  const lines: TerminalLine[] = [
    {
      kind: 'muted',
      text: `Permissions  Size      Date Modified  Name`,
      segments: [
        {
          text: 'Permissions  Size      Date Modified  Name',
          tone: 'dim',
        },
      ],
    },
  ];

  for (const entry of entries) {
    const isDir = entry.type === 'dir';
    const icon = isDir ? '▸ ' : '· ';
    const displayName = isDir ? `${entry.name}/` : entry.name;
    const sizePad = entry.size.padEnd(9);
    const namePad = displayName.padEnd(18);
    const noteText = entry.note ? `  # ${entry.note}` : '';
    const segments: TerminalSegment[] = [
      { text: `${entry.perms}  `, tone: 'dim' },
      { text: `${sizePad} `, tone: 'muted' },
      { text: `${entry.modified}   `, tone: 'dim' },
      { text: icon, tone: isDir ? 'vermilion' : 'fedora' },
      {
        text: namePad,
        tone: isDir
          ? 'brass'
          : entry.name.endsWith('.pdf') || entry.name.endsWith('.url')
            ? 'vermilion'
            : 'ivory',
      },
      ...(noteText ? [{ text: noteText, tone: 'dim' as const }] : []),
    ];

    lines.push({
      kind: entry.href ? 'link' : 'text',
      text: `${entry.perms}  ${sizePad} ${entry.modified}   ${icon}${namePad}${noteText}`.trimEnd(),
      segments,
      href: entry.href,
      external: entry.external,
    });
  }

  return lines;
}

function buildAkMonogramFetch(
  snapshot: TerminalSnapshot,
  compact: boolean
): TerminalLine[] {
  const ART_WIDTH = 28;
  const blankRow: { glyph: string; dot?: string } = {
    glyph: ' '.repeat(ART_WIDTH),
  };
  const mark: Array<{ glyph: string; dot?: string }> = [
    { glyph: '             ██             ' },
    { glyph: '             ██             ' },
    { glyph: '  ▄████▄     ██   ▄██       ' },
    { glyph: ' ▀▀   ▀██    ██ ▄██▀        ' },
    { glyph: '  ▄██████    █████▄         ' },
    { glyph: ' ██▀  ▀██    ██  ▀██▄   ', dot: '▄▄  ' },
    { glyph: ' ▀███████    ██    ▀██  ', dot: '██  ' },
  ];

  const meta: Array<{ key?: string; val: string; valTone?: TerminalTone }> =
    compact
      ? [
          { val: 'akshay@fedora', valTone: 'vermilion' },
          { val: '──────────────────────────────────', valTone: 'dim' },
          { key: 'OS', val: 'Fedora Linux 45 (KDE Plasma)' },
          { key: 'Kernel', val: '7.3.10-300.fc45.x86_64' },
          { key: 'DE', val: 'KDE Plasma 6.8.4 · Wayland' },
          { key: 'Shell', val: 'zsh + oh-my-posh' },
          { key: 'Term', val: 'foot 1.28.0 · JetBrains Mono' },
          { key: 'Focus', val: snapshot.role, valTone: 'brass' },
        ]
      : [
          { val: 'akshay@fedora · vernier', valTone: 'vermilion' },
          {
            val: '────────────────────────────────────────────',
            valTone: 'dim',
          },
          { key: 'OS', val: 'Fedora Linux 45 (KDE Plasma Desktop) x86_64' },
          { key: 'Kernel', val: '7.3.10-300.fc45.x86_64' },
          { key: 'DE', val: 'KDE Plasma 6.8.4 (kwin_wayland)' },
          { key: 'Shell', val: 'zsh + oh-my-posh (akshay.omp.json)' },
          { key: 'Term', val: 'foot 1.28.0 · JetBrains Mono' },
          { key: 'Host', val: 'Vostro 3446 · Intel Core i3-4005U' },
          {
            key: 'Builds',
            val: `${snapshot.projects.length} shipped · Lyra · Mitra · Blab · Rustle`,
            valTone: 'brass',
          },
          {
            key: 'Stats',
            val: `${snapshot.github.total.toLocaleString()}+ GH contribs · ${snapshot.cinema.total} cinema titles`,
          },
        ];

  const rows = compact
    ? [...mark, blankRow]
    : [blankRow, ...mark, blankRow, blankRow];

  const lines: TerminalLine[] = rows.map((row, idx) => {
    const dot = row.dot ?? '';
    const glyph = row.glyph.padEnd(ART_WIDTH - dot.length, ' ');
    const info = meta[idx];
    const segments: TerminalSegment[] = [
      { text: glyph, tone: 'ivory' },
      ...(dot ? [{ text: dot, tone: 'vermilion' as const }] : []),
      { text: '  ', tone: 'dim' },
    ];
    let raw = `${glyph}${dot}  `;
    if (info) {
      if (info.key) {
        const k = `${info.key.padEnd(8)} `;
        segments.push({ text: k, tone: 'brass' });
        segments.push({ text: info.val, tone: info.valTone ?? 'ivory' });
        raw += `${k}${info.val}`;
      } else {
        segments.push({ text: info.val, tone: info.valTone ?? 'ivory' });
        raw += info.val;
      }
    }
    return {
      kind: 'ascii',
      text: raw,
      segments,
    };
  });

  // 6-chip Vernier brand palette swatch row aligned to exact spec column
  const swatchPad = ' '.repeat(ART_WIDTH + 2);
  lines.push({
    kind: 'ascii',
    text: `${swatchPad}███ ███ ███ ███ ███ ███`,
    segments: [
      { text: swatchPad, tone: 'dim' },
      { text: '███ ', tone: 'vermilion' },
      { text: '███ ', tone: 'brass' },
      { text: '███ ', tone: 'pine' },
      { text: '███ ', tone: 'fedora' },
      { text: '███ ', tone: 'ivory' },
      { text: '███', tone: 'muted' },
    ],
  });

  return lines;
}

export function getTerminalCompletions(
  rawInput: string,
  snapshot: TerminalSnapshot,
  cwd: string = ROOT_CWD
): string[] {
  const trimmed = rawInput.trimStart();
  if (!trimmed) return [...BASE_COMMANDS];

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1 && !rawInput.endsWith(' ')) {
    const prefix = parts[0].toLowerCase();
    const projectSlugs = snapshot.projects.map((p) => p.id);
    return Array.from(new Set([...BASE_COMMANDS, ...projectSlugs])).filter(
      (cmd) => cmd.startsWith(prefix)
    );
  }

  const head = parts[0].toLowerCase();
  const argPrefix = rawInput.endsWith(' ')
    ? ''
    : (parts[parts.length - 1] ?? '').toLowerCase();
  const segs = getRelativeSegments(cwd);
  const currentEntries = getDirectoryEntries(segs, snapshot);

  if (head === 'cd') {
    const dirs = currentEntries
      .filter((e) => e.type === 'dir')
      .map((e) => e.name);
    const extras = segs.length > 0 ? ['..', '~'] : [];
    const nestedProjects =
      segs.length === 0 ? snapshot.projects.map((p) => `projects/${p.id}`) : [];
    return Array.from(new Set([...dirs, ...extras, ...nestedProjects]))
      .filter((c) => c.startsWith(argPrefix))
      .map((c) => `cd ${c}`);
  }

  if (head === 'ls' || head === 'eza') {
    const opts = [
      '-la',
      '-l',
      ...currentEntries.filter((e) => e.type === 'dir').map((e) => e.name),
    ];
    return Array.from(new Set(opts))
      .filter((c) => c.startsWith(argPrefix))
      .map((c) => `${head} ${c}`);
  }

  if (head === 'open' || head === 'cat') {
    const localFiles = currentEntries
      .filter((e) => e.type === 'file')
      .map((e) => e.name);
    const candidates = [
      ...localFiles,
      ...(head === 'open' ? ['.'] : []),
      ...Object.keys(ROUTE_MAP).filter((k) => k !== '/'),
      ...snapshot.projects.map((p) => p.id),
      ...(head === 'cat' ? ['/etc/os-release'] : []),
    ];
    return Array.from(new Set(candidates))
      .filter((c) => c.toLowerCase().startsWith(argPrefix))
      .map((c) => `${head} ${c}`);
  }

  if (head === 'sfx') {
    return ['on', 'off', 'toggle']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `sfx ${opt}`);
  }

  if (head === 'companion') {
    return ['cat', 'wisp', 'off']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `companion ${opt}`);
  }

  if (head === 'dnf') {
    return ['repolist', 'list --installed', 'info blab']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `dnf ${opt}`);
  }

  if (head === 'systemctl') {
    const rest = trimmed.slice(head.length).trimStart().toLowerCase();
    return ['--user status blab', '--user list-units']
      .filter((opt) => opt.startsWith(rest))
      .map((opt) => `systemctl ${opt}`);
  }

  if (head === 'plasmashell') {
    return ['--version']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `plasmashell ${opt}`);
  }

  if (head === 'kscreen-doctor') {
    return ['-o']
      .filter((opt) => opt.startsWith(argPrefix))
      .map((opt) => `kscreen-doctor ${opt}`);
  }

  return [];
}

/**
 * Returns a single zsh-autosuggestions style inline completion candidate
 * for the current raw input, aware of recent history and current cwd.
 */
export function getInlineGhostSuggestion(
  rawInput: string,
  history: readonly string[],
  snapshot: TerminalSnapshot,
  cwd: string = ROOT_CWD
): string {
  if (!rawInput || rawInput.startsWith(' ')) return '';
  const lower = rawInput.toLowerCase();

  for (const prev of history) {
    if (prev.toLowerCase().startsWith(lower) && prev.length > rawInput.length) {
      return prev;
    }
  }

  const segs = getRelativeSegments(cwd);
  const contextualPhrases =
    segs.length === 1 && segs[0] === 'projects'
      ? ['cd lyra', 'cd blab', 'cd rustle', 'cd mitra', 'eza -la', 'cd ..']
      : segs.length === 2 && segs[0] === 'projects'
        ? ['cat README.md', 'cat specs.toml', 'open .', 'cd ..']
        : ['cd projects', 'eza -la', 'ls -la', 'cat README.md'];

  const compoundSuggestions = [
    ...contextualPhrases,
    'fastfetch',
    'neofetch',
    'kinfo',
    'plasmashell --version',
    'kscreen-doctor -o',
    'dnf repolist',
    'systemctl --user status blab',
    'cat /etc/os-release',
    'projects',
    'awards',
    'skills',
    'watch',
    'github',
    'links',
    'whoami',
    'companion wisp',
    'companion cat',
    'sfx toggle',
    'pulse',
    'help',
    'clear',
    'exit',
  ];

  for (const phrase of compoundSuggestions) {
    if (
      phrase.toLowerCase().startsWith(lower) &&
      phrase.length > rawInput.length
    ) {
      return phrase;
    }
  }

  const completions = getTerminalCompletions(rawInput, snapshot, cwd);
  const first = completions.find(
    (c) => c.toLowerCase().startsWith(lower) && c.length > rawInput.length
  );
  return first ?? '';
}

function formatProjectDossier(project: TerminalProjectItem): TerminalLine[] {
  const out: TerminalLine[] = [
    {
      kind: 'accent',
      text: `${project.name} · ${project.category} [${project.status}]`,
    },
    { kind: 'text', text: project.tagline },
    { kind: 'muted', text: project.description },
  ];

  if (project.metrics.length > 0) {
    out.push({
      kind: 'success',
      text:
        'specs: ' +
        project.metrics.map((m) => `${m.label} ${m.value}`).join(' · '),
    });
  }

  out.push({
    kind: 'muted',
    text: `stack: ${project.tags.join(', ')}`,
  });

  out.push({
    kind: 'link',
    text: `-> open ${project.href}`,
    href: project.href,
  });

  if (project.website) {
    out.push({
      kind: 'link',
      text: `-> ${project.website}`,
      href: project.website,
      external: true,
    });
  }

  if (project.github) {
    out.push({
      kind: 'link',
      text: `-> ${project.github}`,
      href: project.github,
      external: true,
    });
  }

  return out;
}

export function executeTerminalCommand(
  rawInput: string,
  snapshot: TerminalSnapshot,
  cwd: string = ROOT_CWD
): TerminalResult {
  const currentCwd = normalizeCwd(cwd);
  const currentSegs = getRelativeSegments(currentCwd);
  const input = rawInput.trim();
  if (!input) return { lines: [], exitCode: 0, cwd: currentCwd };

  const tokens = input.split(/\s+/);
  const cmd = tokens[0].toLowerCase();
  const argTokens = tokens.slice(1);
  const argStr = argTokens.join(' ').trim();
  const argLower = argStr.toLowerCase();

  if (cmd === 'clear' || cmd === 'cls') {
    return { lines: [], exitCode: 0, clear: true, cwd: currentCwd };
  }

  if (cmd === 'exit' || cmd === 'quit' || cmd === 'close') {
    return {
      lines: [{ kind: 'muted', text: 'logout' }],
      exitCode: 0,
      close: true,
      cwd: currentCwd,
    };
  }

  if (cmd === 'help' || cmd === '?') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        { kind: 'accent', text: 'NAVIGATION & FILESYSTEM (EZA + CD)' },
        {
          kind: 'text',
          text: '  cd <dir>               Explore ~/vernier, projects/, projects/lyra, .., ~',
        },
        {
          kind: 'text',
          text: '  ls | eza | ll | la     List current directory with eza-style columns',
        },
        {
          kind: 'text',
          text: '  cat <file | slug>      Read README.md, specs.toml, akshay.omp.json, or any build',
        },
        {
          kind: 'text',
          text: '  open <target | .>      Jump directly to a page or current folder route',
        },
        {
          kind: 'text',
          text: '  pwd | whoami           Current working path & profile overview',
        },
        { kind: 'accent', text: 'PORTFOLIO & SYSTEM' },
        {
          kind: 'text',
          text: '  fastfetch | neofetch   Custom ak. monogram fetch summary',
        },
        {
          kind: 'text',
          text: '  projects | awards | skills | watch | github | links',
        },
        {
          kind: 'text',
          text: '  kinfo · plasmashell · kscreen-doctor -o · dnf repolist · systemctl --user status blab',
        },
        {
          kind: 'text',
          text: '  sfx [on|off] · pulse · companion [cat|wisp|off] · clear · exit',
        },
      ],
    };
  }

  if (cmd === 'fastfetch') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: buildAkMonogramFetch(snapshot, false),
    };
  }

  if (cmd === 'neofetch') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: buildAkMonogramFetch(snapshot, true),
    };
  }

  if (cmd === 'cd') {
    const resolved = resolveVirtualPath(currentCwd, argStr, snapshot);
    if (!resolved.ok) {
      return {
        exitCode: 1,
        cwd: currentCwd,
        lines: [{ kind: 'error', text: resolved.error }],
      };
    }
    return {
      exitCode: 0,
      cwd: resolved.cwd,
      lines: [],
    };
  }

  if (cmd === 'pwd') {
    const fullPath =
      currentSegs.length === 0
        ? '/home/akshay/vernier'
        : `/home/akshay/vernier/${currentSegs.join('/')}`;
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [{ kind: 'text', text: fullPath }],
    };
  }

  if (cmd === 'ls' || cmd === 'eza' || cmd === 'll' || cmd === 'la') {
    const flags = argTokens.filter((t) => t.startsWith('-'));
    const pathArg = argTokens.find((t) => !t.startsWith('-')) ?? '';
    const longMode =
      cmd === 'll' ||
      cmd === 'la' ||
      flags.some((f) => f.includes('l') || f === '--long');

    const target = pathArg
      ? resolveVirtualPath(currentCwd, pathArg, snapshot)
      : { ok: true as const, cwd: currentCwd, segments: currentSegs };

    if (!target.ok) {
      return {
        exitCode: 1,
        cwd: currentCwd,
        lines: [{ kind: 'error', text: `${cmd}: cannot access '${pathArg}'` }],
      };
    }

    const entries = getDirectoryEntries(target.segments, snapshot);
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: formatEzaLines(entries, longMode, target.cwd),
    };
  }

  if (cmd === 'projects' || cmd === 'builds') {
    const lines: TerminalLine[] = [
      {
        kind: 'accent',
        text: `total ${snapshot.projects.length} shipped builds`,
      },
    ];
    for (const [idx, project] of snapshot.projects.entries()) {
      lines.push({
        kind: 'link',
        text: `  ${String(idx + 1).padStart(2, '0')}  ${project.id.padEnd(14)} ${project.name.padEnd(14)} [${project.discipline}]  ${project.tagline}`,
        href: project.href,
      });
    }
    return { lines, exitCode: 0, cwd: currentCwd };
  }

  if (cmd === 'kinfo') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        { kind: 'text', text: 'Operating System: Fedora Linux 45' },
        { kind: 'text', text: 'KDE Plasma Version: 6.8.4' },
        { kind: 'text', text: 'KDE Frameworks Version: 6.22.0' },
        { kind: 'text', text: 'Qt Version: 6.10.2' },
        {
          kind: 'text',
          text: 'Kernel Version: 7.3.10-300.fc45.x86_64 (64-bit)',
        },
        { kind: 'success', text: 'Graphics Platform: Wayland' },
      ],
    };
  }

  if (cmd === 'plasmashell') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [{ kind: 'text', text: 'plasmashell 6.8.4' }],
    };
  }

  if (cmd === 'kscreen-doctor') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        { kind: 'accent', text: 'Output: 1 eDP-1 (BOE05F3 14")' },
        { kind: 'success', text: '  enabled  connected  priority 1' },
        { kind: 'text', text: '  Geometry: 0,0 1366x768 @ 60 Hz  Scale: 1' },
        { kind: 'muted', text: '  Compositor: kwin_wayland (direct scanout)' },
      ],
    };
  }

  if (cmd === 'dnf') {
    if (argLower.startsWith('list')) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          {
            kind: 'accent',
            text: 'Installed Packages (curated workshop tools · Fedora 45)',
          },
          {
            kind: 'text',
            text: '  blab.x86_64          0.3.0-1.fc45    @copr:akshayabraham:blab',
          },
          {
            kind: 'text',
            text: '  brave-browser.x86_64 latest          @brave-browser',
          },
          {
            kind: 'text',
            text: '  eza.x86_64           0.21.3-1.fc45   @fedora',
          },
          {
            kind: 'text',
            text: '  fastfetch.x86_64     2.48.0-1.fc45   @fedora',
          },
          {
            kind: 'text',
            text: '  foot.x86_64          1.28.0-1.fc45   @fedora',
          },
          {
            kind: 'text',
            text: '  gh.x86_64            2.76.0-1.fc45   @gh-cli',
          },
          {
            kind: 'text',
            text: '  mpv-libs.x86_64      0.40.0-1.fc45   @rpmfusion-free',
          },
          {
            kind: 'text',
            text: '  yazi.x86_64          25.5.31-1.fc45  @copr:lihaohong:yazi',
          },
          {
            kind: 'text',
            text: '  zsh.x86_64           5.9-18.fc45     @fedora',
          },
        ],
      };
    }
    if (argLower.includes('blab')) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          { kind: 'accent', text: 'Name         : blab' },
          { kind: 'text', text: 'Version      : 0.3.0' },
          {
            kind: 'text',
            text: 'Repository   : copr:copr.fedorainfracloud.org:akshayabraham:blab',
          },
          {
            kind: 'text',
            text: 'Summary      : Native Rust Wayland dictation engine (4.0 MiB idle PSS)',
          },
          {
            kind: 'link',
            text: '-> https://copr.fedorainfracloud.org/coprs/akshayabraham/',
            href: 'https://copr.fedorainfracloud.org/coprs/akshayabraham/',
            external: true,
          },
        ],
      };
    }
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        {
          kind: 'accent',
          text: 'repo id                                          repo name',
        },
        {
          kind: 'text',
          text: 'fedora                                           Fedora 45 - x86_64',
        },
        {
          kind: 'text',
          text: 'updates                                          Fedora 45 - x86_64 - Updates',
        },
        {
          kind: 'text',
          text: 'brave-browser                                    Brave Browser',
        },
        {
          kind: 'text',
          text: 'gh-cli                                           packages for the GitHub CLI',
        },
        {
          kind: 'success',
          text: 'copr:copr.fedorainfracloud.org:akshayabraham:blab Copr repo for blab owned by akshayabraham',
        },
        {
          kind: 'text',
          text: 'copr:copr.fedorainfracloud.org:lihaohong:yazi    Copr repo for yazi owned by lihaohong',
        },
        {
          kind: 'text',
          text: 'rpmfusion-free                                   RPM Fusion for Fedora 45 - Free',
        },
      ],
    };
  }

  if (cmd === 'systemctl') {
    if (argLower.includes('blab') || argLower.includes('status')) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          {
            kind: 'success',
            text: '● blab.service - Native Rust Wayland Dictation Listener',
          },
          {
            kind: 'text',
            text: '     Loaded: loaded (/home/akshay/.config/systemd/user/blab.service; enabled)',
          },
          {
            kind: 'success',
            text: '     Active: active (running)',
          },
          {
            kind: 'text',
            text: '     Memory: 4.0M PSS (peak: 11.9M PSS)',
          },
          {
            kind: 'muted',
            text: '   Shortcut: Hold Meta + Space to transcribe via Groq Whisper',
          },
        ],
      };
    }
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        {
          kind: 'muted',
          text: 'Try: systemctl --user status blab',
        },
      ],
    };
  }

  if (cmd === 'whoami') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        {
          kind: 'accent',
          text: `${snapshot.name} (${snapshot.alternateName})`,
        },
        { kind: 'text', text: `${snapshot.role} · ${snapshot.location}` },
        { kind: 'muted', text: snapshot.summary },
        {
          kind: 'link',
          text: '-> open /journey',
          href: '/journey',
        },
      ],
    };
  }

  const directProject = snapshot.projects.find(
    (p) => p.id === cmd || p.name.toLowerCase() === cmd
  );
  if (directProject) {
    return {
      lines: formatProjectDossier(directProject),
      exitCode: 0,
      cwd: currentCwd,
    };
  }

  if (cmd === 'cat' || cmd === 'inspect') {
    if (argLower === '/etc/os-release') {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          { kind: 'text', text: 'NAME="Fedora Linux"' },
          { kind: 'text', text: 'VERSION="45 (KDE Plasma Desktop Edition)"' },
          { kind: 'text', text: 'ID=fedora' },
          { kind: 'text', text: 'VERSION_ID=45' },
          { kind: 'text', text: 'VARIANT="KDE Plasma Desktop Edition"' },
          { kind: 'text', text: 'HOME_URL="https://fedoraproject.org/"' },
        ],
      };
    }

    if (argLower === 'akshay.omp.json') {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          { kind: 'accent', text: '// akshay.omp.json (Vernier Edition)' },
          {
            kind: 'text',
            text: 'segments: [os(fedora), path, git, node, executiontime, status]',
          },
          {
            kind: 'muted',
            text: 'palette: carbon #141210 · vermilion #E63B1E · brass #E6B143 · fedora #3C6EB4',
          },
        ],
      };
    }

    if (argLower === 'readme.md' || argLower === 'specs.toml') {
      if (currentSegs.length === 2 && currentSegs[0] === 'projects') {
        const proj = snapshot.projects.find((p) => p.id === currentSegs[1]);
        if (proj) {
          return {
            lines: formatProjectDossier(proj),
            exitCode: 0,
            cwd: currentCwd,
          };
        }
      }
      if (currentSegs.length === 0) {
        return {
          exitCode: 0,
          cwd: currentCwd,
          lines: [
            { kind: 'accent', text: `# ${snapshot.name} // Vernier` },
            { kind: 'text', text: snapshot.summary },
            {
              kind: 'muted',
              text: 'Explore with `cd projects`, `eza -la`, `fastfetch`, or `open watch`.',
            },
          ],
        };
      }
    }

    if (
      (argLower === 'awards.md' || argLower === 'timeline.log') &&
      currentSegs[0] === 'journey'
    ) {
      return executeTerminalCommand('awards', snapshot, currentCwd);
    }

    if (argLower === 'patchbay.toml' && currentSegs[0] === 'skills') {
      return executeTerminalCommand('skills', snapshot, currentCwd);
    }

    if (argLower === 'profiles.toml' && currentSegs[0] === 'links') {
      return executeTerminalCommand('links', snapshot, currentCwd);
    }

    if (argLower === 'standouts.log' && currentSegs[0] === 'watch') {
      return executeTerminalCommand('watch standout', snapshot, currentCwd);
    }

    if (argLower === 'archive.json' && currentSegs[0] === 'watch') {
      return executeTerminalCommand('watch', snapshot, currentCwd);
    }

    if (argLower === 'summary.txt' && currentSegs[0] === 'resume') {
      return executeTerminalCommand('whoami', snapshot, currentCwd);
    }

    if (
      (argLower === 'live.url' || argLower === 'repo.url') &&
      currentSegs.length === 2 &&
      currentSegs[0] === 'projects'
    ) {
      const proj = snapshot.projects.find((p) => p.id === currentSegs[1]);
      const url = argLower === 'live.url' ? proj?.website : proj?.github;
      if (url) {
        return {
          exitCode: 0,
          cwd: currentCwd,
          lines: [{ kind: 'link', text: url, href: url, external: true }],
        };
      }
    }

    if (!argLower) {
      return {
        exitCode: 1,
        cwd: currentCwd,
        lines: [
          {
            kind: 'error',
            text: 'usage: cat <README.md | project-slug | /etc/os-release>',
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
        exitCode: 1,
        cwd: currentCwd,
        lines: [
          {
            kind: 'error',
            text: `cat: ${argStr}: No such file or project dossier`,
          },
        ],
      };
    }
    return { lines: formatProjectDossier(found), exitCode: 0, cwd: currentCwd };
  }

  if (cmd === 'open' || cmd === 'goto') {
    if (!argLower) {
      return {
        exitCode: 1,
        cwd: currentCwd,
        lines: [
          {
            kind: 'error',
            text: 'usage: open <. | home | projects | journey | skills | watch | resume | links | project-slug>',
          },
        ],
      };
    }

    if (argLower === '.') {
      const targetHref =
        currentSegs.length === 0 ? '/' : `/${currentSegs.join('/')}`;
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [{ kind: 'success', text: `opening ${targetHref}` }],
        navigate: targetHref,
        close: true,
      };
    }

    const localEntry = getDirectoryEntries(currentSegs, snapshot).find(
      (entry) => entry.name.toLowerCase() === argLower
    );
    if (localEntry?.href) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [{ kind: 'success', text: `opening ${localEntry.href}` }],
        navigate: localEntry.href,
        external: localEntry.external,
        close: !localEntry.external,
      };
    }
    if (localEntry && localEntry.type === 'file') {
      return executeTerminalCommand(
        `cat ${localEntry.name}`,
        snapshot,
        currentCwd
      );
    }

    const route = ROUTE_MAP[argLower];
    if (route) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [{ kind: 'success', text: `opening ${route}` }],
        navigate: route,
        close: true,
      };
    }
    const proj = snapshot.projects.find(
      (p) => p.id === argLower || p.name.toLowerCase() === argLower
    );
    if (proj) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [{ kind: 'success', text: `opening ${proj.href}` }],
        navigate: proj.href,
        close: true,
      };
    }
    return {
      exitCode: 1,
      cwd: currentCwd,
      lines: [
        {
          kind: 'error',
          text: `open: unknown destination "${argStr}"`,
        },
      ],
    };
  }

  if (cmd === 'awards' || cmd === 'wins') {
    const lines: TerminalLine[] = [
      {
        kind: 'accent',
        text: 'AWARDS & RECOGNITION (4X LYRA · 1X MITRA & MNEMO · YC INDIA)',
      },
    ];
    for (const award of snapshot.awards) {
      lines.push({
        kind: 'text',
        text: `  [${award.project}] ${award.title} (${award.date})`,
      });
    }
    lines.push({ kind: 'link', text: '-> open /journey', href: '/journey' });
    return { lines, exitCode: 0, cwd: currentCwd };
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
          exitCode: 1,
          cwd: currentCwd,
          lines: [
            {
              kind: 'error',
              text: `skills: no tool matching "${argStr}"`,
            },
          ],
        };
      }
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          ...matches.map<TerminalLine>((m) => ({
            kind: 'text',
            text: `  ${m.name.padEnd(18)} [${m.bank}] -> ${m.projects.join(', ')}`,
          })),
          { kind: 'link', text: '-> open /skills', href: '/skills' },
        ],
      };
    }
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        ...snapshot.skillBanks.map<TerminalLine>((bank) => ({
          kind: 'text',
          text: `  ${bank.title}: ${bank.skills.map((s) => s.name).join(', ')}`,
        })),
        { kind: 'link', text: '-> open /skills', href: '/skills' },
      ],
    };
  }

  if (cmd === 'watch' || cmd === 'cinema' || cmd === 'films') {
    if (!argLower) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          {
            kind: 'accent',
            text: `SCREENING ROOM · ${snapshot.cinema.total} TITLES (${snapshot.cinema.earliestYear} TO ${snapshot.cinema.latestYear})`,
          },
          {
            kind: 'muted',
            text: '  Try `watch standout`, `watch dune`, `watch nolan`, or `open watch`.',
          },
          { kind: 'link', text: '-> open /watch', href: '/watch' },
        ],
      };
    }

    const matches =
      argLower === 'featured' ||
      argLower === 'standout' ||
      argLower === 'favorites'
        ? snapshot.cinema.items.filter((f) => f.featured)
        : snapshot.cinema.items.filter(
            (f) =>
              f.title.toLowerCase().includes(argLower) ||
              (f.director ?? '').toLowerCase().includes(argLower) ||
              String(f.year) === argLower
          );

    if (matches.length === 0) {
      return {
        exitCode: 0,
        cwd: currentCwd,
        lines: [
          {
            kind: 'muted',
            text: `No quick match for "${argStr}". Open /watch to search all ${snapshot.cinema.total} titles.`,
          },
          { kind: 'link', text: '-> open /watch', href: '/watch' },
        ],
      };
    }

    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        ...matches.slice(0, 10).map<TerminalLine>((f) => ({
          kind: 'text',
          text: `  ${f.year}  ${f.title}${f.director ? ` (${f.director})` : ''}`,
        })),
        { kind: 'link', text: '-> open /watch', href: '/watch' },
      ],
    };
  }

  if (cmd === 'economist') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        { kind: 'accent', text: 'THE ECONOMIST (~3 YEARS, PREV. THE HINDU)' },
        {
          kind: 'text',
          text: '  Weekly print and audio reading habit. Built Rustle (Rust + GPUI + libmpv) to read editions offline.',
        },
        {
          kind: 'link',
          text: '-> open /projects/rustle',
          href: '/projects/rustle',
        },
      ],
    };
  }

  if (cmd === 'github' || cmd === 'gh') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        { kind: 'accent', text: `github.com/${snapshot.github.username}` },
        {
          kind: 'success',
          text: `  ${snapshot.github.total.toLocaleString()}+ yearly contributions · ${snapshot.github.activeDays} active days · ${snapshot.github.longestStreak}d streak`,
        },
        {
          kind: 'link',
          text: `-> https://github.com/${snapshot.github.username}`,
          href: `https://github.com/${snapshot.github.username}`,
          external: true,
        },
      ],
    };
  }

  if (cmd === 'links' || cmd === 'contact' || cmd === 'social') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        {
          kind: 'link',
          text: `  email       ${snapshot.email}`,
          href: `mailto:${snapshot.email}`,
        },
        {
          kind: 'link',
          text: '  whatsapp    direct chat',
          href: snapshot.whatsappUrl,
          external: true,
        },
        ...snapshot.profiles.map<TerminalLine>((p) => ({
          kind: 'link',
          text: `  ${p.label.toLowerCase().padEnd(11)} ${p.handle}`,
          href: p.url,
          external: true,
        })),
        { kind: 'link', text: '-> open /links', href: '/links' },
      ],
    };
  }

  if (cmd === 'sfx' || cmd === 'sound' || cmd === 'audio') {
    const mode: 'on' | 'off' | 'toggle' =
      argLower === 'on' ? 'on' : argLower === 'off' ? 'off' : 'toggle';
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [{ kind: 'success', text: `foley audio -> ${mode}` }],
      sfx: mode,
    };
  }

  if (cmd === 'pulse' || cmd === 'ping') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [{ kind: 'success', text: 'emitted orbital field ripple' }],
      pulse: true,
    };
  }

  if (cmd === 'companion' || cmd === 'pet') {
    const target = argLower || 'cat';
    if (!['cat', 'wisp', 'off'].includes(target)) {
      return {
        exitCode: 1,
        cwd: currentCwd,
        lines: [{ kind: 'error', text: 'usage: companion <cat | wisp | off>' }],
      };
    }
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        {
          kind: 'success',
          text:
            target === 'off'
              ? 'companion dismissed'
              : `companion active -> ${target}`,
        },
      ],
      companion: target,
    };
  }

  if (cmd === 'uname') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [
        {
          kind: 'text',
          text: 'Linux fedora 7.3.10-300.fc45.x86_64 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux',
        },
      ],
    };
  }

  if (cmd === 'date') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [{ kind: 'text', text: new Date().toString() }],
    };
  }

  if (cmd === 'echo') {
    return {
      exitCode: 0,
      cwd: currentCwd,
      lines: [{ kind: 'text', text: argStr }],
    };
  }

  return {
    exitCode: 1,
    cwd: currentCwd,
    lines: [
      {
        kind: 'error',
        text: `zsh: command not found: ${cmd}  (type \`help\` for commands)`,
      },
    ],
  };
}
