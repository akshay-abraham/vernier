import { describe, expect, it } from 'vitest';
import { IDENTITY, SAME_AS_URLS, SITE_URL } from '@/data/identity';
import {
  buildBreadcrumbNode,
  buildJsonLdGraph,
  buildPersonNode,
  buildProjectNode,
} from '@/lib/seo';
import {
  ALL_SKILLS,
  getProjectsForSkill,
  getSkillsForProject,
} from '@/data/skills';
import { FILMS, getFilmFacets, sortFilmsByRelease } from '@/lib/films';
import { computeLongestStreak, getGithubCalendar } from '@/lib/github';

describe('Identity & aggressive SEO/AEO entity graph', () => {
  it('keeps official sameAs strictly separated from third-party proof', () => {
    expect(SAME_AS_URLS).toContain('https://github.com/akshay-abraham');
    expect(SAME_AS_URLS).toContain('https://x.com/Akshay_K_Ab');
    expect(SAME_AS_URLS).toContain('https://crates.io/users/akshay-abraham');
    expect(SAME_AS_URLS).toContain(
      'https://copr.fedorainfracloud.org/coprs/akshayabraham/'
    );

    // Third-party mentions must live in subjectOf, never sameAs
    expect(SAME_AS_URLS.some((u) => u.includes('aiboomi.org'))).toBe(false);
    expect(SAME_AS_URLS.some((u) => u.includes('emmabostian'))).toBe(false);
    expect(SAME_AS_URLS.some((u) => u.includes('portfolios.anav.dev'))).toBe(
      false
    );

    const proofUrls = IDENTITY.thirdPartyProof.map((m) => m.url);
    expect(proofUrls).toContain(
      'https://aiboomi.org/event/startup-weekend-kochi-26/'
    );
    expect(proofUrls).toContain(
      'https://github.com/emmabostian/developer-portfolios?tab=readme-ov-file'
    );
    expect(proofUrls).toContain(
      'https://portfolios.anav.dev/akshayabraham.vercel.app'
    );
  });

  it('records verified AIBoomi Startup Weekend Kochi numbers (81 teams, 194 participants)', () => {
    const aiboomi = IDENTITY.awards.find((a) => a.id === 'aiboomi-2026');
    expect(aiboomi?.summary).toContain('81 teams');
    expect(aiboomi?.summary).toContain('194 participants');
    expect(aiboomi?.url).toBe(
      'https://aiboomi.org/event/startup-weekend-kochi-26/'
    );
  });

  it('builds a valid linked Schema.org @graph with Person, WebSite, SoftwareApplication, and Breadcrumbs', () => {
    const person = buildPersonNode();
    expect(person['@id']).toBe(`${SITE_URL}/#person`);
    expect(person.alternateName).toBe('Akshay K Rooben Abraham');
    expect(person.subjectOf.length).toBeGreaterThanOrEqual(7);

    const graph = buildJsonLdGraph([
      buildProjectNode({
        slug: 'lyra',
        name: 'Lyra',
        tagline: 'AI learning system',
        description: 'Guides reasoning.',
        website: 'https://lyraedu.app',
        tags: ['AI', 'TypeScript'],
      }),
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Projects', path: '/projects' },
      ]),
    ]);
    expect(graph['@context']).toBe('https://schema.org');
    expect(graph['@graph']).toHaveLength(4);
  });
});

describe('Bidirectional skills patchbay registry', () => {
  it('resolves project-to-skills and skill-to-projects accurately', () => {
    expect(ALL_SKILLS.length).toBeGreaterThanOrEqual(34);
    expect(getProjectsForSkill('Rust')).toEqual(['blab', 'rustle']);
    const lyraSkills = getSkillsForProject('lyra').map((s) => s.name);
    expect(lyraSkills).toContain('TypeScript');
    expect(lyraSkills).toContain('Astro');
    expect(lyraSkills).toContain('Supabase');
  });
});

describe('Static watched cinema & series archive', () => {
  it('contains all 215+ entries with unique slugs, TV series included, sorted descending by release year', () => {
    expect(FILMS.length).toBeGreaterThanOrEqual(215);
    const slugs = new Set(FILMS.map((f) => f.slug));
    expect(slugs.size).toBe(FILMS.length);

    const sorted = sortFilmsByRelease(FILMS);
    expect(sorted[0].year).toBe(2026);
    expect(sorted[sorted.length - 1].year).toBe(1925);

    const tvTitles = FILMS.filter((f) => f.mediaType === 'tv').map(
      (f) => f.title
    );
    expect(tvTitles).toContain('Squid Game');
    expect(tvTitles).toContain('Attack on Titan');
    expect(tvTitles).toContain('Wednesday');

    const facets = getFilmFacets();
    expect(facets.decades[0]).toBe('2020s');
    expect(facets.decades[facets.decades.length - 1]).toBe('1920s');
  });
});

describe('Build-time GitHub contribution calendar', () => {
  it('computes streaks and loads a full 365-day calendar', () => {
    const cal = getGithubCalendar();
    expect(cal.username).toBe('akshay-abraham');
    expect(cal.days.length).toBeGreaterThanOrEqual(365);
    expect(cal.longestStreak).toBeGreaterThan(0);
    expect(
      computeLongestStreak([
        { date: '2026-01-01', count: 2, level: 1 },
        { date: '2026-01-02', count: 4, level: 2 },
        { date: '2026-01-03', count: 0, level: 0 },
        { date: '2026-01-04', count: 1, level: 1 },
      ])
    ).toBe(2);
  });
});
