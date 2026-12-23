import { reelLevel } from './projector';
import { getFoley } from '@/lib/foley';

const ROLE_NOTES: Record<string, { tag: string; copy: string }> = {
  product: {
    tag: 'PRIMARY',
    copy: 'Shaping human-centered tools from real friction to shipped software.',
  },
  lyra: {
    tag: '4X PODIUM',
    copy: 'Building Lyra across Web, Android, and iOS for deep student reasoning.',
  },
  systems: {
    tag: 'NATIVE',
    copy: 'Crafting lean Rust, Wayland, and GPUI utilities on Fedora KDE.',
  },
  cinema: {
    tag: 'FIELD NOTE',
    copy: 'Logging 200+ watched films and reading The Economist every week.',
  },
};

let stackScrollCleanup: (() => void) | null = null;
let orgPopoverCleanup: (() => void) | null = null;

// Coalesce high-frequency pointer events and keep layout reads ahead of style writes.
function bindCardTilt(
  card: HTMLElement,
  update: (x: number, y: number) => void,
  reset?: () => void,
  face = card
) {
  let frame = 0;
  let x = 0;
  let y = 0;
  const render = () => {
    frame = 0;
    const { left, top, width, height } = card.getBoundingClientRect();
    if (!width || !height) return;
    const px = Math.max(0, Math.min(1, (x - left) / width));
    const py = Math.max(0, Math.min(1, (y - top) / height));
    card.style.setProperty('--card-gx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--card-gy', `${(py * 100).toFixed(1)}%`);
    update(px, py);
  };
  card.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    x = event.clientX;
    y = event.clientY;
    if (!frame) frame = requestAnimationFrame(render);
  });
  const clear = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    face.style.transform = '';
    reset?.();
  };
  card.addEventListener('pointerleave', clear);
  card.addEventListener('pointercancel', clear);
}

