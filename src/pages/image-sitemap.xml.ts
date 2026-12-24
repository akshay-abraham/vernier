import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { IDENTITY, SITE_URL } from '@/data/identity';
import { absoluteUrl, imageLicense } from '@/lib/seo';

export const prerender = true;

interface ImageEntry {
  loc: string;
  title: string;
  caption: string;
  geoLocation?: string;
}

interface PageImages {
  pageUrl: string;
  images: ImageEntry[];
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export const GET: APIRoute = async () => {
  const milestones = (await getCollection('journey')).sort(
    (a, b) => a.data.order - b.data.order
  );
  const projects = (await getCollection('projects')).sort(
    (a, b) => a.data.order - b.data.order
  );

  const pages: PageImages[] = [
    {
      pageUrl: `${SITE_URL}/`,
      images: [
        {
          loc: absoluteUrl(IDENTITY.portrait.src),
          title: `${IDENTITY.name} (${IDENTITY.alternateName}) speaking about Lyra at AIBoomi Kochi`,
          caption: IDENTITY.portrait.alt,
          geoLocation: 'Kochi, Kerala, India',
        },
        {
          loc: absoluteUrl(IDENTITY.defaultOgImage.src),
          title: `${IDENTITY.name} Portfolio Cover (Vernier)`,
          caption: IDENTITY.defaultOgImage.alt,
          geoLocation: IDENTITY.location.label,
        },
      ],
    },
    {
      pageUrl: `${SITE_URL}/journey`,
      images: [
        {
          loc: absoluteUrl('/og/journey.png'),
          title: `${IDENTITY.name} Field Journey and Hackathon Wins`,
          caption:
            'Seven documented milestones from building Lyra, Mitra, and MNEMO across Kerala and India.',
          geoLocation: IDENTITY.location.label,
        },
        ...milestones.map((m) => ({
          loc: absoluteUrl(m.data.photo.src),
          title: `${IDENTITY.name}: ${m.data.title}`,
          caption: m.data.photo.alt,
          geoLocation: m.data.photo.src.includes('yc-startup-school')
            ? 'India'
            : 'Kerala, India',
        })),
      ],
    },
    {
      pageUrl: `${SITE_URL}/projects`,
      images: [
        {
          loc: absoluteUrl('/og/projects.png'),
          title: `${IDENTITY.name} Project Archive (Lyra, Mitra, Blab, Rustle)`,
          caption:
            'Complete archive of 10 systems built by Akshay Abraham across AI, native Rust Linux tools, and connected hardware.',
          geoLocation: IDENTITY.location.label,
        },
      ],
    },
    {
      pageUrl: `${SITE_URL}/skills`,
      images: [
        {
          loc: absoluteUrl('/og/skills.png'),
          title: `${IDENTITY.name} Technical Stack`,
          caption:
            'Interactive bidirectional matrix mapping languages, web frameworks, native Rust Linux utilities, AI pipelines, and hardware.',
          geoLocation: IDENTITY.location.label,
        },
      ],
    },
    {
      pageUrl: `${SITE_URL}/watch`,
      images: [
        {
          loc: absoluteUrl('/og/watch.png'),
          title: `${IDENTITY.name} Screening Room Cinema Archive`,
          caption:
            'Personal watched films and web series archive with three-tier verdicts and notes.',
          geoLocation: IDENTITY.location.label,
        },
      ],
    },
    {
      pageUrl: `${SITE_URL}/resume`,
      images: [
        {
          loc: absoluteUrl('/og/resume.png'),
          title: `${IDENTITY.name} One-Page Swiss Editorial Resume`,
          caption:
            'One-page print-ready resume of Akshay Abraham, product builder and founder of Lyra.',
          geoLocation: IDENTITY.location.label,
        },
      ],
    },
    {
      pageUrl: `${SITE_URL}/links`,
      images: [
        {
          loc: absoluteUrl('/og/links.png'),
          title: `${IDENTITY.name} Official Profiles and Direct Contact`,
          caption:
            'GitHub, LinkedIn, Instagram, X, crates.io, and Fedora Copr links for Akshay Abraham.',
          geoLocation: IDENTITY.location.label,
        },
      ],
    },
    ...projects.map((p) => ({
      pageUrl: `${SITE_URL}/projects/${p.id}`,
      images: [
        {
          loc: absoluteUrl(`/og/projects/${p.id}.png`),
          title: `${p.data.name}: ${p.data.tagline}`,
          caption: p.data.description,
          geoLocation: IDENTITY.location.label,
        },
      ],
    })),
  ];

  const body = pages
    .map((entry) => {
      const imgs = entry.images
        .map(
          (img) =>
            `    <image:image>\n` +
            `      <image:loc>${escapeXml(img.loc)}</image:loc>\n` +
            `      <image:title>${escapeXml(img.title)}</image:title>\n` +
            `      <image:caption>${escapeXml(img.caption)}</image:caption>\n` +
            (img.geoLocation
              ? `      <image:geo_location>${escapeXml(img.geoLocation)}</image:geo_location>\n`
              : '') +
            `      <image:license>${escapeXml(imageLicense(img.loc))}</image:license>\n` +
            `    </image:image>`
        )
        .join('\n');
      return `  <url>\n    <loc>${escapeXml(entry.pageUrl)}</loc>\n${imgs}\n  </url>`;
    })
    .join('\n');

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    `${body}\n` +
    `</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
