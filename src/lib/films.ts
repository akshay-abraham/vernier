import filmsRaw from '@/data/films.json';

export type MediaType = 'movie' | 'tv';

export interface FilmRecord {
  slug: string;
  title: string;
  year: number;
  mediaType: MediaType;
  releaseDate?: string;
  poster?: string;
  director?: string;
  cast?: string[];
  genres?: string[];
  language?: string;
  country?: string;
  runtime?: string;
  runtimeMinutes?: number;
  seasons?: number;
  voteAverage?: number;
  tagline?: string;
  overview?: string;
  tmdbId?: number;
  imdbId?: string;
  featured?: boolean;
  note?: string;
  syncedAt?: string;
}

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  ml: 'Malayalam',
  ta: 'Tamil',
  te: 'Telugu',
  hi: 'Hindi',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  lv: 'Latvian',
  fr: 'French',
  es: 'Spanish',
  de: 'German',
};

export function slugifyFilm(title: string, year: number): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${year}`;
}

export function sortFilmsByRelease(list: readonly FilmRecord[]): FilmRecord[] {
  return [...list].sort((a, b) => {
    const dateA = a.releaseDate ?? `${a.year}-01-01`;
    const dateB = b.releaseDate ?? `${b.year}-01-01`;
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return a.title.localeCompare(b.title);
  });
}

export function getDecadeLabel(year: number): string {
  return `${Math.floor(year / 10) * 10}s`;
}

export function getLanguageLabel(code?: string): string {
  if (!code) return 'Unknown';
  return LANGUAGE_LABELS[code] ?? code.toUpperCase();
}

export type FilmSortMode =
  'release-desc' | 'release-asc' | 'title-asc' | 'runtime-desc' | 'rating-desc';

export function getRuntimeMinutes(film: FilmRecord): number {
  if (typeof film.runtimeMinutes === 'number' && film.runtimeMinutes > 0) {
    return film.runtimeMinutes;
  }
  if (film.runtime) {
    const match = film.runtime.match(/(\d+)\s*min/i);
    if (match) return Number.parseInt(match[1], 10);
  }
  return 0;
}

export function sortFilms(
  list: readonly FilmRecord[],
  mode: FilmSortMode = 'release-desc'
): FilmRecord[] {
  const copy = [...list];
  if (mode === 'release-desc') return sortFilmsByRelease(copy);
  if (mode === 'release-asc') return sortFilmsByRelease(copy).reverse();
  if (mode === 'title-asc') {
    return copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (mode === 'runtime-desc') {
    return copy.sort((a, b) => getRuntimeMinutes(b) - getRuntimeMinutes(a));
  }
  return copy.sort((a, b) => (b.voteAverage ?? 0) - (a.voteAverage ?? 0));
}

export const FILMS: FilmRecord[] = sortFilmsByRelease(filmsRaw as FilmRecord[]);

export const FEATURED_FILMS: FilmRecord[] = FILMS.filter(
  (film) => Boolean(film.featured) && Boolean(film.poster)
);

export function getFilmFacets(list: readonly FilmRecord[] = FILMS) {
  const decades = Array.from(
    new Set(list.map((film) => getDecadeLabel(film.year)))
  ).sort((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10));

  const genres = Array.from(
    new Set(list.flatMap((film) => film.genres ?? []))
  ).sort((a, b) => a.localeCompare(b));

  const languages = Array.from(
    new Set(
      list.map((film) => film.language).filter((v): v is string => Boolean(v))
    )
  ).sort((a, b) => getLanguageLabel(a).localeCompare(getLanguageLabel(b)));

  return { decades, genres, languages };
}