export function bootHomeCover(): void {
  if (typeof window === 'undefined') return;

  const foley = getFoley();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(any-hover: hover)').matches;

  // 1. Interactive Role Dial
  const dialButtons = document.querySelectorAll<HTMLButtonElement>(
    '[data-role-dial-btn]'
  );
  const tagEl = document.getElementById('roleDialTag');
  const copyEl = document.getElementById('roleDialCopy');

  dialButtons.forEach((btn, idx) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';

    btn.addEventListener('click', (e) => {
      const roleKey = btn.dataset.roleKey ?? 'product';
      const note = ROLE_NOTES[roleKey];
      if (!note) return;

      dialButtons.forEach((other) => {
        other.setAttribute('aria-pressed', String(other === btn));
      });

      if (tagEl) tagEl.textContent = note.tag;
      if (copyEl) copyEl.textContent = note.copy;

      foley.detent(0.95 + idx * 0.065);
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: rect.left + rect.width * 0.5,
            y: rect.top + rect.height * 0.5,
            strength: 0.72,
          },
        })
      );
    });
  });

  // Click confirms release. Cancelled gestures never trigger the snap.
  function bindCardSound(element: HTMLElement, pitch: number) {
    if (element.dataset.soundBound) return;
    element.dataset.soundBound = 'true';
    element.addEventListener('pointerenter', (event) => {
      if (finePointer && event.pointerType !== 'touch' && !event.buttons)
        foley.brush(pitch);
    });
    element.addEventListener('pointerdown', (event) => {
      if (event.isPrimary && event.button === 0) foley.cardLift(pitch);
    });
    element.addEventListener('click', () => foley.cardSettle(pitch));
  }

  const card = document.getElementById('specimenCard');
  const azEl = document.getElementById('specimenAzimuth');
  if (card) bindCardSound(card, 0.94);
  const face = card?.querySelector<HTMLElement>('.specimen-card');
  if (
    card &&
    face &&
    finePointer &&
    !reduced &&
    card.dataset.bound !== 'true'
  ) {
    card.dataset.bound = 'true';

    bindCardTilt(
      card,
      (px, py) => {
        const nx = (px - 0.5) * 2;
        const ny = (py - 0.5) * 2;
        const rotY = nx * 7.5;
        const rotX = -ny * 7.5;
        face.style.transform = `perspective(950px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-2px)`;

        if (azEl) {
          const az = Math.round((nx + 1) * 0.5 * 360)
            .toString()
            .padStart(3, '0');
          const el = Math.round(ny * -45);
          azEl.textContent = `AZ ${az}° · EL ${el >= 0 ? `+${el}` : el}°`;
        }
      },
      () => {
        if (azEl) azEl.textContent = 'AZ 095° · EL +12°';
      },
      face
    );

    card.addEventListener('click', (e) => {
      const rect = card.getBoundingClientRect();
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: e.clientX || rect.left + rect.width * 0.5,
            y: e.clientY || rect.top + rect.height * 0.5,
            strength: 0.9,
          },
        })
      );
    });
  }

  // 3. Plate pulse trigger buttons
  const pulseBtns =
    document.querySelectorAll<HTMLButtonElement>('[data-plate-pulse]');
  pulseBtns.forEach((btn) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';

    btn.addEventListener('click', (e) => {
      const freq = Number(btn.dataset.plateFreq || '528');
      foley.harmonic(freq);
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: rect.left + rect.width * 0.5,
            y: rect.top + rect.height * 0.5,
            strength: 1.05,
          },
        })
      );
    });
  });

  // 4. Scroll-Driven Sticky Dossier Depth Animation (Desktop + Mobile)
  if (stackScrollCleanup) {
    stackScrollCleanup();
    stackScrollCleanup = null;
  }

  const dossierCards = Array.from(
    document.querySelectorAll<HTMLElement>('.dossier-card')
  );
  if (dossierCards.length > 1 && !reduced) {
    let rafId = 0;
    const lastScales = dossierCards.map(() => '1');
    let seated = -1;
    let playSeat = false;

    const updateStackDepth = () => {
      rafId = 0;
      const vh = window.innerHeight || 800;
      const bounds = dossierCards.map((card) => card.getBoundingClientRect());
      // A small dead zone prevents repeated clicks at the same scroll boundary.
      const nextSeat = bounds.findLastIndex(
        (rect, i) => rect.top <= vh * 0.43 + (i <= seated ? 10 : -10)
      );
      if (
        playSeat &&
        nextSeat >= 0 &&
        nextSeat !== seated &&
        bounds[nextSeat].bottom > 0
      )
        foley.folderSeat(nextSeat, nextSeat < seated);
      seated = nextSeat;
      playSeat = false;
      for (let i = 0; i < dossierCards.length; i++) {
        const current = dossierCards[i];
        const next = dossierCards[i + 1];
        let nextVal = '1';
        if (next) {
          const curRect = bounds[i];
          const nextRect = bounds[i + 1];
          // Progress 0 -> 1 as next card rises over current sticky card
          const overlap = Math.min(
            1,
            Math.max(0, (curRect.bottom - nextRect.top) / (vh * 0.58))
          );
          const scale = 1 - overlap * 0.042;
          nextVal = scale.toFixed(3);
        }
        if (lastScales[i] !== nextVal) {
          lastScales[i] = nextVal;
          current.style.setProperty('--stack-scale', nextVal);
        }
      }
    };

    const onScroll = (event: Event) => {
      playSeat = event.type === 'scroll';
      if (!rafId) rafId = window.requestAnimationFrame(updateStackDepth);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateStackDepth();

    stackScrollCleanup = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
    document.addEventListener(
      'astro:before-preparation',
      () => {
        if (stackScrollCleanup) {
          stackScrollCleanup();
          stackScrollCleanup = null;
        }
      },
      { once: true }
    );
  }

  // 5. GitHub Oscillograph Crosshair Inspector, Mobile Matrix Scroll-to-Latest & Mobile Org Tap Popups
  const segments =
    document.querySelectorAll<HTMLButtonElement>('.gh-stack-seg');
  segments.forEach((segment, index) => {
    if (segment.dataset.bound) return;
    segment.dataset.bound = 'true';
    const hide = () => segment.classList.remove('is-showing');
    const show = () => {
      if (segment.classList.contains('is-showing')) return;
      segments.forEach((other) =>
        other.classList.toggle('is-showing', other === segment)
      );
      foley.cell(index);
    };
    segment.addEventListener('pointerenter', (event) => {
      if (finePointer && event.pointerType !== 'touch') show();
    });
    segment.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') hide();
    });
    segment.addEventListener('focus', () => {
      if (segment.matches(':focus-visible')) show();
    });
    segment.addEventListener('click', () => {
      segment.focus({ preventScroll: true });
      show();
    });
    segment.addEventListener('blur', hide);
    segment.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hide();
    });
  });
  const matrixScroll = document.querySelector<HTMLElement>('.gh-matrix-scroll');
  if (
    matrixScroll &&
    matrixScroll.dataset.aligned !== 'true' &&
    matrixScroll.scrollWidth > matrixScroll.clientWidth
  ) {
    matrixScroll.dataset.aligned = 'true';
    matrixScroll.scrollLeft = matrixScroll.scrollWidth;
  }

  if (orgPopoverCleanup) {
    orgPopoverCleanup();
    orgPopoverCleanup = null;
  }

  const orgItems = Array.from(
    document.querySelectorAll<HTMLElement>('[data-gh-org]')
  );
  if (orgItems.length > 0) {
    const closeAllOrgs = (silent = false) => {
      let hadOpen = false;
      for (const item of orgItems) {
        if (item.getAttribute('data-open') === 'true') {
          hadOpen = true;
          item.setAttribute('data-open', 'false');
          item
            .querySelector('[data-gh-org-trigger]')
            ?.setAttribute('aria-expanded', 'false');
        }
      }
      if (hadOpen && !silent) foley.drawer(false);
    };

    orgItems.forEach((item) => {
      const trigger = item.querySelector<HTMLAnchorElement>(
        '[data-gh-org-trigger]'
      );
      const closeBtn = item.querySelector<HTMLButtonElement>(
        '[data-gh-org-close]'
      );

      if (trigger && trigger.dataset.boundOrg !== 'true') {
        trigger.dataset.boundOrg = 'true';
        trigger.addEventListener('click', (e) => {
          const isMobileOrTouch = !finePointer || window.innerWidth <= 980;
          if (!isMobileOrTouch) {
            foley.tick();
            return;
          }
          e.preventDefault();
          const wasOpen = item.getAttribute('data-open') === 'true';
          closeAllOrgs(true);
          if (!wasOpen) {
            item.setAttribute('data-open', 'true');
            trigger.setAttribute('aria-expanded', 'true');
            foley.drawer(true);
          } else {
            foley.drawer(false);
          }
        });
      }

      if (closeBtn && closeBtn.dataset.boundOrg !== 'true') {
        closeBtn.dataset.boundOrg = 'true';
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAllOrgs(false);
        });
      }
    });

    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-gh-org]')) return;
      closeAllOrgs(false);
    };

    document.addEventListener('pointerdown', onDocPointerDown);
    orgPopoverCleanup = () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
    };
    document.addEventListener(
      'astro:before-preparation',
      () => {
        if (orgPopoverCleanup) {
          orgPopoverCleanup();
          orgPopoverCleanup = null;
        }
      },
      { once: true }
    );
  }

  const ghCells = document.querySelectorAll<HTMLButtonElement>('[data-gh-day]');
  const ghDateEl = document.getElementById('ghInspectDate');
  const ghLevelEl = document.getElementById('ghInspectLevel');
  const ghSwatchEl = document.getElementById('ghInspectSwatch');
  if (ghCells.length > 0 && ghDateEl && ghLevelEl) {
    let activeCell: HTMLButtonElement | null = null;
    const inspectCell = (cell: HTMLButtonElement, withTick: boolean) => {
      if (activeCell && activeCell !== cell) {
        activeCell.classList.remove('is-active');
      }
      activeCell = cell;
      cell.classList.add('is-active');
      ghDateEl.textContent = cell.dataset.date ?? '';
      const exactCount = cell.dataset.count;
      const levelName = cell.dataset.levelName ?? 'QUIET';
      ghLevelEl.textContent =
        exactCount && exactCount !== ''
          ? `${exactCount} CONTRIBUTIONS · ${levelName}`
          : `INTENSITY · ${levelName}`;
      if (ghSwatchEl) {
        ghSwatchEl.setAttribute('data-lv', cell.dataset.level ?? '0');
      }
      const lv = Number(cell.dataset.level ?? '0');
      foley.cell(lv, withTick);
    };

    const matrix = ghCells[0].closest<HTMLElement>('.gh-matrix-scroll');
    const grid = matrix?.querySelector<HTMLElement>('.gh-cells');
    if (matrix && grid && !matrix.dataset.instrumentBound) {
      matrix.dataset.instrumentBound = 'true';
      const day = (target: EventTarget | null) =>
        target instanceof Element
          ? target.closest<HTMLButtonElement>('[data-gh-day]')
          : null;
      grid.addEventListener('pointerover', (event) => {
        const cell = day(event.target);
        if (cell && finePointer && event.pointerType !== 'touch')
          inspectCell(cell, false);
      });
      grid.addEventListener('focusin', (event) => {
        const cell = day(event.target);
        if (cell?.matches(':focus-visible')) inspectCell(cell, false);
      });
      grid.addEventListener('click', (event) => {
        const cell = day(event.target);
        if (cell) inspectCell(cell, true);
      });

      // Keep native panning, momentum and vertical page scrolling. Only sound
      // the weeks passing the playhead while a finger remains on the glass.
      let scrub: {
        x: number;
        y: number;
        scroll: number;
        row: number;
        last: number;
        pitch: number;
        left: number;
      } | null = null;
      grid.addEventListener(
        'touchstart',
        (event) => {
          scrub = null;
          if (event.touches.length !== 1) return;
          const touch = event.touches[0];
          const first = grid.firstElementChild;
          if (!first) return;
          const rect = grid.getBoundingClientRect();
          const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
          const pitch = first.getBoundingClientRect().width + gap;
          const row = Math.floor(
            ((touch.clientY - rect.top) * 7) / (rect.height + gap)
          );
          if (row < 0 || row >= 7 || pitch <= 0) return;
          foley.unlock();
          scrub = {
            x: touch.clientX,
            y: touch.clientY,
            scroll: matrix.scrollLeft,
            row,
            last: -1,
            pitch,
            left: rect.left,
          };
        },
        { passive: true }
      );
      const playAt = (x: number) => {
        if (!scrub) return;
        const column = Math.floor((x - scrub.left) / scrub.pitch);
        if (column === scrub.last) return;
        scrub.last = column;
        const cell = grid.children[column]?.children[scrub.row];
        if (cell instanceof HTMLButtonElement) inspectCell(cell, false);
      };
      grid.addEventListener(
        'touchmove',
        (event) => {
          if (!scrub || event.touches.length !== 1) return;
          const finger = event.touches[0];
          const dx = finger.clientX - scrub.x;
          const dy = finger.clientY - scrub.y;
          if (Math.abs(dy) > Math.max(8, Math.abs(dx))) {
            scrub = null;
            return;
          }
          // A wide screen or the end of the scroller has no more weeks to pan.
          if (
            Math.abs(dx) > 8 &&
            (matrix.scrollWidth <= matrix.clientWidth ||
              (matrix.scrollLeft === 0 && dx > 0) ||
              (matrix.scrollLeft + matrix.clientWidth >=
                matrix.scrollWidth - 1 &&
                dx < 0))
          ) {
            playAt(finger.clientX + matrix.scrollLeft - scrub.scroll);
          }
        },
        { passive: true }
      );
      matrix.addEventListener(
        'scroll',
        () => {
          if (scrub && Math.abs(matrix.scrollLeft - scrub.scroll) > 5)
            playAt(scrub.x + matrix.scrollLeft - scrub.scroll);
        },
        { passive: true }
      );
      const release = () => {
        scrub = null;
      };
      grid.addEventListener('touchend', release, { passive: true });
      grid.addEventListener('touchcancel', release, { passive: true });
    }
  }

  // 6. Journey Contact Sheet -> Arc-Style Playing Cards + Global Full-Screen Zoomable Lightbox
  const lbTriggers = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-lightbox-open]')
  );

  if (lbTriggers.length > 0) {
    const slides = lbTriggers.map((t) => ({
      src: t.dataset.lbSrc ?? '',
      alt: t.dataset.lbAlt ?? '',
      title: t.dataset.lbTitle ?? '',
      tag: t.dataset.lbTag ?? '',
      detail: t.dataset.lbDetail ?? '',
    }));

    lbTriggers.forEach((btn, idx) => {
      bindCardSound(btn, 1 + (idx % 6) * 0.03);
      const printCard = btn.closest<HTMLElement>('.print-card');
      if (
        printCard &&
        finePointer &&
        !reduced &&
        printCard.dataset.cardBound !== 'true'
      ) {
        printCard.dataset.cardBound = 'true';
        bindCardTilt(printCard, (px, py) => {
          const rotY = (px - 0.5) * 11;
          const rotX = -(py - 0.5) * 11;
          printCard.style.transform = `perspective(820px) rotate(0deg) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-7px)`;
        });
      }

      if (btn.dataset.bound === 'true') return;
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        window.dispatchEvent(
          new CustomEvent('vernier:lightbox-open', {
            detail: { slides, index: idx, source: btn },
          })
        );
      });
    });
  }

  // 7. Randomize Standout Film Reel order on every visit across both seamless duplicate strips
  const reelTrack = document.querySelector<HTMLElement>('[data-film-reel]');
  if (reelTrack && reelTrack.dataset.shuffled !== 'true') {
    reelTrack.dataset.shuffled = 'true';
    const strips = Array.from(
      reelTrack.querySelectorAll<HTMLElement>('[data-film-strip]')
    );
    if (strips.length === 2) {
      const primaryCells = Array.from(strips[0].children) as HTMLElement[];
      const cloneCells = Array.from(strips[1].children) as HTMLElement[];
      if (
        primaryCells.length > 1 &&
        primaryCells.length === cloneCells.length
      ) {
        const order = primaryCells.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = order[i];
          order[i] = order[j];
          order[j] = tmp;
        }
        order.forEach((origIdx, newPos) => {
          const code = `${String(newPos + 1).padStart(2, '0')}A`;
          const pCell = primaryCells[origIdx];
          const cCell = cloneCells[origIdx];
          const pCode = pCell.querySelector('.film-edge-code');
          const cCode = cCell.querySelector('.film-edge-code');
          if (pCode) pCode.textContent = code;
          if (cCode) cCode.textContent = code;
          strips[0].appendChild(pCell);
          strips[1].appendChild(cCell);
        });
      }
    }
  }

  // The right sprocket clicks when a new poster crosses the gate. Observe
  // geometry rather than running a second animation or a drifting interval.
  const gate = reelTrack?.parentElement;
  if (gate && reelTrack && !gate.dataset.gateBound) {
    gate.dataset.gateBound = 'true';
    // Hybrid screens can report different hover capabilities in CSS and JS.
    const hoverGate = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' && finePointer)
        gate.toggleAttribute('data-inspecting', event.type === 'pointerenter');
    };
    gate.addEventListener('pointerenter', hoverGate);
    gate.addEventListener('pointerleave', hoverGate);
    gate.addEventListener('pointercancel', hoverGate);
    const controller = new AbortController();
    const { signal } = controller;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let primed = false;
    let frame = 0;
    const running = () =>
      !document.hidden &&
      !motion.matches &&
      reelTrack
        .getAnimations()
        .some((animation) => animation.playState === 'running');
    const sync = () => {
      frame = 0;
      if (!visible || !running()) {
        foley.setTransport(0, visible && !document.hidden && !motion.matches);
        return;
      }
      const rect = gate.getBoundingClientRect();
      foley.setTransport(reelLevel(rect.top, rect.height, innerHeight));
    };
    const requestSync = () => {
      if (visible && !frame) frame = requestAnimationFrame(sync);
    };
    const perforations = new IntersectionObserver(
      (entries) => {
        if (primed && visible && running()) {
          for (const entry of entries) {
            if (
              entry.intersectionRatio >= 0.5 &&
              entry.boundingClientRect.left > (entry.rootBounds?.left ?? 0) + 1
            )
              foley.transportStep(entry.target.tagName === 'I');
          }
        }
        primed = true;
      },
      { root: gate, threshold: 0.5 }
    );
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      perforations.disconnect();
      primed = false;
      if (visible) {
        reelTrack
          .querySelectorAll('.film-cell, .film-perf-strip.top i')
          .forEach((cell) => perforations.observe(cell));
      }
      if (frame) cancelAnimationFrame(frame);
      sync();
    });
    visibility.observe(gate);
    const unsubscribe = foley.subscribe(requestSync);
    window.addEventListener('scroll', requestSync, { passive: true, signal });
    window.addEventListener('resize', requestSync, { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) foley.setTransport(0);
        else requestSync();
      },
      { signal }
    );
    motion.addEventListener('change', requestSync, { signal });
    for (const name of [
      'pointerenter',
      'pointerleave',
      'pointercancel',
      'focusin',
      'focusout',
    ])
      gate.addEventListener(name, requestSync, { signal });
    document.addEventListener(
      'astro:before-swap',
      () => {
        controller.abort();
        unsubscribe();
        cancelAnimationFrame(frame);
        foley.setTransport(0);
        visibility.disconnect();
        perforations.disconnect();
        gate.removeEventListener('pointerenter', hoverGate);
        gate.removeEventListener('pointerleave', hoverGate);
        gate.removeEventListener('pointercancel', hoverGate);
        gate.removeAttribute('data-inspecting');
        delete gate.dataset.gateBound;
      },
      { once: true }
    );
  }

  // 8. Contact Portal Copy Email
  document
    .querySelectorAll<HTMLButtonElement>('[data-copy-email]')
    .forEach((btn) => {
      if (btn.dataset.bound === 'true') return;
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        const email = btn.dataset.copyEmail ?? '';
        foley.confirm();
        navigator.clipboard?.writeText(email).catch(() => undefined);
        window.__vernierToast?.(`Copied ${email}`);
      });
    });
}
