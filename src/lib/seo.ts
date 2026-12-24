import { GITHUB_ORGS, IDENTITY, SAME_AS_URLS, SITE_URL } from '@/data/identity';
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
  image?: {
    src: string;
    width: number;
    height: number;
    alt: string;
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface ImageObjectInput {
  src: string;
  width: number;
  height: number;
  alt: string;
  name?: string;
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

export function inferImageMime(src: string): string {
  const clean = src.split('?')[0].toLowerCase();
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}

export const PHOTO_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

export function imageLicense(src: string) {
  const url = new URL(src, SITE_URL);
  const originalPhoto =
    url.pathname === IDENTITY.portrait.src ||
    /^\/events\/akshay-abraham-[a-z0-9-]+\.webp$/.test(url.pathname);
  return url.origin === SITE_URL && originalPhoto
    ? PHOTO_LICENSE
    : `${SITE_URL}/links#image-rights`;
}

export function buildImageObject(input: ImageObjectInput) {
  const url = absoluteUrl(input.src);
  return {
    '@type': 'ImageObject',
    url,
    contentUrl: url,
    width: input.width,
    height: input.height,
    name: input.name ?? input.alt,
    caption: input.alt,
    encodingFormat: inferImageMime(input.src),
    creditText: IDENTITY.name,
    copyrightNotice: `© 2026 ${IDENTITY.name}`,
    creator: { '@id': `${SITE_URL}/#person` },
    license: imageLicense(url),
    acquireLicensePage: `${SITE_URL}/links#image-rights`,
  };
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
    mainEntityOfPage: SITE_URL,
    email: `mailto:${IDENTITY.email}`,
    jobTitle: IDENTITY.role,
    description: IDENTITY.summary,
    image: buildImageObject({
      src: IDENTITY.portrait.src,
      width: IDENTITY.portrait.width,
      height: IDENTITY.portrait.height,
      alt: IDENTITY.portrait.alt,
      name: `${IDENTITY.name} portrait at AIBoomi Startup Weekend Kochi`,
    }),
    homeLocation: {
      '@type': 'Place',
      name: IDENTITY.location.label,
    },
    affiliation: {
      '@type': 'EducationalOrganization',
      name: IDENTITY.education.school,
    },
    '@reverse': {
      founder: GITHUB_ORGS.filter((org) => org.relationship === 'Founder').map(
        (org) => ({
          '@type': 'Organization',
          name: org.name,
          url: org.website,
          sameAs: org.githubUrl,
          description: org.bio,
        })
      ),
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

export function buildWebPageNode(
  meta: ReturnType<typeof buildPageMeta>,
  options?: {
    pageType?: 'WebPage' | 'ProfilePage' | 'CollectionPage';
    extra?: Record<string, unknown>;
  }
) {
  return {
    '@type': options?.pageType ?? 'WebPage',
    '@id': `${meta.canonicalUrl}#webpage`,
    url: meta.canonicalUrl,
    name: meta.title,
    description: meta.description,
    inLanguage: 'en',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#person` },
    author: { '@id': `${SITE_URL}/#person` },
    primaryImageOfPage: buildImageObject({
      src: meta.ogImageUrl,
      width: meta.ogImageWidth,
      height: meta.ogImageHeight,
      alt: meta.ogImageAlt,
    }),
    ...options?.extra,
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
    ...(project.image ? { image: buildImageObject(project.image) } : {}),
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
    ogImageType: inferImageMime(image.src),
    twitterCreator: IDENTITY.twitterHandle,
  };
}
