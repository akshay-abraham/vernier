<script lang="ts">
  import { containModalFocus } from '@/lib/modal-focus';
  import { cubicOut } from 'svelte/easing';
  import { cardTransform } from '@/lib/card-motion';
  import { fade } from 'svelte/transition';
  import VernierSelect, {
    type SelectOption,
  } from '@/components/islands/VernierSelect.svelte';
  import {
    VERDICT_META,
    getDecadeLabel,
    getLanguageLabel,
    getPersonalReview,
    sortFilms,
    type FilmRecord,
    type FilmSortMode,
    type FilmVerdict,
  } from '@/lib/film-utils';
  import { getFoley } from '@/lib/foley';

  interface Props {
    films: FilmRecord[];
    decades: string[];
    genres: string[];
    languages: Array<{ code: string; label: string; count: number }>;
  }

  let { films, decades, genres, languages }: Props = $props();

  type FilterScope = 'all' | FilmVerdict | 'reviewed' | 'tv';
  type ViewLayout = 'grid' | 'compact' | 'list';

  // LCM(2, 3, 4, 5, 6) = 60 ensures symmetrical complete rows across every breakpoint
  const PAGE_STEP = 60;

  let scope = $state<FilterScope>('all');
  let selectedDecade = $state<string>('all');
  let selectedGenre = $state<string>('all');
  let selectedLanguage = $state<string>('all');
  let sortMode = $state<FilmSortMode>('release-desc');
  let layout = $state<ViewLayout>('grid');
  let query = $state('');
  let visibleLimit = $state(PAGE_STEP);
  let activeSlug = $state<string | null>(null);
  let openMenu = $state<string>('');

  const decadeOptions = $derived<SelectOption[]>([
    { value: 'all', label: 'All Decades' },
    ...decades.map((dec) => ({ value: dec, label: dec })),
  ]);

  const genreOptions = $derived<SelectOption[]>([
    { value: 'all', label: 'All Genres' },
    ...genres.map((genre) => ({ value: genre, label: genre })),
  ]);

  const languageOptions = $derived<SelectOption[]>([
    { value: 'all', label: 'All Languages' },
    ...languages.map((lang) => ({
      value: lang.code,
      label: lang.label,
      meta: String(lang.count),
    })),
  ]);

  const sortOptions: SelectOption[] = [
    { value: 'release-desc', label: 'Newest First' },
    { value: 'release-asc', label: 'Oldest First' },
    { value: 'verdict-desc', label: 'By Verdict' },
    { value: 'title-asc', label: 'Title (A to Z)' },
  ];

  const standoutCount = $derived(
    films.filter((f) => f.verdict === 'standout').length
  );
  const worthCount = $derived(
    films.filter((f) => f.verdict === 'worth').length
  );
  const passCount = $derived(films.filter((f) => f.verdict === 'pass').length);
  const reviewedCount = $derived(
    films.filter((f) => Boolean(getPersonalReview(f))).length
  );
  const seriesCount = $derived(
    films.filter((f) => f.mediaType === 'tv').length
  );

  const normalizedQuery = $derived(query.trim().toLowerCase());

  const filteredFilms = $derived.by(() => {
    const base = films.filter((film) => {
      if (scope === 'standout' && film.verdict !== 'standout') return false;
      if (scope === 'worth' && film.verdict !== 'worth') return false;
      if (scope === 'pass' && film.verdict !== 'pass') return false;
      if (scope === 'reviewed' && !getPersonalReview(film)) return false;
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
  const activeReview = $derived(
    activeFilm ? getPersonalReview(activeFilm) : undefined
  );

  function setScope(next: FilterScope) {
    getFoley().verdict(next);
    scope = next;
    visibleLimit = PAGE_STEP;
  }

  function setLayout(next: ViewLayout) {
    const scale = next === 'grid' ? 0.96 : next === 'compact' ? 1.04 : 1.12;
    getFoley().tick(scale);
    layout = next;
  }

  function resetAll() {
    getFoley().confirm();
    scope = 'all';
    selectedDecade = 'all';
    selectedGenre = 'all';
    selectedLanguage = 'all';
    sortMode = 'release-desc';
    query = '';
    visibleLimit = PAGE_STEP;
  }

  function portalToBody(node: HTMLElement) {
    if (typeof document !== 'undefined') {
      document.body.appendChild(node);
    }
    const restoreFocus = containModalFocus(node);
    return {
      destroy() {
        restoreFocus();
        node.remove();
      },
    };
  }

  $effect(() => {
    if (typeof document === 'undefined') return;
    if (activeSlug) {
      document.documentElement.dataset.vernierModalOpen = 'true';
      document.body.style.overflow = 'hidden';
    } else {
      delete document.documentElement.dataset.vernierModalOpen;
      document.body.style.overflow = '';
    }
    return () => {
      delete document.documentElement.dataset.vernierModalOpen;
      document.body.style.overflow = '';
    };
  });

  let origin: HTMLElement | null = null;
  function sheetMotion(node: HTMLElement, options: { duration: number }) {
    const transform = cardTransform(origin, node);
    return {
      duration: transform ? options.duration : 150,
      easing: cubicOut,
      css: (t: number) =>
        transform ? `transform: ${transform(t)}` : `opacity: ${t}`,
    };
  }

  function openDetail(slug: string, trigger: HTMLElement) {
    origin = trigger.querySelector<HTMLElement>('.sr-poster-wrap') ?? trigger;
    getFoley().drawer(true);
    activeSlug = slug;
  }

  function closeDetail() {
    if (!activeSlug) return;
    getFoley().drawer(false);
    activeSlug = null;
  }

  function stepDetail(delta: number) {
    if (filteredFilms.length <= 1 || activeIndex < 0) return;
    getFoley().tick(delta > 0 ? 1.08 : 0.92);
    const nextIdx =
      (activeIndex + delta + filteredFilms.length) % filteredFilms.length;
    const nextSlug = filteredFilms[nextIdx].slug;
    origin = document.querySelector<HTMLElement>(
      `[data-film-card="${CSS.escape(nextSlug)}"]`
    );
    activeSlug = nextSlug;
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && openMenu) {
      e.preventDefault();
      openMenu = '';
      return;
    }
    if (!activeSlug) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeDetail();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepDetail(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepDetail(-1);
    }
  }

  function handleWindowClick() {
    if (openMenu) openMenu = '';
  }
</script>

{#snippet externalIcon()}
  <svg
    width="13"
    height="13"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M3 13 13 3M4 3h9v9" />
  </svg>
{/snippet}

<svelte:window onkeydown={handleWindowKeydown} onclick={handleWindowClick} />

<div class="sr-root">
  <!-- Clean Architectural Filter Bar (Solid Archival Paper) -->
  <section class="sr-toolbar" aria-label="Filter and sort watched archive">
    <div class="sr-toolbar-top">
      <!-- 3-Tier Personal Certification + Scope Filters -->
      <div class="sr-scope-pills" role="tablist" aria-label="Filter by verdict">
        <button
          type="button"
          role="tab"
          class="sr-pill"
          class:is-active={scope === 'all'}
          aria-selected={scope === 'all'}
          onclick={() => setScope('all')}
        >
          <span class="sr-pill-label">All</span>
          <em class="sr-pill-count">{films.length}</em>
        </button>

        <button
          type="button"
          role="tab"
          class="sr-pill is-standout"
          class:is-active={scope === 'standout'}
          aria-selected={scope === 'standout'}
          onclick={() => setScope('standout')}
          title={VERDICT_META.standout.description}
        >
          <svg
            class="verdict-svg"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M12 1.8 14.9 9.1 22.2 12 14.9 14.9 12 22.2 9.1 14.9 1.8 12 9.1 9.1 12 1.8Z"
            />
          </svg>
          <span class="sr-pill-label">Standout</span>
          <em class="sr-pill-count">{standoutCount}</em>
        </button>

        <button
          type="button"
          role="tab"
          class="sr-pill is-worth"
          class:is-active={scope === 'worth'}
          aria-selected={scope === 'worth'}
          onclick={() => setScope('worth')}
          title={VERDICT_META.worth.description}
        >
          <svg
            class="verdict-svg"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="m8.5 12.4 2.4 2.4 4.8-5.2" />
          </svg>
          <span class="sr-pill-label">Worth It</span>
          <em class="sr-pill-count">{worthCount}</em>
        </button>

        <button
          type="button"
          role="tab"
          class="sr-pill is-pass"
          class:is-active={scope === 'pass'}
          aria-selected={scope === 'pass'}
          onclick={() => setScope('pass')}
          title={VERDICT_META.pass.description}
        >
          <svg
            class="verdict-svg"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="m6.2 6.2 11.6 11.6" />
          </svg>
          <span class="sr-pill-label">Pass</span>
          <em class="sr-pill-count">{passCount}</em>
        </button>

        {#if reviewedCount > 0}
          <button
            type="button"
            role="tab"
            class="sr-pill"
            class:is-active={scope === 'reviewed'}
            aria-selected={scope === 'reviewed'}
            onclick={() => setScope('reviewed')}
          >
            <span class="sr-pill-label">Reviews</span>
            <em class="sr-pill-count">{reviewedCount}</em>
          </button>
        {/if}

        <button
          type="button"
          role="tab"
          class="sr-pill"
          class:is-active={scope === 'tv'}
          aria-selected={scope === 'tv'}
          onclick={() => setScope('tv')}
        >
          <span class="sr-pill-label">Series</span>
          <em class="sr-pill-count">{seriesCount}</em>
        </button>
      </div>

      <!-- Clean Layout Switch -->
      <div class="sr-layout-switch" role="group" aria-label="Layout view">
        <button
          type="button"
          class="sr-layout-btn"
          class:is-active={layout === 'grid'}
          aria-pressed={layout === 'grid'}
          onclick={() => setLayout('grid')}
        >
          Grid
        </button>
        <button
          type="button"
          class="sr-layout-btn"
          class:is-active={layout === 'compact'}
          aria-pressed={layout === 'compact'}
          onclick={() => setLayout('compact')}
        >
          Compact
        </button>
        <button
          type="button"
          class="sr-layout-btn"
          class:is-active={layout === 'list'}
          aria-pressed={layout === 'list'}
          onclick={() => setLayout('list')}
        >
          List
        </button>
      </div>
    </div>

    <!-- Search & Facet Controls -->
    <div class="sr-controls-row">
      <label class="sr-search-box">
        <span class="sr-only">Search titles, directors, cast</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.8-3.8" />
        </svg>
        <input
          type="search"
          class="sr-search-input"
          placeholder="Search title, director, cast..."
          bind:value={query}
          oninput={() => (visibleLimit = PAGE_STEP)}
        />
      </label>

      <div class="sr-selects">
        <VernierSelect
          id="decade"
          ariaLabel="Filter by decade"
          value={selectedDecade}
          options={decadeOptions}
          isOpen={openMenu === 'decade'}
          onToggle={(next) => (openMenu = next)}
          onSelect={(val) => {
            selectedDecade = val;
            visibleLimit = PAGE_STEP;
            openMenu = '';
          }}
        />

        <VernierSelect
          id="genre"
          ariaLabel="Filter by genre"
          value={selectedGenre}
          options={genreOptions}
          isOpen={openMenu === 'genre'}
          onToggle={(next) => (openMenu = next)}
          onSelect={(val) => {
            selectedGenre = val;
            visibleLimit = PAGE_STEP;
            openMenu = '';
          }}
        />

        <VernierSelect
          id="language"
          ariaLabel="Filter by language"
          value={selectedLanguage}
          options={languageOptions}
          isOpen={openMenu === 'language'}
          onToggle={(next) => (openMenu = next)}
          onSelect={(val) => {
            selectedLanguage = val;
            visibleLimit = PAGE_STEP;
            openMenu = '';
          }}
        />

        <VernierSelect
          id="sort"
          ariaLabel="Sort titles"
          value={sortMode}
          defaultValue="release-desc"
          align="right"
          options={sortOptions}
          isOpen={openMenu === 'sort'}
          onToggle={(next) => (openMenu = next)}
          onSelect={(val) => {
            sortMode = val as FilmSortMode;
            openMenu = '';
          }}
        />
      </div>
    </div>

    {#if hasActiveFilter}
      <div class="sr-active-row">
        <span class="sr-count-note">
          Showing {filteredFilms.length} of {films.length} titles
        </span>
        <button type="button" class="sr-clear-btn" onclick={resetAll}>
          Reset filters
        </button>
      </div>
    {/if}
  </section>

  <!-- Main Screening Output -->
  {#if filteredFilms.length === 0}
    <div class="sr-empty">
      <p>No titles match your current filters.</p>
      <button type="button" class="sr-clear-btn" onclick={resetAll}>
        Show all titles
      </button>
    </div>
  {:else if layout === 'list'}
    <div class="sr-list-wrap">
      {#each displayedFilms as film (film.slug)}
        {@const review = getPersonalReview(film)}
        <button
          type="button"
          class="sr-list-row"
          class:is-standout-row={film.verdict === 'standout'}
          data-film-card={film.slug}
          onclick={(event) => openDetail(film.slug, event.currentTarget)}
        >
          <span class="sr-list-verdict">
            <span class="sr-only">
              {film.verdict ? VERDICT_META[film.verdict].label : 'Logged'}
            </span>
            {#if film.verdict === 'standout'}
              <span class="verdict-badge is-standout" title="Standout">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path
                    d="M12 1.8 14.9 9.1 22.2 12 14.9 14.9 12 22.2 9.1 14.9 1.8 12 9.1 9.1 12 1.8Z"
                  />
                </svg>
              </span>
            {:else if film.verdict === 'worth'}
              <span class="verdict-badge is-worth" title="Worth Watching">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
            {:else if film.verdict === 'pass'}
              <span class="verdict-badge is-pass" title="Pass">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.6"
                  stroke-linecap="round"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </span>
            {:else}
              <span class="verdict-badge is-neutral" aria-hidden="true"></span>
            {/if}
          </span>

          <span class="sr-list-main">
            <strong>
              {film.title}
              {#if film.mediaType === 'tv'}
                <em class="sr-series-chip">Series</em>
              {/if}
              {#if review}
                <em class="sr-review-chip">Reviewed</em>
              {/if}
            </strong>
            <small>{film.director ?? getLanguageLabel(film.language)}</small>
          </span>

          <span class="sr-list-lang">{getLanguageLabel(film.language)}</span>
          <span class="sr-list-year">{film.year}</span>
        </button>
      {/each}
    </div>
  {:else}
    <div
      class="sr-poster-grid"
      class:is-compact={layout === 'compact'}
      aria-label="Watched films and series"
    >
      {#each displayedFilms as film (film.slug)}
        {@const review = getPersonalReview(film)}
        <article
          class="sr-card"
          class:is-standout={film.verdict === 'standout'}
          class:is-worth={film.verdict === 'worth'}
          class:is-pass={film.verdict === 'pass'}
        >
          <button
            type="button"
            class="sr-card-trigger"
            onclick={(event) => openDetail(film.slug, event.currentTarget)}
            aria-label={`Inspect ${film.title} (${film.year})`}
          >
            <span class="sr-poster-wrap" data-film-card={film.slug}>
              {#if film.poster}
                <img
                  src={film.poster}
                  alt={`${film.title} (${film.year})`}
                  width="240"
                  height="360"
                  loading="lazy"
                  decoding="async"
                />
              {:else}
                <span class="sr-poster-empty">{film.title}</span>
              {/if}

              <!-- Distinct 3-Tier Personal Certification Crest -->
              {#if film.verdict === 'standout'}
                <span
                  class="sr-crest is-standout"
                  title={`Standout: ${VERDICT_META.standout.description}`}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 1.8 14.9 9.1 22.2 12 14.9 14.9 12 22.2 9.1 14.9 1.8 12 9.1 9.1 12 1.8Z"
                    />
                  </svg>
                </span>
              {:else if film.verdict === 'worth'}
                <span
                  class="sr-crest is-worth"
                  title={`Worth Watching: ${VERDICT_META.worth.description}`}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
              {:else if film.verdict === 'pass'}
                <span
                  class="sr-crest is-pass"
                  title={`Pass: ${VERDICT_META.pass.description}`}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.6"
                    stroke-linecap="round"
                    aria-hidden="true"
                  >
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </span>
              {/if}

              {#if review}
                <span class="sr-note-flag" title="Includes personal review">
                  Review
                </span>
              {/if}
            </span>

            <span class="sr-card-meta">
              <span class="sr-card-title">{film.title}</span>
              <span class="sr-card-sub">
                <span>{film.year}</span>
                {#if layout === 'grid'}
                  <span aria-hidden="true">·</span>
                  <span>{getLanguageLabel(film.language)}</span>
                {/if}
                {#if film.mediaType === 'tv'}
                  <span aria-hidden="true">·</span>
                  <span class="sr-sub-series">Series</span>
                {/if}
              </span>
            </span>
          </button>
        </article>
      {/each}
    </div>
  {/if}

  {#if remainingCount > 0}
    <div class="sr-pager">
      <span>Showing {displayedFilms.length} of {filteredFilms.length}</span>
      <div class="sr-pager-btns">
        <button
          type="button"
          class="sr-page-btn is-primary"
          onclick={() => {
            getFoley().tick();
            visibleLimit += PAGE_STEP;
          }}
        >
          Load more ({Math.min(PAGE_STEP, remainingCount)})
        </button>
        <button
          type="button"
          class="sr-page-btn"
          onclick={() => {
            getFoley().detent(1.02);
            visibleLimit = filteredFilms.length;
          }}
        >
          Show all
        </button>
      </div>
    </div>
  {/if}

  <!-- Modern Archival Film Detail Modal (Zero Runtime, Zero TMDB Score, Full Review Space) -->
  {#if activeFilm}
    <div
      use:portalToBody
      class="fm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${activeFilm.title} details`}
      tabindex="-1"
      transition:fade={{ duration: 190, easing: cubicOut }}
      onclick={(e) => {
        if (e.target === e.currentTarget) closeDetail();
      }}
    >
      <div
        class="fm-sheet"
        in:sheetMotion={{ duration: 260 }}
        out:sheetMotion={{ duration: 175 }}
      >
        <header class="fm-header">
          <span class="fm-counter">
            {String(activeIndex + 1).padStart(2, '0')} / {String(
              filteredFilms.length
            ).padStart(2, '0')}
          </span>

          <div class="fm-nav-pill">
            {#if filteredFilms.length > 1}
              <button
                type="button"
                class="fm-nav-btn"
                onclick={() => stepDetail(-1)}
                aria-label="Previous title"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                class="fm-nav-btn"
                onclick={() => stepDetail(1)}
                aria-label="Next title"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
              <span class="fm-pill-sep" aria-hidden="true"></span>
            {/if}
            <button
              type="button"
              class="fm-nav-btn is-close"
              onclick={closeDetail}
              aria-label="Close details"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.3"
                stroke-linecap="round"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </header>

        {#key activeFilm.slug}
          <div class="fm-body" in:fade={{ duration: 180, easing: cubicOut }}>
            <div class="fm-poster-col">
              <div
                class="fm-poster-frame"
                class:is-standout={activeFilm.verdict === 'standout'}
              >
                {#if activeFilm.poster}
                  <img
                    src={activeFilm.poster}
                    alt={`${activeFilm.title} (${activeFilm.year})`}
                  />
                {/if}
              </div>

              <div class="fm-meta-pair">
                <div>
                  <span>YEAR</span>
                  <strong>{activeFilm.year}</strong>
                </div>
                <div>
                  <span>LANGUAGE</span>
                  <strong>{getLanguageLabel(activeFilm.language)}</strong>
                </div>
              </div>
            </div>

            <div class="fm-content-col">
              <div class="fm-badges">
                {#if activeFilm.verdict}
                  <span class={`fm-verdict-pill is-${activeFilm.verdict}`}>
                    {#if activeFilm.verdict === 'standout'}
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          d="M12 1.8 14.9 9.1 22.2 12 14.9 14.9 12 22.2 9.1 14.9 1.8 12 9.1 9.1 12 1.8Z"
                        />
                      </svg>
                    {:else if activeFilm.verdict === 'worth'}
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m5 12.5 4.5 4.5L19 7.5" />
                      </svg>
                    {:else}
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.6"
                        stroke-linecap="round"
                        aria-hidden="true"
                      >
                        <path d="m6 6 12 12M18 6 6 18" />
                      </svg>
                    {/if}
                    <span>{VERDICT_META[activeFilm.verdict].label}</span>
                  </span>
                {/if}
                <span class="fm-type-pill">
                  {activeFilm.mediaType === 'tv' ? 'Series' : 'Film'}
                </span>
                {#if activeFilm.country}
                  <span class="fm-type-pill">{activeFilm.country}</span>
                {/if}
              </div>

              <h2 class="fm-title">
                {activeFilm.title}
              </h2>

              {#if activeFilm.tagline}
                <p class="fm-tagline">{activeFilm.tagline}</p>
              {/if}

              <!-- Dedicated Personal Review Space -->
              {#if activeReview}
                <section class="fm-review-box" aria-label="Personal review">
                  <div class="fm-review-head">
                    <span>AKSHAY'S REVIEW</span>
                    {#if activeFilm.letterboxdUrl}
                      <a
                        href={activeFilm.letterboxdUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Letterboxd ↗
                      </a>
                    {/if}
                  </div>
                  <p class="fm-review-text">{activeReview}</p>
                </section>
              {/if}

              {#if activeFilm.director}
                <div class="fm-credit-line">
                  <span>DIRECTED BY</span>
                  <strong>{activeFilm.director}</strong>
                </div>
              {/if}

              {#if activeFilm.cast && activeFilm.cast.length > 0}
                <div class="fm-credit-line">
                  <span>CAST</span>
                  <strong>{activeFilm.cast.join(', ')}</strong>
                </div>
              {/if}

              {#if activeFilm.genres && activeFilm.genres.length > 0}
                <div class="fm-genres">
                  {#each activeFilm.genres as genre (genre)}
                    <span>{genre}</span>
                  {/each}
                </div>
              {/if}

              {#if activeFilm.overview}
                <p class="fm-overview">{activeFilm.overview}</p>
              {/if}

              <div class="fm-actions">
                {#if activeFilm.imdbId}
                  <a
                    href={`https://www.imdb.com/title/${activeFilm.imdbId}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="fm-ext-btn"
                    aria-label={`View ${activeFilm.title} on IMDb`}
                  >
                    <img src="/imdb.svg" alt="" width="36" height="18" />
                    {@render externalIcon()}
                  </a>
                {/if}
                {#if activeFilm.tmdbId}
                  <a
                    href={`https://www.themoviedb.org/${activeFilm.mediaType}/${activeFilm.tmdbId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="fm-ext-btn"
                    aria-label={`View ${activeFilm.title} on TMDB`}
                  >
                    <img src="/tmdb.svg" alt="" width="62" height="8" />
                    {@render externalIcon()}
                  </a>
                {/if}
                {#if activeFilm.letterboxdUrl}
                  <a
                    href={activeFilm.letterboxdUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="fm-ext-btn"
                  >
                    <span>Letterboxd Review</span>
                    {@render externalIcon()}
                  </a>
                {/if}
              </div>
            </div>
          </div>
        {/key}
      </div>
    </div>
  {/if}
</div>
