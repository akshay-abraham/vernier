import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { GITHUB_ORGS, IDENTITY, SITE_URL } from '@/data/identity';
import { PHOTO_LICENSE } from '@/lib/seo';
import { getSkillsForProject, SKILL_BANKS } from '@/data/skills';
import { FEATURED_FILMS, FILMS, getPersonalReview } from '@/lib/films';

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
    '## Portfolio and design',
    `- [Vernier](${SITE_URL}/) is Akshay’s personal portfolio. Its previous name was Quantalink, which remains in the project URL.`,
    `- [Resume](${SITE_URL}/resume) · [Contact and profiles](${SITE_URL}/links) · [Projects](${SITE_URL}/projects)`,
    '- Akshay starts with what a person is trying to do, follows the experience through mistakes and recovery, and designs the small interactions around that journey.',
    '- The site includes a playable contribution graph, the Resonance listening game, Pip and Wisp as optional companions, and a keyboard terminal on desktop.',
    `- Portrait and Journey photographs by ${IDENTITY.name}: [CC BY 4.0](${PHOTO_LICENSE}). [Image rights](${SITE_URL}/links#image-rights).`,
    '',
    '## Same-Entity Links',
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
    '## Independent references',
    ...IDENTITY.thirdPartyProof.map(
      (m) => `- [${m.title}](${m.url}) (${m.publisher})`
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
      `- Status: ${p.data.status}`,
      `- Tools used across the project: ${getSkillsForProject(p.id)
        .map((skill) => skill.name)
        .join(', ')}`,
      ...(p.data.license ? [`- Software license: ${p.data.license}`] : []),
      ...p.data.metrics.map((metric) => `- ${metric.label}: ${metric.value}`),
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
    `[Browse the archive](${SITE_URL}/watch). Standout, Worth Watching and Pass are Akshay’s verdicts. Unrated titles have no verdict. Plot summaries are separate from personal reviews.`,
    ...FILMS.flatMap((film) => {
      const review = getPersonalReview(film);
      return review
        ? [`- ${film.title} (${film.year}) · Personal review: ${review}`]
        : [];
    }),
  ];

  return new Response(`${lines.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
