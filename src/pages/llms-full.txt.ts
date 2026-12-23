import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { GITHUB_ORGS, IDENTITY, SITE_URL } from '@/data/identity';
import { SKILL_BANKS } from '@/data/skills';
import { FEATURED_FILMS, FILMS } from '@/lib/films';

export const prerender = true;

export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort(
    (a, b) => a.data.order - b.data.order
  );
  const journey = (await getCollection('journey')).sort(
    (a, b) => a.data.order - b.data.order
  );

  const lines: string[] = [
    `# ${IDENTITY.name} (${IDENTITY.alternateName}) · Complete Dossier`,
    '',
    IDENTITY.summary,
    '',
    ...IDENTITY.bioParagraphs,
    '',
    '## Verified Same-Entity Links',
    ...IDENTITY.officialProfiles.map((p) => `- ${p.label}: ${p.url}`),
    '',
    '## GitHub roles and contributions',
    ...GITHUB_ORGS.map(
      (org) =>
        `- ${org.relationship} at ${org.name} (${org.handle}): ${org.bio} [Website: ${org.website}, GitHub: ${org.githubUrl}]`
    ),
    '',
    '## Awards & Recognition',
    ...IDENTITY.awards.map(
      (a) =>
        `- ${a.title} (${a.date}): ${a.summary}${a.url ? ` [${a.url}]` : ''}`
    ),
    '',
    '## Projects',
    ...projects.flatMap((p) => [
      `### ${p.data.name} (${p.data.category})`,
      `- URL: ${SITE_URL}/projects/${p.id}`,
      ...(p.data.website ? [`- Live: ${p.data.website}`] : []),
      ...(p.data.github ? [`- Source: ${p.data.github}`] : []),
      ...(p.data.collaborators.length
        ? [`- Collaborators: ${p.data.collaborators.join(', ')}`]
        : []),
      `- Stack: ${p.data.tags.join(', ')}`,
      `- Summary: ${p.data.description}`,
      '',
    ]),
    '## Journey Timeline',
    ...journey.map(
      (j) =>
        `- ${j.data.dateLabel}: ${j.data.title}. ${j.data.detail}${j.data.eventUrl ? ` (${j.data.eventUrl})` : ''}`
    ),
    '',
    '## Technical Stack',
    ...SKILL_BANKS.map(
      (b) => `- ${b.title}: ${b.skills.map((s) => s.name).join(', ')}`
    ),
    '',
    `## Screening Room (${FILMS.length} Watched Films & Series, ${FEATURED_FILMS.length} Standouts)`,
    `Full release-ordered archive with personal verdicts and reviews at ${SITE_URL}/watch.`,
  ];

  return new Response(`${lines.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
