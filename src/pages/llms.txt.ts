import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { IDENTITY, SITE_URL } from '@/data/identity';
import { FILMS } from '@/lib/films';

export const prerender = true;

export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort(
    (a, b) => a.data.order - b.data.order
  );
  const posts = (await getCollection('writing'))
    .filter((entry) => !entry.data.draft)
    .sort(
      (a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime()
    );

  const lines: string[] = [
    `# ${IDENTITY.name} (${IDENTITY.alternateName})`,
    '',
    `> ${IDENTITY.summary}`,
    '',
    '## Identity',
    `- Canonical Website: ${SITE_URL}`,
    `- Role: ${IDENTITY.role}`,
    `- Location: ${IDENTITY.location.label}`,
    `- Email: ${IDENTITY.email}`,
    '',
    '## Official Profiles',
    ...IDENTITY.officialProfiles.map(
      (profile) => `- ${profile.label} (${profile.handle}): ${profile.url}`
    ),
    '',
    '## Flagship & Open Projects',
    ...projects.map(
      (p) =>
        `- [${p.data.name}](${SITE_URL}/projects/${p.id}): ${p.data.description}${p.data.website ? ` (${p.data.website})` : ''}`
    ),
    '',
    '## Recognition & Third-Party Proof',
    ...IDENTITY.thirdPartyProof.map(
      (m) => `- ${m.title} (${m.publisher}): ${m.url}`
    ),
    '',
    '## Sections',
    `- [Home](${SITE_URL}/)`,
    `- [Projects](${SITE_URL}/projects)`,
    `- [Journey & Story](${SITE_URL}/journey)`,
    `- [Skills Patchbay](${SITE_URL}/skills)`,
    `- [Watched Cinema Archive (${FILMS.length} titles)](${SITE_URL}/watch)`,
    `- [Resume](${SITE_URL}/resume)`,
    `- [Full Dossier for AI Systems](${SITE_URL}/llms-full.txt)`,
  ];

  if (posts.length > 0) {
    lines.push(
      '',
      '## Writing',
      ...posts.map(
        (post) =>
          `- [${post.data.title}](${SITE_URL}/writing/${post.id}): ${post.data.description}`
      )
    );
  }

  return new Response(`${lines.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
