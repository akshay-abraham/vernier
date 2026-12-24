import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { IDENTITY, SAME_AS_URLS, SITE_URL } from '@/data/identity';
import {
  buildBreadcrumbNode,
  buildImageObject,
  imageLicense,
  PHOTO_LICENSE,
  buildJsonLdGraph,
  buildPersonNode,
  buildProjectNode,
  buildWebPageNode,
  buildPageMeta,
} from '@/lib/seo';
import { normalizeTelemetryRoute } from '@/lib/vercel-telemetry';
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

  it('orders official profiles coherently as GitHub, LinkedIn, Instagram, X, then registries', () => {
    expect(IDENTITY.officialProfiles.map((p) => p.id)).toEqual([
      'github',
      'linkedin',
      'instagram',
      'x',
      'crates',
      'copr',
    ]);
  });

  it('limits CC BY to the portrait and local Journey photos', () => {
    expect(imageLicense(IDENTITY.portrait.src)).toBe(PHOTO_LICENSE);
    const photo = '/events/akshay-abraham-aiboomi-kochi.webp';
    expect(imageLicense(SITE_URL + photo)).toBe(PHOTO_LICENSE);
    for (const src of [
      'https://example.org' + photo,
      '/films/a.webp',
      '/og/journey.png',
    ]) {
      expect(imageLicense(src)).toBe(SITE_URL + '/links#image-rights');
    }
  });

  it('builds Google Images ready ImageObject & WebPage nodes and normalizes Vercel telemetry routes', () => {
    const img = buildImageObject({
      src: '/og/projects.png',
      width: 1200,
      height: 630,
      alt: 'Projects archive',
    });
    expect(img['@type']).toBe('ImageObject');
    expect(img.creditText).toBe('Akshay Abraham');
    expect(img.encodingFormat).toBe('image/png');

    const webPage = buildWebPageNode(
      buildPageMeta({
        title: 'Projects | Akshay Abraham',
        description: 'Shipped systems.',
        canonicalPath: '/projects',
      })
    );
    expect(webPage['@type']).toBe('WebPage');
    expect(webPage.primaryImageOfPage['@type']).toBe('ImageObject');

    const profilePage = buildWebPageNode(
      buildPageMeta({
        title: 'Journey | Akshay Abraham',
        description: 'Milestones.',
        canonicalPath: '/journey',
      }),
      {
        pageType: 'ProfilePage',
        extra: { mainEntity: { '@id': `${SITE_URL}/#person` } },
      }
    );
    expect(profilePage['@type']).toBe('ProfilePage');
    expect(profilePage['@id']).toBe(`${SITE_URL}/journey#webpage`);
    expect(profilePage.primaryImageOfPage['@type']).toBe('ImageObject');

    expect(normalizeTelemetryRoute('/projects/lyra')).toBe('/projects/[slug]');
    expect(normalizeTelemetryRoute('/watch')).toBe('/watch');
    expect(normalizeTelemetryRoute('/')).toBe('/');

    const root = path.resolve(import.meta.dirname, '..');
    const robots = fs.readFileSync(
      path.join(root, 'public/robots.txt'),
      'utf8'
    );
    expect(robots).toContain('sitemap-index.xml');
    expect(robots).toContain('image-sitemap.xml');
    expect(robots).toContain('Googlebot-Image');
    expect(robots).toContain('OAI-SearchBot');
    expect(robots).toContain('ClaudeBot');
    expect(
      fs.existsSync(path.join(root, 'src/pages/image-sitemap.xml.ts'))
    ).toBe(true);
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
    expect(person).not.toHaveProperty('memberOf');
    expect(person['@reverse'].founder.map((org) => org.name)).toEqual(['Lyra']);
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
  it('contains the complete source collection with unique slugs, TV series included, sorted descending by release year', () => {
    const source = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'src/data/films.json'), 'utf8')
    ) as { slug: string }[];
    expect(FILMS.map((f) => f.slug).sort()).toEqual(
      source.map((f) => f.slug).sort()
    );
    expect(FILMS.length).toBeGreaterThanOrEqual(200);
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
