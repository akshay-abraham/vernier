export interface ProfileLink {
  id: string;
  label: string;
  handle: string;
  url: string;
  relMe: boolean;
}

export interface ThirdPartyMention {
  id: string;
  title: string;
  publisher: string;
  url: string;
  date?: string;
  summary: string;
}

export interface AwardRecord {
  id: string;
  title: string;
  event: string;
  project: string;
  placement: string;
  date: string;
  summary: string;
  url?: string;
}

export interface GithubOrganization {
  id: string;
  name: string;
  handle: string;
  bio: string;
  website: string;
  websiteLabel: string;
  githubUrl: string;
  verified: boolean;
  iconType: 'image' | 'brand';
  iconRef: string;
}

export const SITE_URL = 'https://akshayabraham.vercel.app';
export const GOOGLE_SITE_VERIFICATION =
  '-ggF-eMSfmD9YH-4yLzcQDEjUmv9WBmZuwxjsFAHifA';

export const IDENTITY = {
  name: 'Akshay Abraham',
  alternateName: 'Akshay K Rooben Abraham',
  shortMark: 'ak.',
  handle: 'akshay-abraham',
  twitterHandle: '@Akshay_K_Ab',
  role: 'Product Builder & Founder of Lyra',
  headline: 'Building Lyra, native Linux tools, and human-centered software.',
  location: {
    city: 'Kottayam',
    region: 'Kerala',
    country: 'India',
    label: 'Kottayam, Kerala, India',
    timezone: 'Asia/Kolkata',
    coordinates: '9.5916 N, 76.5222 E',
  },
  email: 'akshay@lyraedu.app',
  resumePdf: '/Portfolio.pdf',
  portrait: {
    src: '/akshay-abraham-aiboomi-portrait.webp',
    width: 640,
    height: 640,
    alt: 'Akshay Abraham speaking about Lyra at AIBoomi Startup Weekend Kochi',
  },
  defaultOgImage: {
    src: '/akshay-abraham-portfolio.png',
    width: 1200,
    height: 630,
    alt: 'Akshay Abraham (Akshay K Rooben Abraham), product builder and founder of Lyra',
  },
  summary:
    'Product builder from Kottayam, India leading Lyra, an AI learning system designed around deep reasoning. Also builds Mitra, Blab, Rustle, MNEMO, and M57 across web, Android, native Rust/Linux, and connected hardware.',
  bioParagraphs: [
    'I approach software from a product and user-empathy perspective: spend time with the real friction, understand how people think, and craft systems that stay out of their way.',
    'Lyra is my primary focus. Alongside it, I partner with Chris V Jacob on Mitra (wearable care) and MNEMO (voice-first Obsidian notes), and build lean native Rust tools for Linux including Blab and Rustle on Fedora KDE.',
    'Outside building software, I spend time reading The Economist (around three years now, after reading The Hindu earlier) and watching cinema closely as a part-time film critic.',
  ],
  pillars: [
    {
      index: '01',
      title: 'Building Products',
      subtitle: 'Lyra, Mitra, Blab, Rustle',
      detail:
        'Designing end-to-end experiences where technical craft serves real human clarity.',
    },
    {
      index: '02',
      title: 'Reading The Economist',
      subtitle: 'Three years of weekly print & audio',
      detail:
        'Following technology, policy, science, and global ideas every week. Previously an avid reader of The Hindu as well.',
    },
    {
      index: '03',
      title: 'Cinema & Film Notes',
      subtitle: '210+ films & series logged',
      detail:
        'Watching everything from 1920s silent cinema and Malayalam classics to contemporary independent releases.',
    },
  ],
  education: {
    school: 'Girideepam Bethany Central School, Kottayam',
    qualification: 'Class 12 · Physics, Chemistry, Mathematics & Biology',
    activities: 'Student Council',
    coursework: ['CS50x', 'CS50P', 'CS50W', 'Scrimba'],
  },
  languages: [
    'English · Full professional proficiency',
    'Malayalam · Native or bilingual',
    'Hindi · Limited working proficiency',
    'German · Elementary proficiency',
  ],
  /**
   * Official personal profiles owned by Akshay Abraham.
   * Used strictly for Schema.org Person.sameAs and HTML rel="me" verification.
   */
  officialProfiles: [
    {
      id: 'github',
      label: 'GitHub',
      handle: '@akshay-abraham',
      url: 'https://github.com/akshay-abraham',
      relMe: true,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      handle: '/in/akshayabraham37',
      url: 'https://www.linkedin.com/in/akshayabraham37/',
      relMe: true,
    },
    {
      id: 'x',
      label: 'X (Twitter)',
      handle: '@Akshay_K_Ab',
      url: 'https://x.com/Akshay_K_Ab',
      relMe: true,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      handle: '@akshay.abraham',
      url: 'https://www.instagram.com/akshay.abraham/',
      relMe: true,
    },
    {
      id: 'crates',
      label: 'crates.io',
      handle: 'akshay-abraham',
      url: 'https://crates.io/users/akshay-abraham',
      relMe: true,
    },
    {
      id: 'copr',
      label: 'Fedora Copr',
      handle: 'akshayabraham',
      url: 'https://copr.fedorainfracloud.org/coprs/akshayabraham/',
      relMe: true,
    },
  ] satisfies ProfileLink[],
  /**
   * Direct contact channels including messaging and email.
   */
  contactChannels: [
    {
      id: 'email',
      label: 'Email',
      handle: 'akshay@lyraedu.app',
      url: 'mailto:akshay@lyraedu.app',
      relMe: false,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      handle: 'Direct chat',
      url: 'https://wa.me/919946141445',
      relMe: false,
    },
  ] satisfies ProfileLink[],
  /**
   * Third-party proof, directories, and event announcements.
   * Placed strictly in Schema.org subjectOf/citation (never diluted into sameAs).
   */
  thirdPartyProof: [
    {
      id: 'aiboomi-kochi-26',
      title: 'AIBoomi Startup Weekend Kochi 2026',
      publisher: 'AIBoomi',
      url: 'https://aiboomi.org/event/startup-weekend-kochi-26/',
      date: '2026-10',
      summary:
        'First place with Lyra as a solo builder among 81 teams and 194 participants, receiving $10,000 in OpenAI API credits.',
    },
    {
      id: 'emma-bostian-portfolios',
      title: 'Developer Portfolios Directory',
      publisher: 'Emma Bostian (GitHub)',
      url: 'https://github.com/emmabostian/developer-portfolios?tab=readme-ov-file',
      summary:
        'Listed in the open-source curated developer portfolios showcase.',
    },
    {
      id: 'anav-portfolios',
      title: 'Akshay Abraham Portfolio Listing',
      publisher: 'portfolios.anav.dev',
      url: 'https://portfolios.anav.dev/akshayabraham.vercel.app',
      summary: 'Featured portfolio listing on portfolios.anav.dev.',
    },
    {
      id: 'linkedin-aiboomi',
      title: 'AIBoomi Startup Weekend Kochi Recap',
      publisher: 'LinkedIn',
      url: 'https://lnkd.in/p/d3JYpKx4',
      date: '2026-10',
      summary: 'Post documenting winning first place with Lyra in Kochi.',
    },
    {
      id: 'linkedin-yc',
      title: 'Y Combinator Startup School India Reflection',
      publisher: 'LinkedIn',
      url: 'https://lnkd.in/p/dJ3asZcv',
      date: '2026-04',
      summary: 'Notes from attending YC Startup School India.',
    },
    {
      id: 'linkedin-hackfinity',
      title: 'Hackfinity First Place Post',
      publisher: 'LinkedIn',
      url: 'https://lnkd.in/p/d9rQNQ8v',
      date: '2025-11',
      summary: 'Presenting Lyra and winning first place at Hackfinity.',
    },
    {
      id: 'linkedin-hack4future',
      title: 'Hack4Future Award Post',
      publisher: 'LinkedIn',
      url: 'https://lnkd.in/p/dcWbpKcx',
      date: '2025-11',
      summary: 'Second place with Lyra at Hack4Future Kochi.',
    },
  ] satisfies ThirdPartyMention[],
  awards: [
    {
      id: 'aiboomi-2026',
      title: 'AIBoomi Startup Weekend Kochi · 1st Place',
      event: 'AIBoomi Startup Weekend Kochi',
      project: 'Lyra',
      placement: '1st Place',
      date: 'October 2026',
      summary:
        'Youngest solo team among 81 teams and 194 participants in a 20-hour buildathon. Won first place with Lyra and $10,000 in OpenAI API credits.',
      url: 'https://aiboomi.org/event/startup-weekend-kochi-26/',
    },
    {
      id: 'hacktvm-2026',
      title: 'HackTVM Access Point · 1st by Points (Phase 2 Qualifiers)',
      event: 'HackTVM Access Point',
      project: 'Mitra & MNEMO',
      placement: '1st by Points',
      date: 'October 2026',
      summary:
        'Built initial versions of Mitra and MNEMO in seven hours with Chris V Jacob, finishing first by points among the five teams advancing to Phase 2.',
    },
    {
      id: 'yc-india-2026',
      title: 'Y Combinator Startup School India · Selected Attendee',
      event: 'Y Combinator Startup School India',
      project: 'Founder Program',
      placement: 'Selected',
      date: 'April 2026',
      summary:
        'Selected to attend YC Startup School India alongside founders and builders.',
      url: 'https://lnkd.in/p/dJ3asZcv',
    },
    {
      id: 'sameeksha-2026',
      title: 'SAMEEKSHA · 1st Place',
      event: 'SAMEEKSHA 2026 (SRISHTI, Saintgits College of Engineering)',
      project: 'Lyra',
      placement: '1st Place',
      date: 'February 2026',
      summary:
        'Presented Lyra at SRISHTI, Saintgits College of Engineering, and won first place.',
      url: 'https://lnkd.in/p/dcWbpKcx',
    },
    {
      id: 'hackfinity-2025',
      title: 'Hackfinity · 1st Place',
      event: 'Hackfinity (HowNWhy Education, Anchal)',
      project: 'Lyra',
      placement: '1st Place',
      date: 'November 2025',
      summary: 'Presented Lyra at Hackfinity in Anchal and won first place.',
      url: 'https://lnkd.in/p/d9rQNQ8v',
    },
    {
      id: 'hack4future-2025',
      title: 'Hack4Future · 2nd Place',
      event: 'Hack4Future Kochi',
      project: 'Lyra',
      placement: '2nd Place',
      date: 'November 2025',
      summary: 'First hackathon with Lyra in Kochi, winning second place.',
      url: 'https://lnkd.in/p/dcWbpKcx',
    },
  ] satisfies AwardRecord[],
} as const;

