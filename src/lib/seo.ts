import { IDENTITY, SAME_AS_URLS, SITE_URL } from '@/data/identity';
import { ALL_SKILL_NAMES } from '@/data/skills';

export interface ProjectSeoInput {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  website?: string;
  github?: string;
  license?: string;
  tags: string[];
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface PageMetaInput {
  title: string;
  description: string;
  canonicalPath: string;
  ogImage?: {
    src: string;
    width: number;
    height: number;
    alt: string;
  };
  ogType?: 'website' | 'profile' | 'article';
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path, SITE_URL).toString();
}

export function buildWebsiteNode() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: IDENTITY.name,
    alternateName: IDENTITY.alternateName,
    description: IDENTITY.summary,
    inLanguage: 'en',
    publisher: { '@id': `${SITE_URL}/#person` },
  };
}

export function buildPersonNode() {
  return {
    '@type': 'Person',
    '@id': `${SITE_URL}/#person`,
    name: IDENTITY.name,
    alternateName: IDENTITY.alternateName,
    url: SITE_URL,
    email: `mailto:${IDENTITY.email}`,
    jobTitle: IDENTITY.role,
    description: IDENTITY.summary,
    image: {
      '@type': 'ImageObject',
      url: absoluteUrl(IDENTITY.portrait.src),
      contentUrl: absoluteUrl(IDENTITY.portrait.src),
      width: IDENTITY.portrait.width,
      height: IDENTITY.portrait.height,
      caption: IDENTITY.portrait.alt,
    },
    homeLocation: {
      '@type': 'Place',
      name: IDENTITY.location.label,
    },
    affiliation: {
      '@type': 'EducationalOrganization',
      name: IDENTITY.education.school,
    },
    knowsAbout: ALL_SKILL_NAMES,
    award: IDENTITY.awards.map((award) => `${award.title} (${award.date})`),
    sameAs: SAME_AS_URLS,
    subjectOf: IDENTITY.thirdPartyProof.map((mention) => ({
      '@type': 'WebPage',
      name: mention.title,
      url: mention.url,
      description: mention.summary,
      publisher: {
        '@type': 'Organization',
        name: mention.publisher,
      },
    })),
  };
}

export function buildProjectNode(project: ProjectSeoInput) {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/projects/${project.slug}#software`,
    name: project.name,
    description: project.description,
    applicationCategory: project.tagline,
    url: project.website ?? absoluteUrl(`/projects/${project.slug}`),
    codeRepository: project.github,
    license: project.license,
    keywords: project.tags.join(', '),
    author: { '@id': `${SITE_URL}/#person` },
    creator: { '@id': `${SITE_URL}/#person` },
  };
}

export function buildBreadcrumbNode(items: BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildJsonLdGraph(extraNodes: Record<string, unknown>[] = []) {
  return {
    '@context': 'https://schema.org',
    '@graph': [buildWebsiteNode(), buildPersonNode(), ...extraNodes],
  };
}

export function buildPageMeta(input: PageMetaInput) {
  const image = input.ogImage ?? IDENTITY.defaultOgImage;
  const canonicalUrl = absoluteUrl(input.canonicalPath);
  const ogImageUrl = absoluteUrl(image.src);

  return {
    title: input.title,
    description: input.description,
    canonicalUrl,
    ogType: input.ogType ?? 'website',
    ogImageUrl,
    ogImageWidth: image.width,
    ogImageHeight: image.height,
    ogImageAlt: image.alt,
    twitterCreator: IDENTITY.twitterHandle,
  };
}
