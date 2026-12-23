import { getFoley } from '@/lib/foley';

let vfAbort: AbortController | null = null;
let vfShutterTimer: number | null = null;

export function bootJourneyViewfinder(): void {
  if (typeof window === 'undefined') return;

  if (vfAbort) {
    vfAbort.abort();
    vfAbort = null;
  }
  if (vfShutterTimer) {
    window.clearTimeout(vfShutterTimer);
    vfShutterTimer = null;
  }

  const chapters = Array.from(
    document.querySelectorAll<HTMLElement>('[data-vf-chapter]')
  );
  const slides = Array.from(
    document.querySelectorAll<HTMLElement>('[data-vf-slide]')
  );
  const thumbs = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-vf-thumb]')
  );
  const mobDots = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-vf-dot]')
  );
  const chassisWrap = document.querySelector<HTMLElement>('.vf-chassis-wrap');
  const aperture = document.getElementById('vfAperture');
  const frameHud = document.getElementById('vfFrameHud');
  const dateHud = document.getElementById('vfDateHud');
  const capWrap = document.querySelector<HTMLElement>('.vf-caption-copy');
  const capTag = document.getElementById('vfCaptionTag');
  const capTitle = document.getElementById('vfCaptionTitle');

  if (chapters.length === 0 || slides.length === 0) return;

  const controller = new AbortController();
  const { signal } = controller;
  vfAbort = controller;

  const foley = getFoley();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Give the last page the same reading time as an intermediate frame.
  // Both sticky elements reach the end of their containing block together.
  const stacked = () =>
    window.innerWidth <= 980 &&
    !(window.innerWidth >= 640 && window.innerHeight <= 500);
  const last = chapters[chapters.length - 1];
  const stage = last.closest<HTMLElement>('.vf-stage-grid');
  if (stage && chassisWrap && !reduced) {
    const measure = () => {
      const mobile = stacked();
      const top = parseFloat(getComputedStyle(chassisWrap).top) || 0;
      const view = chassisWrap.offsetHeight;
      const card = last.offsetHeight;
      const offset = mobile
        ? view + 14
        : Math.max(
            0,
            Math.min(view - card, window.innerHeight * 0.42 - top - card / 2)
          );
      const fits =
        getComputedStyle(chassisWrap).position === 'sticky' &&
        top + offset + card <= window.innerHeight - 8;
      stage.toggleAttribute('data-hold', fits);
      stage.style.setProperty('--last-top', top + offset + 'px');
      stage.style.setProperty(
        '--last-tail',
        Math.max(0, view - offset - card) + 'px'
      );
      stage.style.setProperty(
        '--viewer-tail',
        Math.max(0, offset + card - view) + 'px'
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(last);
    observer.observe(chassisWrap);
    window.addEventListener('resize', measure, { signal });
    signal.addEventListener('abort', () => observer.disconnect(), {
      once: true,
    });
    measure();
  }
  let activeIndex = Math.max(
    0,
    slides.findIndex((s) => s.getAttribute('data-active') === 'true')
  );
  if (aperture) aperture.dataset.activeIndex = String(activeIndex);
  let programmaticLockUntil = 0;

  const setFrame = (nextIdx: number, source: 'control' | 'scroll' | 'sync') => {
    const clamped = (nextIdx + slides.length) % slides.length;
    if (clamped === activeIndex) return;

    const reverse =
      source === 'scroll'
        ? clamped < activeIndex
        : (clamped - activeIndex + slides.length) % slides.length >
          slides.length / 2;
    activeIndex = clamped;
    if (aperture) aperture.dataset.activeIndex = String(activeIndex);

    chapters.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );
    slides.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );
    thumbs.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );
    mobDots.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );

    const activeSlide = slides[activeIndex];
    if (frameHud) {
      frameHud.textContent = `FRAME ${String(activeIndex + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    }
    if (dateHud) dateHud.textContent = activeSlide.dataset.date ?? '';

    if (capWrap && !reduced) {
      capWrap.classList.remove('is-shifting');
      void capWrap.offsetWidth;
      capWrap.classList.add('is-shifting');
      if (vfShutterTimer) window.clearTimeout(vfShutterTimer);
      vfShutterTimer = window.setTimeout(() => {
        capWrap.classList.remove('is-shifting');
      }, 260);
    }

    if (capTag) capTag.textContent = activeSlide.dataset.tag ?? '';
    if (capTitle) capTitle.textContent = activeSlide.dataset.title ?? '';

    if (source !== 'sync') {
      foley.shutterTick(activeIndex, source === 'scroll', reverse);
    }
  };

  const scrollChapterIntoView = (idx: number) => {
    const target = chapters[idx];
    if (!target) return;
    programmaticLockUntil = performance.now() + 700;
    const isMobile = stacked();
    if (isMobile && chassisWrap) {
      const style = getComputedStyle(chassisWrap);
      if (style.position !== 'sticky') return;
      const vfBottom = parseFloat(style.top) + chassisWrap.offsetHeight;
      const top =
        window.scrollY + target.getBoundingClientRect().top - vfBottom - 14;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: reduced ? 'auto' : 'smooth',
      });
    } else {
      target.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  };

  // Click chapter -> lock viewfinder frame
  chapters.forEach((ch, idx) => {
    ch.addEventListener(
      'click',
      (e) => {
        if ((e.target as HTMLElement).closest('a')) return;
        setFrame(idx, 'control');
      },
      { signal }
    );
  });

  // Click desktop contact-sheet thumbnail -> lock frame
  thumbs.forEach((thumb, idx) => {
    thumb.addEventListener(
      'click',
      () => {
        setFrame(idx, 'control');
      },
      { signal }
    );
  });

  // Click mobile 7-segment bar -> lock frame + align chapter beneath sticky top viewfinder
  mobDots.forEach((dot, idx) => {
    dot.addEventListener(
      'click',
      () => {
        setFrame(idx, 'control');
        scrollChapterIntoView(idx);
      },
      { signal }
    );
  });

  // Prev / Next viewfinder controls
  const prevBtn = document.getElementById('vfPrevBtn');
  const nextBtn = document.getElementById('vfNextBtn');
  prevBtn?.addEventListener(
    'click',
    () => {
      const targetIdx = (activeIndex - 1 + slides.length) % slides.length;
      setFrame(targetIdx, 'control');
      if (window.innerWidth <= 980) scrollChapterIntoView(targetIdx);
    },
    { signal }
  );
  nextBtn?.addEventListener(
    'click',
    () => {
      const targetIdx = (activeIndex + 1) % slides.length;
      setFrame(targetIdx, 'control');
      if (window.innerWidth <= 980) scrollChapterIntoView(targetIdx);
    },
    { signal }
  );

  // A finger taking over a programmatic jump should regain control immediately.
  const releaseJump = () => {
    programmaticLockUntil = 0;
  };
  window.addEventListener('touchstart', releaseJump, { passive: true, signal });
  window.addEventListener('wheel', releaseJump, { passive: true, signal });

  // Unified Desktop + Mobile scroll-driven chapter synchronization
  let rafId = 0;

  let scrolling = false;
  const syncFrameFromScroll = () => {
    const source = scrolling ? 'scroll' : 'sync';
    scrolling = false;
    rafId = 0;
    if (performance.now() < programmaticLockUntil) return;

    const isMobile = stacked();
    const vh = window.innerHeight || 800;

    // On mobile, focal line sits just below the sticky top optical viewfinder
    const focalY =
      isMobile && chassisWrap && window.innerHeight > 500
        ? Math.min(vh * 0.72, chassisWrap.getBoundingClientRect().bottom + 56)
        : vh * 0.42;

    let bestIdx = activeIndex;
    let bestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < chapters.length; i++) {
      const rect = chapters[i].getBoundingClientRect();
      if (rect.top <= focalY && rect.bottom >= focalY) {
        bestIdx = i;
        break;
      }
      const center = rect.top + rect.height * 0.5;
      const dist = Math.abs(center - focalY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    if (bestIdx !== activeIndex) {
      setFrame(bestIdx, source);
    }
  };

  const onScroll = (event: Event) => {
    scrolling = event.type === 'scroll';
    if (!rafId) rafId = window.requestAnimationFrame(syncFrameFromScroll);
  };

  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('resize', onScroll, { passive: true, signal });
  syncFrameFromScroll();

  signal.addEventListener('abort', () => {
    if (rafId) window.cancelAnimationFrame(rafId);
  });

  document.addEventListener(
    'astro:before-preparation',
    () => {
      if (vfAbort === controller) {
        controller.abort();
        vfAbort = null;
      }
    },
    { once: true, signal }
  );

  // Open Global Body-Level Full-Screen Zoomable Optical Lightbox at the EXACT live frame
  const allSlides = slides.map((s) => ({
    src: s.dataset.src ?? '',
    alt: s.dataset.alt ?? '',
    title: s.dataset.title ?? '',
    tag: s.dataset.tag ?? '',
    detail: s.dataset.detail ?? '',
  }));

  const openFullScreen = () => {
    const liveIdx = aperture?.dataset.activeIndex
      ? Number(aperture.dataset.activeIndex)
      : activeIndex;
    window.dispatchEvent(
      new CustomEvent('vernier:lightbox-open', {
        detail: {
          slides: allSlides,
          source: aperture,
          index: Number.isFinite(liveIdx) ? liveIdx : activeIndex,
        },
      })
    );
  };

  document
    .getElementById('vfInspectBtn')
    ?.addEventListener('click', openFullScreen, { signal });
  aperture?.addEventListener('click', openFullScreen, { signal });
}
