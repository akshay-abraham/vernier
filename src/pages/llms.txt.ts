import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { GITHUB_ORGS, IDENTITY, SITE_URL } from '@/data/identity';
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

  const standoutCount = FILMS.filter((f) => f.verdict === 'standout').length;
  const worthCount = FILMS.filter((f) => f.verdict === 'worth').length;
  const passCount = FILMS.filter((f) => f.verdict === 'pass').length;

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
    '## GitHub roles and contributions',
    ...GITHUB_ORGS.map(
      (org) =>
        `- ${org.relationship} at ${org.name} (${org.handle}): ${org.bio} (${org.website} | ${org.githubUrl})`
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
    `- [Vernier](${SITE_URL}/): Personal portfolio, formerly Quantalink. The homepage includes Akshay’s design philosophy, GitHub contributions and the Resonance game.`,
    `- [Projects](${SITE_URL}/projects)`,
    `- [Journey & Story](${SITE_URL}/journey)`,
    `- [Skills](${SITE_URL}/skills)`,
    `- [Screening Room (${FILMS.length} titles: ${standoutCount} Standout, ${worthCount} Worth Watching, ${passCount} Pass, ${FILMS.length - standoutCount - worthCount - passCount} unrated)](${SITE_URL}/watch)`,
    `- [Resume](${SITE_URL}/resume)`,
    `- [Links](${SITE_URL}/links)`,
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
