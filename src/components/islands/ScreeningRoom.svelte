<script lang="ts">
  import {
    getDecadeLabel,
    getLanguageLabel,
    sortFilms,
    type FilmRecord,
    type FilmSortMode,
  } from '@/lib/films';
  import { getFoley } from '@/lib/foley';

  interface Props {
    films: FilmRecord[];
    decades: string[];
    genres: string[];
    languages: Array<{ code: string; label: string; count: number }>;
  }

  let { films, decades, genres, languages }: Props = $props();

  type ScopeMode = 'all' | 'featured' | 'movie' | 'tv';
  type ViewDensity = 'large' | 'small' | 'ledger';

  const PAGE_STEP = 48;

  let scope = $state<ScopeMode>('all');
  let selectedDecade = $state<string>('all');
  let selectedGenre = $state<string>('all');
  let selectedLanguage = $state<string>('all');
  let sortMode = $state<FilmSortMode>('release-desc');
  let density = $state<ViewDensity>('large');
  let query = $state('');
  let visibleLimit = $state(PAGE_STEP);
  let activeSlug = $state<string | null>(null);

  const featuredCount = $derived(films.filter((f) => f.featured).length);
  const movieCount = $derived(
    films.filter((f) => f.mediaType === 'movie').length
  );
  const seriesCount = $derived(
    films.filter((f) => f.mediaType === 'tv').length
  );

  const normalizedQuery = $derived(query.trim().toLowerCase());

  const filteredFilms = $derived.by(() => {
    const base = films.filter((film) => {
      if (scope === 'featured' && !film.featured) return false;
      if (scope === 'movie' && film.mediaType !== 'movie') return false;
      if (scope === 'tv' && film.mediaType !== 'tv') return false;
      if (
        selectedDecade !== 'all' &&
        getDecadeLabel(film.year) !== selectedDecade
      ) {
        return false;
      }
      if (
        selectedGenre !== 'all' &&
        !(film.genres ?? []).includes(selectedGenre)
      ) {
        return false;
      }
      if (
        selectedLanguage !== 'all' &&
        (film.language ?? '') !== selectedLanguage
      ) {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          film.title,
          String(film.year),
          film.director ?? '',
          ...(film.cast ?? []),
          ...(film.genres ?? []),
          getLanguageLabel(film.language),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
    return sortFilms(base, sortMode);
  });

  const hasActiveFilter = $derived(
    scope !== 'all' ||
      selectedDecade !== 'all' ||
      selectedGenre !== 'all' ||
      selectedLanguage !== 'all' ||
      sortMode !== 'release-desc' ||
      normalizedQuery.length > 0
  );

  const displayedFilms = $derived(filteredFilms.slice(0, visibleLimit));

  const remainingCount = $derived(
    Math.max(0, filteredFilms.length - displayedFilms.length)
  );

  const activeIndex = $derived(
    activeSlug
      ? filteredFilms.findIndex((film) => film.slug === activeSlug)
      : -1
  );

  const activeFilm = $derived(
    activeIndex >= 0 ? filteredFilms[activeIndex] : null
  );

  function setScope(next: ScopeMode) {
    getFoley().detent(1.02);
    scope = next;
    visibleLimit = PAGE_STEP;
  }

  function setDensity(next: ViewDensity) {
    getFoley().tick();
    density = next;
  }

  function resetAll() {
    getFoley().detent(0.94);
    scope = 'all';
    selectedDecade = 'all';
    selectedGenre = 'all';
    selectedLanguage = 'all';
    sortMode = 'release-desc';
    query = '';
    visibleLimit = PAGE_STEP;
  }

  function openPass(slug: string) {
    getFoley().detent(1.04);
    activeSlug = slug;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
    }
  }

  function closePass() {
    if (!activeSlug) return;
    getFoley().tick();
    activeSlug = null;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  function stepPass(delta: number) {
    if (filteredFilms.length <= 1 || activeIndex < 0) return;
    getFoley().tick();
    const nextIdx =
      (activeIndex + delta + filteredFilms.length) % filteredFilms.length;
    activeSlug = filteredFilms[nextIdx].slug;
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (!activeSlug) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closePass();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepPass(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepPass(-1);
    }
  }

  function loadMore() {
    getFoley().tick();
    visibleLimit += PAGE_STEP;
  }

  function showAll() {
    getFoley().detent(1.02);
    visibleLimit = filteredFilms.length;
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="watch-root">
  <!-- Anodized Carbon Projection Control Deck -->
  <section class="watch-deck" aria-label="Filter and sort watched archive">
    <div class="watch-deck-top">
      <div class="watch-status" role="status" aria-live="polite">
        <span
          class="watch-led"
          class:is-filtered={hasActiveFilter}
          aria-hidden="true"
        ></span>
        <span>
          PROJECTION LOG // {String(filteredFilms.length).padStart(3, '0')} OF {films.length}
          TITLES
        </span>
      </div>

      <!-- Density & Ledger Switch -->
      <div class="density-switch" role="group" aria-label="View layout density">
        <button
          type="button"
          class="density-btn"
          class:is-active={density === 'large'}
          aria-pressed={density === 'large'}
          onclick={() => setDensity('large')}
        >
          LARGE
        </button>
        <button
          type="button"
          class="density-btn"
          class:is-active={density === 'small'}
          aria-pressed={density === 'small'}
          onclick={() => setDensity('small')}
        >
          COMPACT
        </button>
        <button
          type="button"
          class="density-btn"
          class:is-active={density === 'ledger'}
          aria-pressed={density === 'ledger'}
          onclick={() => setDensity('ledger')}
        >
          LEDGER
        </button>
      </div>
    </div>

    <!-- Curated Scope Switches -->
    <div class="scope-row" role="tablist" aria-label="Filter archive scope">
      <button
        type="button"
        role="tab"
        class="scope-pill"
        class:is-active={scope === 'all'}
        aria-selected={scope === 'all'}
        onclick={() => setScope('all')}
      >
        <span>All Titles</span>
        <em>{films.length}</em>
      </button>
      <button
        type="button"
        role="tab"
        class="scope-pill is-featured"
        class:is-active={scope === 'featured'}
        aria-selected={scope === 'featured'}
        onclick={() => setScope('featured')}
      >
        <span>Curated Favorites</span>
        <em>{featuredCount}</em>
      </button>
      <button
        type="button"
        role="tab"
        class="scope-pill"
        class:is-active={scope === 'movie'}
        aria-selected={scope === 'movie'}
        onclick={() => setScope('movie')}
      >
        <span>Films</span>
        <em>{movieCount}</em>
      </button>
      <button
        type="button"
        role="tab"
        class="scope-pill"
        class:is-active={scope === 'tv'}
        aria-selected={scope === 'tv'}
        onclick={() => setScope('tv')}
      >
        <span>Series</span>
        <em>{seriesCount}</em>
      </button>
    </div>

    <!-- Search + Multi-Facet Selectors -->
    <div class="watch-filters-grid">
      <label class="watch-field watch-search-field">
        <span class="watch-field-label">SEARCH</span>
        <input
          type="search"
          class="watch-input"
          placeholder="Title, director, cast, year..."
          bind:value={query}
          oninput={() => (visibleLimit = PAGE_STEP)}
        />
      </label>

      <label class="watch-field">
        <span class="watch-field-label">DECADE</span>
        <select
          class="watch-select"
          bind:value={selectedDecade}
          onchange={() => {
            getFoley().tick();
            visibleLimit = PAGE_STEP;
          }}
        >
          <option value="all">All Decades</option>
          {#each decades as dec (dec)}
            <option value={dec}>{dec}</option>
          {/each}
        </select>
      </label>

      <label class="watch-field">
        <span class="watch-field-label">GENRE</span>
        <select
          class="watch-select"
          bind:value={selectedGenre}
          onchange={() => {
            getFoley().tick();
            visibleLimit = PAGE_STEP;
          }}
        >
          <option value="all">All Genres</option>
          {#each genres as genre (genre)}
            <option value={genre}>{genre}</option>
          {/each}
        </select>
      </label>

      <label class="watch-field">
        <span class="watch-field-label">LANGUAGE</span>
        <select
          class="watch-select"
          bind:value={selectedLanguage}
          onchange={() => {
            getFoley().tick();
            visibleLimit = PAGE_STEP;
          }}
        >
          <option value="all">All Languages</option>
          {#each languages as lang (lang.code)}
            <option value={lang.code}>{lang.label} ({lang.count})</option>
          {/each}
        </select>
      </label>

      <label class="watch-field">
        <span class="watch-field-label">SORT BY</span>
        <select
          class="watch-select"
          bind:value={sortMode}
          onchange={() => getFoley().tick()}
        >
          <option value="release-desc">Release Date (Newest)</option>
          <option value="release-asc">Release Date (Oldest)</option>
          <option value="title-asc">Title (A to Z)</option>
          <option value="runtime-desc">Longest Runtime</option>
          <option value="rating-desc">TMDB Rating</option>
        </select>
      </label>
    </div>

    {#if hasActiveFilter}
      <div class="active-filter-bar">
        <span class="active-filter-hint">
          ACTIVE FILTERS APPLIED · SHOWING {filteredFilms.length} RESULTS
        </span>
        <button type="button" class="watch-reset-btn" onclick={resetAll}>
          RESET FILTERS
        </button>
      </div>
    {/if}
  </section>

  <!-- Archive Output: Darkroom Film Bezel Grid OR Swiss Index Ledger -->
  {#if filteredFilms.length === 0}
    <div class="watch-empty">
      <p>No films or series match the current filter combination.</p>
      <button type="button" class="watch-reset-btn" onclick={resetAll}>
        RESET SCREENING ROOM
      </button>
    </div>
  {:else if density === 'ledger'}
    <div class="watch-ledger-wrap">
      <div class="watch-ledger-head" aria-hidden="true">
        <span>NO.</span>
        <span>TITLE &amp; DIRECTOR</span>
        <span>GENRES</span>
        <span>LANG</span>
        <span>RUN</span>
        <span>YEAR</span>
      </div>
      <div class="watch-ledger-body">
        {#each displayedFilms as film, idx (film.slug)}
          <button
            type="button"
            class="watch-ledger-row"
            onclick={() => openPass(film.slug)}
          >
            <span class="wl-idx">{String(idx + 1).padStart(3, '0')}</span>
            <span class="wl-main">
              <strong>
                {film.title}
                {#if film.featured}
                  <i class="wl-fav-dot" title="Curated favorite"></i>
                {/if}
                {#if film.mediaType === 'tv'}
                  <em class="wl-series-tag">SERIES</em>
                {/if}
              </strong>
              <small>{film.director ?? 'Catalog entry'}</small>
            </span>
            <span class="wl-genres">
              {(film.genres ?? []).slice(0, 2).join(' · ') || 'Feature'}
            </span>
            <span class="wl-lang">{getLanguageLabel(film.language)}</span>
            <span class="wl-run">{film.runtime ?? 'N/A'}</span>
            <span class="wl-year">{film.year}</span>
          </button>
        {/each}
      </div>
    </div>
  {:else}
    <div
      class="film-plates-grid"
      class:is-compact={density === 'small'}
      aria-label="Watched films and series archive"
    >
      {#each displayedFilms as film, idx (film.slug)}
        <article class="reel-plate" class:is-featured-plate={film.featured}>
          <button
            type="button"
            class="reel-plate-btn"
            onclick={() => openPass(film.slug)}
            aria-label={`Inspect ${film.title} (${film.year})`}
          >
            <span class="plate-edge-top" aria-hidden="true">
              <span class="plate-frame-num">
                {String(idx + 1).padStart(3, '0')}A
              </span>
              <span class="plate-badges">
                {#if film.mediaType === 'tv'}
                  <em class="plate-tag is-tv">TV</em>
                {/if}
                {#if film.featured}
                  <em class="plate-tag is-fav">FAV</em>
                {/if}
                <span>{film.year}</span>
              </span>
            </span>

            <span class="plate-poster-aperture">
              {#if film.poster}
                <img
                  src={film.poster}
                  alt={`${film.title} (${film.year}) poster`}
                  width="220"
                  height="330"
                  loading="lazy"
                  decoding="async"
                />
              {:else}
                <span class="plate-poster-fallback">{film.title}</span>
              {/if}
            </span>

            <span class="plate-meta-foot">
              <span class="plate-title">{film.title}</span>
              {#if density === 'large'}
                <span class="plate-sub">
                  {film.director ?? getLanguageLabel(film.language)}
                  {#if film.runtime}
                    · {film.runtime}
                  {/if}
                </span>
              {/if}
            </span>
          </button>
        </article>
      {/each}
    </div>
  {/if}

  <!-- Progressive Reveal Controls (Zero Upfront Network Thrashing) -->
  {#if remainingCount > 0}
    <div class="watch-pager">
      <span class="watch-pager-info">
        SHOWING {displayedFilms.length} OF {filteredFilms.length} MATCHING TITLES
      </span>
      <div class="watch-pager-actions">
        <button type="button" class="pager-btn is-primary" onclick={loadMore}>
          LOAD NEXT {Math.min(PAGE_STEP, remainingCount)}
        </button>
        <button type="button" class="pager-btn" onclick={showAll}>
          SHOW ALL {filteredFilms.length}
        </button>
      </div>
    </div>
  {/if}

  <!-- Solid Matte Screening Pass Inspector Modal -->
  {#if activeFilm}
    <div
      class="pass-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${activeFilm.title} screening pass`}
      tabindex="-1"
      onclick={(e) => {
        if (e.target === e.currentTarget) closePass();
      }}
      onkeydown={(e) => {
        if (e.key === 'Escape') closePass();
      }}
    >
      <div class="pass-card">
        <div class="pass-top-bar">
          <span class="pass-ticket-code">
            SCREENING PASS // {String(activeIndex + 1).padStart(3, '0')} OF {String(
              filteredFilms.length
            ).padStart(3, '0')}
          </span>
          <div class="pass-nav-controls">
            {#if filteredFilms.length > 1}
              <button
                type="button"
                class="pass-ctrl-btn"
                onclick={() => stepPass(-1)}
              >
                ← PREV
              </button>
              <button
                type="button"
                class="pass-ctrl-btn"
                onclick={() => stepPass(1)}
              >
                NEXT →
              </button>
            {/if}
            <button
              type="button"
              class="pass-ctrl-btn is-close"
              onclick={closePass}
            >
              ESC ×
            </button>
          </div>
        </div>

        <div class="pass-body">
          <div class="pass-poster-col">
            <div class="pass-poster-frame">
              {#if activeFilm.poster}
                <img
                  src={activeFilm.poster}
                  alt={`${activeFilm.title} (${activeFilm.year}) poster`}
                />
              {/if}
            </div>
            <div class="pass-quick-specs">
              <div>
                <span>RELEASE</span>
                <strong>{activeFilm.releaseDate ?? activeFilm.year}</strong>
              </div>
              <div>
                <span>LANGUAGE</span>
                <strong>{getLanguageLabel(activeFilm.language)}</strong>
              </div>
              {#if activeFilm.runtime}
                <div>
                  <span>RUNTIME</span>
                  <strong>{activeFilm.runtime}</strong>
                </div>
              {/if}
              {#if activeFilm.voteAverage}
                <div>
                  <span>TMDB SCORE</span>
                  <strong>{activeFilm.voteAverage.toFixed(1)} / 10</strong>
                </div>
              {/if}
            </div>
          </div>

          <div class="pass-info-col">
            <div class="pass-badges-row">
              <span class="pass-pill">
                {activeFilm.mediaType === 'tv' ? 'WEB SERIES' : 'FEATURE FILM'}
              </span>
              {#if activeFilm.featured}
                <span class="pass-pill is-fav">CURATED FAVORITE</span>
              {/if}
              {#if activeFilm.country}
                <span class="pass-pill">{activeFilm.country}</span>
              {/if}
            </div>

            <h2 class="pass-title">
              {activeFilm.title} <span>({activeFilm.year})</span>
            </h2>

            {#if activeFilm.tagline}
              <p class="pass-tagline">"{activeFilm.tagline}"</p>
            {/if}

            {#if activeFilm.director}
              <p class="pass-credit">
                <span>DIRECTED / CREATED BY</span>
                <strong>{activeFilm.director}</strong>
              </p>
            {/if}

            {#if activeFilm.cast && activeFilm.cast.length > 0}
              <p class="pass-credit">
                <span>FEATURING</span>
                <strong>{activeFilm.cast.join(' · ')}</strong>
              </p>
            {/if}

            {#if activeFilm.genres && activeFilm.genres.length > 0}
              <div class="pass-genres-row">
                {#each activeFilm.genres as g (g)}
                  <span>{g}</span>
                {/each}
              </div>
            {/if}

            {#if activeFilm.overview}
              <p class="pass-overview">{activeFilm.overview}</p>
            {/if}

            {#if activeFilm.note}
              <div class="pass-personal-note">
                <span>AKSHAY'S NOTE</span>
                <p>{activeFilm.note}</p>
              </div>
            {/if}

            <div class="pass-external-row">
              {#if activeFilm.imdbId}
                <a
                  href={`https://www.imdb.com/title/${activeFilm.imdbId}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="pass-ext-link is-primary"
                >
                  <span>IMDb Record ↗</span>
                </a>
              {/if}
              {#if activeFilm.tmdbId}
                <a
                  href={`https://www.themoviedb.org/${activeFilm.mediaType}/${activeFilm.tmdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="pass-ext-link"
                >
                  <span>TMDB Entry ↗</span>
                </a>
              {/if}
            </div>
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>
