import filmsRaw from '@/data/films.json';
import {
  getFilmFacets as computeFilmFacets,
  sortFilmsByRelease,
  type FilmRecord,
} from '@/lib/film-utils';

export {
  LANGUAGE_LABELS,
  VERDICT_META,
  getDecadeLabel,
  getLanguageLabel,
  getPersonalReview,
  slugifyFilm,
  sortFilms,
  sortFilmsByRelease,
  type FilmRecord,
  type FilmSortMode,
  type FilmVerdict,
  type MediaType,
} from '@/lib/film-utils';

export const FILMS: FilmRecord[] = sortFilmsByRelease(filmsRaw as FilmRecord[]);

export const FEATURED_FILMS: FilmRecord[] = FILMS.filter(
  (film) => Boolean(film.poster) && film.verdict === 'standout'
);

export function getFilmFacets(list: readonly FilmRecord[] = FILMS) {
  return computeFilmFacets(list);
}
