export interface SkillEntry {
  name: string;
  iconSlug?: string;
  projects: string[];
}

export interface SkillBank {
  id: string;
  title: string;
  subtitle: string;
  skills: SkillEntry[];
}

export const SKILL_BANKS: SkillBank[] = [
  {
    id: 'languages',
    title: 'Languages',
    subtitle: 'From web interfaces to native Rust apps and ESP32 firmware.',
    skills: [
      { name: 'Rust', iconSlug: 'rust', projects: ['blab', 'rustle'] },
      {
        name: 'TypeScript',
        iconSlug: 'typescript',
        projects: ['lyra', 'mitra', 'mnemo', 'nephra', 'quantalink'],
      },
      { name: 'Kotlin', iconSlug: 'kotlin', projects: ['m57', 'mitra'] },
      {
        name: 'Python',
        iconSlug: 'python',
        projects: ['lyra', 'mitra', 'driver-guard'],
      },
      { name: 'C', iconSlug: 'c', projects: ['nephra', 'mitra'] },
      {
        name: 'JavaScript',
        iconSlug: 'javascript',
        projects: ['quantalink', 'mnemo'],
      },
      { name: 'HTML', iconSlug: 'html5', projects: ['lyra', 'quantalink'] },
      {
        name: 'CSS',
        iconSlug: 'css',
        projects: ['lyra', 'mitra', 'mnemo', 'nephra', 'quantalink'],
      },
    ],
  },
  {
    id: 'web-apps',
    title: 'Web & Product Apps',
    subtitle: 'Application layers for Lyra, Mitra, M57, and this website.',
    skills: [
      { name: 'Astro', iconSlug: 'astro', projects: ['lyra', 'quantalink'] },
      { name: 'Svelte', iconSlug: 'svelte', projects: ['quantalink'] },
      {
        name: 'React',
        iconSlug: 'react',
        projects: ['lyra', 'mitra', 'nephra'],
      },
      { name: 'Next.js', iconSlug: 'nextdotjs', projects: ['lyra', 'nephra'] },
      {
        name: 'Tailwind CSS',
        iconSlug: 'tailwindcss',
        projects: ['lyra', 'nephra', 'quantalink'],
      },
      {
        name: 'Node.js',
        iconSlug: 'nodedotjs',
        projects: ['lyra', 'mitra', 'mnemo'],
      },
      { name: 'Vite', iconSlug: 'vite', projects: ['mitra', 'lyra'] },
      { name: 'FastAPI', iconSlug: 'fastapi', projects: ['driver-guard'] },
      { name: 'Android', iconSlug: 'android', projects: ['m57', 'mitra'] },
    ],
  },
  {
    id: 'native-linux',
    title: 'Native & Linux Systems',
    subtitle: 'Desktop interfaces, audio engines, and Wayland integration.',
    skills: [
      { name: 'GPUI', iconSlug: 'gpui', projects: ['rustle'] },
      { name: 'Ratatui', iconSlug: 'ratatui', projects: ['blab'] },
      { name: 'Tokio', iconSlug: 'tokio', projects: ['blab'] },
      { name: 'libmpv', iconSlug: 'libmpv', projects: ['rustle'] },
      { name: 'Wayland', iconSlug: 'wayland', projects: ['blab'] },
      {
        name: 'Fedora Linux',
        iconSlug: 'fedora',
        projects: ['blab', 'rustle', 'tachyon-dots'],
      },
      {
        name: 'KDE Plasma',
        iconSlug: 'kdeplasma',
        projects: ['blab', 'rustle', 'tachyon-dots'],
      },
    ],
  },
  {
    id: 'ai-data',
    title: 'AI & Data',
    subtitle: 'Guided reasoning pipelines, vision, and local or cloud storage.',
    skills: [
      { name: 'Obsidian', iconSlug: 'obsidian', projects: ['mnemo'] },
      { name: 'ONNX Runtime', iconSlug: 'onnx', projects: ['lyra'] },
      { name: 'LangChain', iconSlug: 'langchain', projects: ['lyra'] },
      { name: 'OpenCV', iconSlug: 'opencv', projects: ['driver-guard'] },
      { name: 'MediaPipe', iconSlug: 'mediapipe', projects: ['driver-guard'] },
      { name: 'Supabase', iconSlug: 'supabase', projects: ['lyra'] },
      { name: 'PostgreSQL', iconSlug: 'postgresql', projects: ['lyra'] },
      {
        name: 'SQLite',
        iconSlug: 'sqlite',
        projects: ['rustle', 'mnemo', 'mitra'],
      },
    ],
  },
  {
    id: 'hardware-tools',
    title: 'Hardware & Tools',
    subtitle: 'Sensors, wearables, version control, and daily craft platforms.',
    skills: [
      {
        name: 'ESP32 / ESP8266',
        iconSlug: 'espressif',
        projects: ['mitra', 'nephra', 'driver-guard'],
      },
      { name: 'Arduino', iconSlug: 'arduino', projects: ['nephra', 'mitra'] },
      {
        name: 'Git',
        iconSlug: 'git',
        projects: [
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
        ],
      },
      { name: 'Docker', iconSlug: 'docker', projects: ['lyra', 'mnemo'] },
      { name: 'AWS Lightsail', iconSlug: 'aws', projects: ['lyra'] },
      {
        name: 'Cloudflare Workers',
        iconSlug: 'cloudflareworkers',
        projects: ['lyra'],
      },
      { name: 'Google Cloud Run', iconSlug: 'googlecloud', projects: ['lyra'] },
      { name: 'Vercel', iconSlug: 'vercel', projects: ['lyra', 'quantalink'] },
      { name: 'Arch Linux', iconSlug: 'archlinux', projects: ['tachyon-dots'] },
    ],
  },
];

export const ALL_SKILLS: SkillEntry[] = SKILL_BANKS.flatMap(
  (bank) => bank.skills
);

export const ALL_SKILL_NAMES: string[] = ALL_SKILLS.map((skill) => skill.name);

export function getSkillsForProject(projectId: string): SkillEntry[] {
  return ALL_SKILLS.filter((skill) => skill.projects.includes(projectId));
}

export function getProjectsForSkill(skillName: string): string[] {
  return ALL_SKILLS.find((skill) => skill.name === skillName)?.projects ?? [];
}
