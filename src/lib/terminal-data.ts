import type { CollectionEntry } from 'astro:content';
import { IDENTITY } from '@/data/identity';
import { SKILL_BANKS } from '@/data/skills';
import { FEATURED_FILMS, FILMS } from '@/lib/films';
import { getGithubCalendar } from '@/lib/github';
import type { TerminalSnapshot } from '@/lib/terminal-engine';

export function buildTerminalSnapshot(
  projectEntries: CollectionEntry<'projects'>[],
  includeAllFilms = false
): TerminalSnapshot {
  const gh = getGithubCalendar();
  const whatsapp =
    IDENTITY.contactChannels.find((c) => c.id === 'whatsapp')?.url ??
    'https://wa.me/919946141445';

  const filmSource = includeAllFilms ? FILMS : FEATURED_FILMS;

  return {
    name: IDENTITY.name,
    alternateName: IDENTITY.alternateName,
    role: IDENTITY.role,
    location: IDENTITY.location.label,
    coordinates: IDENTITY.location.coordinates,
    email: IDENTITY.email,
    whatsappUrl: whatsapp,
    summary: IDENTITY.summary,
    projects: projectEntries
      .slice()
      .sort((a, b) => a.data.order - b.data.order)
      .map((entry) => ({
        id: entry.id,
        name: entry.data.name,
        tagline: entry.data.tagline,
        category: entry.data.category,
        discipline: entry.data.discipline,
        status: entry.data.status,
        description: entry.data.description,
        tags: entry.data.tags,
        metrics: entry.data.metrics,
        website: entry.data.website,
        github: entry.data.github,
        href: `/projects/${entry.id}`,
      })),
    awards: IDENTITY.awards.map((a) => ({
      title: a.title,
      project: a.project,
      date: a.date,
      summary: a.summary,
    })),
    skillBanks: SKILL_BANKS.map((bank) => ({
      title: bank.title,
      skills: bank.skills.map((s) => ({
        name: s.name,
        projects: s.projects,
      })),
    })),
    profiles: IDENTITY.officialProfiles.map((p) => ({
      id: p.id,
      label: p.label,
      handle: p.handle,
      url: p.url,
    })),
    github: {
      username: gh.username,
      total: gh.total,
      activeDays: gh.activeDays,
      longestStreak: gh.longestStreak,
      fetchedAt: gh.fetchedAt,
    },
    cinema: {
      total: FILMS.length,
      featuredCount: FEATURED_FILMS.length,
      earliestYear: FILMS[FILMS.length - 1]?.year ?? 1925,
      latestYear: FILMS[0]?.year ?? 2026,
      items: filmSource.map((f) => ({
        title: f.title,
        year: f.year,
        director: f.director,
        mediaType: f.mediaType,
        featured: f.verdict === 'standout',
      })),
    },
  };
}