export const SAME_AS_URLS: string[] = IDENTITY.officialProfiles.map(
  (profile) => profile.url
);

/**
 * Curated GitHub organizations Akshay Abraham belongs to or contributes to.
 */
export const GITHUB_ORGS: GithubOrganization[] = [
  {
    id: 'lyraedu',
    name: 'Lyra',
    handle: '@lyraedu',
    bio: 'Home of Lyra. Thoughtful tools for learning and well-being.',
    website: 'https://lyraedu.app',
    websiteLabel: 'lyraedu.app',
    githubUrl: 'https://github.com/lyraedu',
    verified: true,
    iconType: 'image',
    iconRef: '/projects/lyra.svg',
  },
  {
    id: 'brave',
    name: 'Brave Software',
    handle: '@brave',
    bio: 'Reinventing the browser, user-first for speed, privacy, better ads, and beyond.',
    website: 'https://brave.com',
    websiteLabel: 'brave.com',
    githubUrl: 'https://github.com/brave',
    verified: true,
    iconType: 'brand',
    iconRef: 'brave',
  },
  {
    id: 'zen-browser',
    name: 'Zen Browser',
    handle: '@zen-browser',
    bio: 'Stay focused, browse fast.',
    website: 'https://zen-browser.app',
    websiteLabel: 'zen-browser.app',
    githubUrl: 'https://github.com/zen-browser',
    verified: false,
    iconType: 'brand',
    iconRef: 'zenbrowser',
  },
];
