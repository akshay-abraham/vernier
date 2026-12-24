import { cardTransform } from './card-motion';
import { containModalFocus } from './modal-focus';
import { isNavActive } from '@/data/navigation';
import { syncCompassSurfaces } from '@/lib/compass-surfaces';
import { mountAtelierField } from '@/lib/field';
import { getFoley } from '@/lib/foley';
import { bootVercelTelemetry, trackVercelRoute } from '@/lib/vercel-telemetry';

const DWELL_MS = 550;
const AUTO_COLLAPSE_MS = 5000;
const SAFETY_NET_MS = 1750;

export interface LightboxSlide {
  src: string;
  alt: string;
  title: string;
  tag: string;
  detail: string;
}

declare global {
  interface Window {
    __vernierBooted?: boolean;
    __vernierToast?: (message: string) => void;
  }
}

export function showVernierToast(message: string): void {
  const el = document.getElementById('vernierToast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  const prev = Number(el.dataset.timerId || '0');
  if (prev) clearTimeout(prev);
  const next = window.setTimeout(() => el.classList.remove('is-visible'), 2200);
  el.dataset.timerId = String(next);
}

function triggerPageEnterLift(): void {
  const main = document.getElementById('main-content');
  if (!main) return;
  main.classList.remove('is-entering');
  void main.offsetWidth;
  main.classList.add('is-entering');
  main.addEventListener(
    'animationend',
    () => {
      main.classList.remove('is-entering');
    },
    { once: true }
  );
}

function syncActiveLinks(pathname: string): void {
  const links = document.querySelectorAll<HTMLAnchorElement>('[data-nav-href]');
  for (const link of links) {
    const href = link.dataset.navHref ?? '/';
    if (isNavActive(pathname, href)) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  syncDesktopIndicator();
}

function syncDesktopIndicator(): void {
  const nav = document.getElementById('vernierDeskNav');
  const ind = document.getElementById('vernierDeskIndicator');
  if (!nav || !ind) return;
  const active = nav.querySelector<HTMLElement>(
    '.desk-link[aria-current="page"]'
  );
  if (!active || active.offsetWidth === 0) {
    ind.classList.remove('is-ready');
    return;
  }
  ind.style.width = `${active.offsetWidth}px`;
  ind.style.transform = `translateX(${active.offsetLeft - 4}px)`;
  ind.classList.add('is-ready');
}

let rulerIdleTimer: ReturnType<typeof setTimeout> | null = null;

function updateVernierRuler(fromScroll = false): void {
  const ruler = document.getElementById('vernierRuler');
  const needle = document.getElementById('vernierNeedle');
  const pctEl = document.getElementById('vernierPct');
  const chapterEl = document.getElementById('vernierChapter');
  if (!needle || !pctEl || !chapterEl) return;

  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  const top = `${ratio * 100}%`;
  const percent = `${String(Math.round(ratio * 100)).padStart(2, '0')}%`;
  const chapters = document.querySelectorAll<HTMLElement>('[data-chapter]');
  let chapter = chapters[0]?.dataset.chapter;
  if (chapter) {
    const threshold = window.innerHeight * 0.42;
    for (const section of chapters) {
      if (section.getBoundingClientRect().top <= threshold) {
        chapter = section.dataset.chapter ?? chapter;
      }
    }
  } else {
    const clean = window.location.pathname
      .replace(/^\/+|\/+$/g, '')
      .toUpperCase();
    chapter = `SHEET · ${clean || 'HOME'}`;
  }

  // Finish layout reads before writing to the ruler.
  if (needle.style.top !== top) needle.style.top = top;
  if (pctEl.textContent !== percent) pctEl.textContent = percent;
  if (chapterEl.textContent !== chapter) chapterEl.textContent = chapter;
  if (fromScroll && ruler) {
    if (ruler.dataset.scrolling !== 'true') ruler.dataset.scrolling = 'true';
    if (rulerIdleTimer) clearTimeout(rulerIdleTimer);
    rulerIdleTimer = setTimeout(() => {
      ruler.removeAttribute('data-scrolling');
    }, 850);
  }
}

function bootGlobalLightbox(): void {
  const lb = document.getElementById('vernierGlobalLightbox');
  const img = document.getElementById('glbImg') as HTMLImageElement | null;
  const canvas = document.getElementById('glbCanvas');
  const counterEl = document.getElementById('glbCounter');
  const tagEl = document.getElementById('glbTag');
  const titleEl = document.getElementById('glbTitle');
  const detailEl = document.getElementById('glbDetail');
  const zoomReadout = document.getElementById('glbZoomReset');
  const prevBtn = document.getElementById('glbPrev');
  const nextBtn = document.getElementById('glbNext');
  if (!lb || !img || !canvas) return;

  const foley = getFoley();
  let slides: LightboxSlide[] = [];
  let index = 0;
  let scale = 1;
  let tx = 0;
  let ty = 0;

  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBaseX = 0;
  let dragBaseY = 0;
  let didDrag = false;
  let touchStartX = 0;

  let isOpen = false;
  let origin: Element | null = null;
  let motion: Animation | undefined;
  const animatePhoto = (opening: boolean) => {
    motion?.cancel();
    const transform = cardTransform(origin, canvas);
    if (!transform) return;
    motion = canvas.animate(
      [{ transform: transform(0) }, { transform: transform(1) }],
      {
        duration: opening ? 260 : 175,
        direction: opening ? 'normal' : 'reverse',
        easing: 'cubic-bezier(.22,1,.36,1)',
        fill: 'forwards',
      }
    );
  };
  let restoreFocus: (() => void) | undefined;
  let swapToken = 0;

  const applyTransform = () => {
    img.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    canvas.setAttribute('data-zoomed', String(scale > 1));
    if (zoomReadout) zoomReadout.textContent = `${Math.round(scale * 100)}%`;
  };

  const resetZoom = () => {
    scale = 1;
    tx = 0;
    ty = 0;
    applyTransform();
  };

  const setZoom = (nextScale: number) => {
    scale = Math.min(3, Math.max(1, Number(nextScale.toFixed(2))));
    if (scale === 1) {
      tx = 0;
      ty = 0;
    }
    applyTransform();
  };

  const renderSlide = (nextIdx: number, immediate = false) => {
    if (slides.length === 0) return;
    index = (nextIdx + slides.length) % slides.length;
    const s = slides[index];
    const token = ++swapToken;

    if (counterEl) {
      counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    }
    if (tagEl) tagEl.textContent = s.tag;
    if (titleEl) titleEl.textContent = s.title;
    if (detailEl) detailEl.textContent = s.detail;
    const multi = slides.length > 1;
    if (prevBtn) prevBtn.hidden = !multi;
    if (nextBtn) nextBtn.hidden = !multi;

    const commitSrc = () => {
      if (token !== swapToken) return;
      resetZoom();
      img.alt = s.alt;
      if (img.getAttribute('src') === s.src && img.complete) {
        img.classList.remove('is-swapping');
        return;
      }
      img.src = s.src;
      const reveal = () => {
        if (token === swapToken) img.classList.remove('is-swapping');
      };
      if (typeof img.decode === 'function') {
        img.decode().then(reveal).catch(reveal);
      } else {
        img.addEventListener('load', reveal, { once: true });
        img.addEventListener('error', reveal, { once: true });
      }
    };

    if (immediate) {
      img.classList.add('is-swapping');
      commitSrc();
    } else {
      img.classList.add('is-swapping');
      window.setTimeout(commitSrc, 115);
    }
  };

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    animatePhoto(false);
    restoreFocus?.();
    restoreFocus = undefined;
    ++swapToken;
    lb.setAttribute('data-open', 'false');
    lb.setAttribute('aria-hidden', 'true');
    delete document.documentElement.dataset.vernierModalOpen;
    document.body.style.overflow = '';
    window.setTimeout(() => {
      if (!isOpen) resetZoom();
    }, 240);
  };

  window.addEventListener('vernier:lightbox-open', (ev) => {
    const detail = (
      ev as CustomEvent<{
        slides: LightboxSlide[];
        index?: number;
        source?: Element;
      }>
    ).detail;
    if (!detail?.slides?.length) return;
    origin = detail.source ?? null;
    slides = detail.slides;
    isOpen = true;
    if (!origin?.matches('[data-sound-bound]')) foley.drawer(true);
    document.documentElement.dataset.vernierModalOpen = 'true';
    document.body.style.overflow = 'hidden';
    renderSlide(detail.index ?? 0, true);
    lb.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      if (!isOpen) return;
      lb.setAttribute('data-open', 'true');
      animatePhoto(true);
      restoreFocus ??= containModalFocus(lb);
    });
  });

  document.getElementById('glbClose')?.addEventListener('click', () => {
    foley.drawer(false);
    close();
  });

  prevBtn?.addEventListener('click', () => {
    foley.tick(0.94);
    renderSlide(index - 1);
  });
  nextBtn?.addEventListener('click', () => {
    foley.tick(1.06);
    renderSlide(index + 1);
  });

  document.getElementById('glbZoomIn')?.addEventListener('click', () => {
    foley.zoom('in');
    setZoom(scale + 0.5);
  });
  document.getElementById('glbZoomOut')?.addEventListener('click', () => {
    foley.zoom('out');
    setZoom(scale - 0.5);
  });
  zoomReadout?.addEventListener('click', () => {
    if (scale > 1) {
      foley.zoom('reset');
      resetZoom();
    } else {
      foley.zoom('in');
      setZoom(2);
    }
  });

  // Click image to toggle 1x <-> 2x zoom; drag to pan when zoomed
  img.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    didDrag = false;
    if (scale > 1) {
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragBaseX = tx;
      dragBaseY = ty;
      canvas.setAttribute('data-dragging', 'true');
      img.setPointerCapture(e.pointerId);
    } else {
      touchStartX = e.clientX;
    }
  });

  img.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (Math.hypot(dx, dy) > 4) didDrag = true;
    tx = dragBaseX + dx;
    ty = dragBaseY + dy;
    applyTransform();
  });

  img.addEventListener('pointerup', (e) => {
    if (dragging) {
      dragging = false;
      canvas.removeAttribute('data-dragging');
      if (img.hasPointerCapture(e.pointerId)) {
        img.releasePointerCapture(e.pointerId);
      }
      return;
    }
    const swipeDx = e.clientX - touchStartX;
    if (
      scale === 1 &&
      e.pointerType === 'touch' &&
      Math.abs(swipeDx) > 50 &&
      slides.length > 1
    ) {
      foley.tick();
      renderSlide(swipeDx < 0 ? index + 1 : index - 1);
      didDrag = true;
    }
  });

  img.addEventListener('click', () => {
    if (didDrag) {
      didDrag = false;
      return;
    }
    foley.tick();
    if (scale === 1) setZoom(2);
    else resetZoom();
  });

  // Click empty dark stage backdrop to close
  document.getElementById('glbStage')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target === canvas) {
      close();
    }
  });

  // Mouse wheel zoom when lightbox is open
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!isOpen) return;
      e.preventDefault();
      setZoom(scale + (e.deltaY < 0 ? 0.25 : -0.25));
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      foley.drawer(false);
      close();
    } else if (e.key === 'ArrowLeft' && slides.length > 1) {
      foley.tick(0.94);
      renderSlide(index - 1);
    } else if (e.key === 'ArrowRight' && slides.length > 1) {
      foley.tick(1.06);
      renderSlide(index + 1);
    } else if (e.key === '+' || e.key === '=') {
      foley.zoom('in');
      setZoom(scale + 0.5);
    } else if (e.key === '-') {
      foley.zoom('out');
      setZoom(scale - 0.5);
    } else if (e.key === '0') {
      foley.zoom('reset');
      resetZoom();
    }
  });

  // Close cleanly on route transition
  document.addEventListener('astro:before-preparation', close);
}

