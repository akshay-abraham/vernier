import { getFoley } from '@/lib/foley';

let vfObserverCleanup: (() => void) | null = null;

export function bootJourneyViewfinder(): void {
  if (typeof window === 'undefined') return;

  if (vfObserverCleanup) {
    vfObserverCleanup();
    vfObserverCleanup = null;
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
  const aperture = document.getElementById('vfAperture');
  const frameHud = document.getElementById('vfFrameHud');
  const dateHud = document.getElementById('vfDateHud');
  const capTag = document.getElementById('vfCaptionTag');
  const capTitle = document.getElementById('vfCaptionTitle');

  if (chapters.length === 0 || slides.length === 0) return;

  const foley = getFoley();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeIndex = 0;
  let shutterTimer: number | null = null;

  const setFrame = (nextIdx: number, withAudio: boolean) => {
    const clamped = (nextIdx + slides.length) % slides.length;
    if (clamped === activeIndex && withAudio) return;

    const changed = clamped !== activeIndex;
    activeIndex = clamped;

    if (changed && aperture && !reduced) {
      aperture.setAttribute('data-shutter', 'blink');
      if (shutterTimer) window.clearTimeout(shutterTimer);
      shutterTimer = window.setTimeout(() => {
        aperture.removeAttribute('data-shutter');
      }, 95);
    }

    chapters.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );
    slides.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );
    thumbs.forEach((el, i) =>
      el.setAttribute('data-active', String(i === activeIndex))
    );

    const activeSlide = slides[activeIndex];
    if (frameHud) {
      frameHud.textContent = `FRAME ${String(activeIndex + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    }
    if (dateHud) dateHud.textContent = activeSlide.dataset.date ?? '';
    if (capTag) capTag.textContent = activeSlide.dataset.tag ?? '';
    if (capTitle) capTitle.textContent = activeSlide.dataset.title ?? '';

    if (withAudio && changed) {
      foley.shutterTick();
    }
  };

  // Click chapter -> lock viewfinder frame
  chapters.forEach((ch, idx) => {
    if (ch.dataset.bound === 'true') return;
    ch.dataset.bound = 'true';
    ch.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('a')) return;
      setFrame(idx, true);
    });
  });

  // Click contact-sheet thumbnail -> lock frame + scroll chapter gently on desktop
  thumbs.forEach((thumb, idx) => {
    if (thumb.dataset.bound === 'true') return;
    thumb.dataset.bound = 'true';
    thumb.addEventListener('click', () => {
      foley.shutterTick();
      setFrame(idx, false);
    });
  });

  // Prev / Next viewfinder controls
  const prevBtn = document.getElementById('vfPrevBtn');
  const nextBtn = document.getElementById('vfNextBtn');
  if (prevBtn && prevBtn.dataset.bound !== 'true') {
    prevBtn.dataset.bound = 'true';
    prevBtn.addEventListener('click', () => {
      foley.shutterTick();
      setFrame(activeIndex - 1, false);
    });
  }
  if (nextBtn && nextBtn.dataset.bound !== 'true') {
    nextBtn.dataset.bound = 'true';
    nextBtn.addEventListener('click', () => {
      foley.shutterTick();
      setFrame(activeIndex + 1, false);
    });
  }

  // Desktop scroll-driven chapter synchronization (IntersectionObserver)
  const isDesktop = window.matchMedia('(min-width: 981px)').matches;
  if (isDesktop && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(
              (entry.target as HTMLElement).dataset.vfChapter ?? '0'
            );
            setFrame(idx, false);
          }
        }
      },
      { rootMargin: '-34% 0px -46% 0px', threshold: 0.05 }
    );
    chapters.forEach((ch) => observer.observe(ch));
    vfObserverCleanup = () => observer.disconnect();
    document.addEventListener(
      'astro:before-preparation',
      () => {
        if (vfObserverCleanup) {
          vfObserverCleanup();
          vfObserverCleanup = null;
        }
      },
      { once: true }
    );
  }

  // Open Global Body-Level Full-Screen Zoomable Optical Lightbox
  const allSlides = slides.map((s) => ({
    src: s.dataset.src ?? '',
    alt: s.dataset.alt ?? '',
    title: s.dataset.title ?? '',
    tag: s.dataset.tag ?? '',
    detail: s.dataset.detail ?? '',
  }));

  const openFullScreen = () => {
    window.dispatchEvent(
      new CustomEvent('vernier:lightbox-open', {
        detail: { slides: allSlides, index: activeIndex },
      })
    );
  };

  const inspectBtn = document.getElementById('vfInspectBtn');
  if (inspectBtn && inspectBtn.dataset.bound !== 'true') {
    inspectBtn.dataset.bound = 'true';
    inspectBtn.addEventListener('click', openFullScreen);
  }
  if (aperture && aperture.dataset.bound !== 'true') {
    aperture.dataset.bound = 'true';
    aperture.addEventListener('click', openFullScreen);
  }
}
