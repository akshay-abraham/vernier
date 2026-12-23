import { isNavActive } from '@/data/navigation';
import { mountAtelierField } from '@/lib/field';
import { getFoley } from '@/lib/foley';

const DWELL_MS = 550;
const AUTO_COLLAPSE_MS = 5000;
const SAFETY_NET_MS = 1750;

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

function updateIstClock(): void {
  const el = document.getElementById('vernierIstClock');
  if (!el) return;
  const formatted = new Date().toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  el.textContent = `${formatted} IST`;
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

function updateVernierRuler(): void {
  const needle = document.getElementById('vernierNeedle');
  const pctEl = document.getElementById('vernierPct');
  const chapterEl = document.getElementById('vernierChapter');
  if (!needle || !pctEl || !chapterEl) return;

  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  needle.style.top = `${ratio * 100}%`;
  pctEl.textContent = `${String(Math.round(ratio * 100)).padStart(2, '0')}%`;

  const chapters = document.querySelectorAll<HTMLElement>('[data-chapter]');
  if (chapters.length > 0) {
    let active = chapters[0].dataset.chapter ?? '01 · FOLIO';
    for (const sec of chapters) {
      if (sec.getBoundingClientRect().top <= window.innerHeight * 0.42) {
        active = sec.dataset.chapter ?? active;
      }
    }
    chapterEl.textContent = active;
  } else {
    const clean =
      window.location.pathname.replace(/^\/+|\/+$/g, '').toUpperCase() ||
      'HOME';
    chapterEl.textContent = `SHEET · ${clean}`;
  }
}

export function bootVernierChrome(): void {
  if (typeof window === 'undefined') return;
  window.__vernierToast = showVernierToast;

  if (window.__vernierBooted) {
    syncActiveLinks(window.location.pathname);
    updateVernierRuler();
    return;
  }
  window.__vernierBooted = true;

  const foley = getFoley();

  // Unlock AudioContext on first user gesture so SFX-on-by-default works immediately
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

  // 1. Mount persistent orchestrated field canvas
  const canvas = document.getElementById(
    'atelier-field-canvas'
  ) as HTMLCanvasElement | null;
  if (canvas) {
    mountAtelierField(canvas);
  }

  // 2. Clock + Vernier scroll ruler
  updateIstClock();
  window.setInterval(updateIstClock, 15_000);
  window.addEventListener('scroll', updateVernierRuler, { passive: true });
  window.addEventListener('resize', () => {
    syncDesktopIndicator();
    updateVernierRuler();
  });

  // 3. Foley SFX toggle + global detent click delegation
  const sfxBtn = document.getElementById('vernierSfxToggle');
  const sfxLabel = document.getElementById('vernierSfxLabel');
  foley.subscribe((enabled) => {
    if (sfxBtn) sfxBtn.setAttribute('aria-pressed', String(enabled));
    if (sfxLabel) sfxLabel.textContent = enabled ? 'SFX ON' : 'SFX OFF';
  });
  sfxBtn?.addEventListener('click', () => {
    const enabled = foley.toggle();
    showVernierToast(enabled ? 'Tactile foley enabled' : 'Tactile foley muted');
  });

  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement | null)?.closest('[data-foley]');
    if (!el) return;
    const kind = el.getAttribute('data-foley');
    if (kind === 'detent') foley.detent();
    else if (kind === 'tick') foley.tick();
  });

  // 4. Command portal & Terminal triggers
  document
    .getElementById('vernierCmdTrigger')
    ?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('vernier:command-open'));
    });
  document
    .getElementById('vernierTerminalTrigger')
    ?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('vernier:terminal-toggle'));
    });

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
    foley.detent(1.08);
    clearFlourishTimers();
    awaitingExpandEnd = false;
    mobFlourishing = false;
    mobOpen = !mobOpen;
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

  // 6. Astro View Transitions machined split-shutter choreography
  const shutter = document.getElementById('vernierShutter');
  const shutterLabel = document.getElementById('vernierShutterLabel');
  let lastPathname = window.location.pathname;
  let shutterResetTimer: ReturnType<typeof setTimeout> | null = null;

  document.addEventListener('astro:before-preparation', (event) => {
    foley.paperSweep();
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduced || !shutter) return;
    if (shutterResetTimer) clearTimeout(shutterResetTimer);
    const ev = event as Event & { to?: URL; loader?: () => Promise<void> };
    const dest =
      ev.to?.pathname.replace(/^\/+|\/+$/g, '').toUpperCase() || 'HOME';
    if (shutterLabel) shutterLabel.textContent = `VERNIER // ${dest}`;
    shutter.setAttribute('data-state', 'closing');

    // Give the split blades a crisp 190ms beat to close cleanly before swapping DOM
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
    const main = document.getElementById('main-content');
    if (main) {
      main.classList.remove('is-entering');
      void main.offsetWidth;
      main.classList.add('is-entering');
    }
    if (shutter) {
      shutter.setAttribute('data-state', 'opening');
      shutterResetTimer = setTimeout(
        () => shutter.removeAttribute('data-state'),
        320
      );
    }
  });

  document.addEventListener('astro:page-load', () => {
    const nextPath = window.location.pathname;
    syncActiveLinks(nextPath);
    updateVernierRuler();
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

  // Initial sync + First-Visit Vernier Boot Calibration Opening Choreography
  syncActiveLinks(window.location.pathname);
  updateVernierRuler();

  if (document.documentElement.dataset.vernierBoot === 'armed') {
    const main = document.getElementById('main-content');
    if (shutterLabel) {
      shutterLabel.textContent = 'VERNIER // 09.59°N 76.52°E';
    }
    window.setTimeout(() => {
      if (shutterLabel) shutterLabel.textContent = 'VERNIER // CALIBRATED';
    }, 240);

    window.setTimeout(() => {
      try {
        window.sessionStorage.setItem('vernier:entered', '1');
      } catch {
        // Ignore storage restrictions
      }
      if (shutter) {
        shutter.setAttribute('data-state', 'closing');
        void shutter.offsetWidth;
        delete document.documentElement.dataset.vernierBoot;
        shutter.setAttribute('data-state', 'opening');
        shutterResetTimer = setTimeout(
          () => shutter.removeAttribute('data-state'),
          360
        );
      } else {
        delete document.documentElement.dataset.vernierBoot;
      }

      if (main) {
        main.classList.remove('is-entering');
        void main.offsetWidth;
        main.classList.add('is-entering');
      }

      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: window.innerWidth * 0.5,
            y: window.innerHeight * 0.34,
            strength: 1.05,
          },
        })
      );
    }, 460);
  }
}