export function bootVernierChrome(): void {
  if (typeof window === 'undefined') return;
  window.__vernierToast = showVernierToast;

  if (window.__vernierBooted) {
    syncActiveLinks(window.location.pathname);
    updateVernierRuler();
    trackVercelRoute(window.location.pathname);
    return;
  }
  window.__vernierBooted = true;
  bootVercelTelemetry();

  const foley = getFoley();

  const unlockAudio = () => {
    foley.unlock();
  };
  window.addEventListener('pointerdown', unlockAudio, {
    once: true,
    passive: true,
  });
  window.addEventListener('keydown', unlockAudio, {
    once: true,
    passive: true,
  });

  // 1. Mount persistent orchestrated field canvas & Stage 2 interactive compass surfaces
  // Skip continuous WebGL2 loop during ?pdf=1 print export so headless Chromium completes instantly
  const isPdfExport = document.documentElement.dataset.pdfExport === 'true';
  const canvas = document.getElementById(
    'atelier-field-canvas'
  ) as HTMLCanvasElement | null;
  if (canvas && !isPdfExport) {
    mountAtelierField(canvas);
  }
  if (!isPdfExport) {
    syncCompassSurfaces();
  }

  // 2. Vernier scroll ruler + resize sync
  window.addEventListener('scroll', () => updateVernierRuler(true), {
    passive: true,
  });
  window.addEventListener('resize', () => {
    syncDesktopIndicator();
    updateVernierRuler(false);
  });

  // 3. Bottom-right corner SFX toggle + directed global click, hover & open-canvas ripple choreography
  const sfxBtn = document.getElementById('vernierSfxToggle');
  const sfxLabel = document.getElementById('vernierSfxLabel');
  foley.subscribe((enabled) => {
    if (sfxBtn) sfxBtn.setAttribute('aria-pressed', String(enabled));
    if (sfxLabel) sfxLabel.textContent = enabled ? 'SFX on' : 'SFX off';
  });
  sfxBtn?.addEventListener('click', () => {
    const enabled = foley.toggle();
    showVernierToast(enabled ? 'Tactile sound enabled' : 'Tactile sound muted');
  });

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-sound-bound]')) return;
    if (target?.closest('[data-vf-chapter]') && !target.closest('a')) return;
    const link = target?.closest('a');
    if (link?.matches('.resume-action-btn')) return foley.sheetTurn();
    if (
      link?.matches(
        '.resume-sheet a, .resume-footer-link, .pager-card, .dossier-link, .proof-cell'
      )
    )
      return foley.cardSettle(0.88);
    if (
      link?.matches(
        '.links-row, .spec-tag-link, .vf-ch-link, .inline-action-link'
      )
    )
      return foley.tabPress();
    const el = target?.closest('[data-foley]');
    if (el) {
      const kind = el.getAttribute('data-foley');
      if (kind === 'film') foley.filmAdvance(false);
      else if (kind === 'detent') foley.detent();
      else if (kind === 'tick') foley.tick();
      else if (kind === 'confirm') foley.confirm();
      return;
    }

    // Open archival paper click couples delicately to the WebGL2 orbital ripple
    const interactive = target?.closest(
      'button, a, input, select, textarea, label, [role="button"], [role="tab"], [role="dialog"], .kde-term-window, .fm-sheet, .vs-menu'
    );
    if (!interactive) {
      foley.ripple();
    }
  });

  // Subtle fine-pointer desktop hover whisper on primary tactile controls (zero hover SFX on touch)
  const fineHoverQuery = window.matchMedia('(any-hover: hover)');
  const paperLinks =
    '.resume-stage a, .resume-footer-link, .dossier-link, .pager-card, .proof-cell, .links-row, .links-direct-strip a, .spec-tag-link, .vf-ch-link, .inline-action-link, .film-cell, .sr-card-trigger, .sr-list-row';
  let lastHoveredEl: Element | null = null;
  document.addEventListener(
    'pointerover',
    (e) => {
      if (!fineHoverQuery.matches || e.pointerType === 'touch') return;
      const hit = (e.target as HTMLElement | null)?.closest(
        paperLinks +
          ', a.desk-link, a.btn-machined, a.portal-row, a.footer-icon-btn, a.gh-org-trigger, button.sr-pill, button.vs-trigger, button.vs-option, button.instrument-btn, button.filter-btn'
      );
      if (!hit || hit === lastHoveredEl) return;
      lastHoveredEl = hit;
      if (hit.matches('.film-cell, .sr-card-trigger, .sr-list-row'))
        foley.filmAdvance();
      else if (hit.matches(paperLinks)) foley.brush(0.87);
      else foley.hover();
    },
    { passive: true }
  );
  document.addEventListener(
    'pointerout',
    (e) => {
      if (!lastHoveredEl) return;
      const related = e.relatedTarget as Node | null;
      if (!related || !lastHoveredEl.contains(related)) {
        lastHoveredEl = null;
      }
    },
    { passive: true }
  );

  document.addEventListener('focusin', (event) => {
    const hit = event.target;
    if (
      hit instanceof HTMLElement &&
      hit.matches(paperLinks) &&
      hit.matches(':focus-visible')
    ) {
      foley.brush(0.82);
    }
  });

  // 4. Desktop KDE Foot Terminal & Global Full-Screen Photo Lightbox
  document
    .getElementById('vernierTerminalTrigger')
    ?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('vernier:terminal-toggle'));
    });
  bootGlobalLightbox();

  // 5. Mobile Horizontal Expanding Fan-Out Pill Nav
  const header = document.getElementById('vernierHeader');
  const mobAnchor = document.getElementById('vernierMobAnchor');
  const mobPill = document.getElementById('vernierMobPill');
  const mobLinks = document.getElementById('vernierMobLinks');
  const mobToggle = document.getElementById('vernierMobToggle');

  let mobOpen = false;
  let mobFlourishing = false;
  let awaitingExpandEnd = false;
  let dwellTimer: ReturnType<typeof setTimeout> | null = null;
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;
  let inactivityTimer: ReturnType<typeof setTimeout> | null = null;

  const clearFlourishTimers = () => {
    if (dwellTimer) clearTimeout(dwellTimer);
    if (safetyTimer) clearTimeout(safetyTimer);
    dwellTimer = null;
    safetyTimer = null;
  };

  const applyMobVisual = (expanded: boolean) => {
    mobPill?.setAttribute('data-expanded', String(expanded));
    header?.setAttribute('data-mobile-nav-open', String(expanded));
    mobToggle?.setAttribute('aria-expanded', String(mobOpen));
    mobLinks?.setAttribute('aria-hidden', String(!expanded));
    mobLinks?.querySelectorAll<HTMLAnchorElement>('a').forEach((a) => {
      a.tabIndex = expanded ? 0 : -1;
    });
  };

  const resetInactivity = () => {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    if (!mobOpen) return;
    inactivityTimer = setTimeout(() => {
      mobOpen = false;
      applyMobVisual(false);
    }, AUTO_COLLAPSE_MS);
  };

  const collapseFlourish = () => {
    clearFlourishTimers();
    awaitingExpandEnd = false;
    mobFlourishing = false;
    applyMobVisual(mobOpen);
  };

  mobToggle?.addEventListener('click', () => {
    clearFlourishTimers();
    awaitingExpandEnd = false;
    mobFlourishing = false;
    mobOpen = !mobOpen;
    foley.drawer(mobOpen);
    applyMobVisual(mobOpen);
    resetInactivity();
  });

  mobAnchor?.addEventListener('pointerdown', resetInactivity);

  document.addEventListener('pointerdown', (e) => {
    if (!mobOpen || !mobAnchor) return;
    if (!mobAnchor.contains(e.target as Node)) {
      mobOpen = false;
      applyMobVisual(false);
    }
  });

  mobPill?.addEventListener('transitionend', (e) => {
    if (e.target !== mobPill || e.propertyName !== 'width') return;
    if (!awaitingExpandEnd) return;
    awaitingExpandEnd = false;
    if (safetyTimer) clearTimeout(safetyTimer);
    dwellTimer = setTimeout(collapseFlourish, DWELL_MS);
  });

  const triggerMobileFlourish = () => {
    if (window.innerWidth > 900) return;
    clearFlourishTimers();
    mobOpen = false;
    if (inactivityTimer) clearTimeout(inactivityTimer);
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (!mobFlourishing) awaitingExpandEnd = !reduced;
    mobFlourishing = true;
    applyMobVisual(true);
    if (reduced) {
      dwellTimer = setTimeout(collapseFlourish, DWELL_MS);
    } else {
      safetyTimer = setTimeout(collapseFlourish, SAFETY_NET_MS);
    }
  };

  // 6. Astro View Transitions magnetic split-shutter choreography
  const shutter = document.getElementById('vernierShutter');
  const shutterLabel = document.getElementById('vernierShutterLabel');
  let lastPathname = window.location.pathname;
  let shutterResetTimer: ReturnType<typeof setTimeout> | null = null;

  const destinationLabel = (path: string) => {
    const dest = path.replace(/^\/+|\/+$/g, '').toUpperCase() || 'HOME';
    return `VERNIER // ${dest}`;
  };

  document.addEventListener('astro:before-preparation', (event) => {
    foley.paperSweep('close');
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduced || !shutter) return;
    if (shutterResetTimer) clearTimeout(shutterResetTimer);
    const ev = event as Event & { to?: URL; loader?: () => Promise<void> };
    if (shutterLabel)
      shutterLabel.textContent = destinationLabel(ev.to?.pathname ?? '/');
    shutter.setAttribute('data-state', 'closing');

    if (typeof ev.loader === 'function') {
      const originalLoader = ev.loader;
      ev.loader = async () => {
        await Promise.all([
          originalLoader(),
          new Promise((r) => setTimeout(r, 190)),
        ]);
      };
    }
  });

  document.addEventListener('astro:after-swap', () => {
    foley.paperSweep('open');
    triggerPageEnterLift();
    if (shutter) {
      shutter.setAttribute('data-state', 'opening');
      shutterResetTimer = setTimeout(
        () => shutter.removeAttribute('data-state'),
        340
      );
    }
  });

  document.addEventListener('astro:page-load', () => {
    const nextPath = window.location.pathname;
    syncActiveLinks(nextPath);
    updateVernierRuler();
    syncCompassSurfaces();
    trackVercelRoute(nextPath);
    if (nextPath !== lastPathname) {
      lastPathname = nextPath;
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: window.innerWidth * 0.5,
            y: window.innerHeight * 0.32,
            strength: 0.9,
          },
        })
      );
      triggerMobileFlourish();
    }
  });

  // Initial sync + Interactive First-Visit Vernier Boot Shutter (Click to unlock sound or wait for auto-open)
  syncActiveLinks(window.location.pathname);
  updateVernierRuler(false);

  if (document.documentElement.dataset.vernierBoot === 'armed') {
    const enter = shutter?.querySelector<HTMLButtonElement>(
      '.shutter-reticle-row'
    );
    const reticle = shutter?.querySelector<HTMLElement>('.shutter-reticle');
    // Only measure at phase changes. Keep the lettering at its natural size.
    let morph: Animation | undefined;
    function morphLabel(text: string, prompt: boolean) {
      if (!shutter || !shutterLabel || !reticle) return;
      const width = reticle.offsetWidth;
      morph?.cancel();
      shutter.toggleAttribute('data-prompt', prompt);
      shutterLabel.textContent = text;
      morph = reticle.animate(
        [{ width: width + 'px' }, { width: reticle.offsetWidth + 'px' }],
        {
          duration: 160,
          easing: 'ease-out',
        }
      );
      shutterLabel.animate(
        [
          { opacity: 0, transform: 'translateY(3px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 110, easing: 'ease-out' }
      );
    }
    const tap = window.matchMedia('(pointer: coarse)').matches;
    morphLabel(
      tap ? 'Tap anywhere to continue' : 'Click anywhere to continue',
      true
    );
    enter?.setAttribute('aria-describedby', 'shutterHint');
    shutter?.removeAttribute('aria-hidden');
    if (enter) {
      enter.disabled = false;
      enter.focus({ preventScroll: true });
    }
    let released = false;
    let autoTimer: number | null = null;

    const releaseBootShutter = (fromGesture: boolean) => {
      if (released) return;
      released = true;
      if (autoTimer) window.clearTimeout(autoTimer);
      shutter?.removeEventListener('click', onShutterTap);
      if (enter) enter.disabled = true;
      shutter?.setAttribute('aria-hidden', 'true');
      window.removeEventListener('keydown', onShutterKey);

      try {
        window.sessionStorage.setItem('vernier:entered', '1');
      } catch {
        // Ignore storage restrictions
      }

      if (fromGesture) {
        if (!foley.isEnabled()) {
          foley.setEnabled(true);
        }
        foley.bootOpen();
      }

      if (shutter) {
        morphLabel(destinationLabel(window.location.pathname), false);
        shutter.setAttribute('data-state', 'release');
        delete document.documentElement.dataset.vernierBoot;
        shutterResetTimer = setTimeout(
          () => shutter.removeAttribute('data-state'),
          360
        );
      } else {
        delete document.documentElement.dataset.vernierBoot;
      }

      triggerPageEnterLift();

      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: window.innerWidth * 0.5,
            y: window.innerHeight * 0.34,
            strength: fromGesture ? 1.2 : 1.0,
          },
        })
      );
    };

    const onShutterTap = () => releaseBootShutter(true);
    const onShutterKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        releaseBootShutter(e.key !== 'Escape');
      }
    };

    shutter?.addEventListener('click', onShutterTap, { once: true });
    window.addEventListener('keydown', onShutterKey);
    const duration = parseFloat(
      shutter?.style.getPropertyValue('--entry-duration') ?? ''
    );
    autoTimer = window.setTimeout(
      () => releaseBootShutter(false),
      duration || 2000
    );
  }
}
