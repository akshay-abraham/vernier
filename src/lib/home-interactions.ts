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
    copy: 'Logging 215+ watched films and reading The Economist every week.',
  },
};

let stackScrollCleanup: (() => void) | null = null;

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

  dialButtons.forEach((btn) => {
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

      foley.detent(1.06);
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

  // 2. Optical Portrait 3D Tilt & Azimuth Readout (desktop hover devices only)
  const card = document.getElementById('specimenCard');
  const azEl = document.getElementById('specimenAzimuth');
  if (card && finePointer && !reduced && card.dataset.bound !== 'true') {
    card.dataset.bound = 'true';

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      const rotY = nx * 6.5;
      const rotX = -ny * 6.5;
      card.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;

      if (azEl) {
        const az = Math.round((nx + 1) * 0.5 * 360)
          .toString()
          .padStart(3, '0');
        const el = Math.round(ny * -45);
        azEl.textContent = `AZ ${az}° · EL ${el >= 0 ? `+${el}` : el}°`;
      }
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = 'rotateX(0deg) rotateY(0deg)';
      if (azEl) azEl.textContent = 'AZ 095° · EL +12°';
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

    const updateStackDepth = () => {
      rafId = 0;
      const vh = window.innerHeight || 800;
      for (let i = 0; i < dossierCards.length; i++) {
        const current = dossierCards[i];
        const next = dossierCards[i + 1];
        if (!next) {
          current.style.setProperty('--stack-scale', '1');
          continue;
        }
        const curRect = current.getBoundingClientRect();
        const nextRect = next.getBoundingClientRect();
        // Progress 0 -> 1 as next card rises over current sticky card
        const overlap = Math.min(
          1,
          Math.max(0, (curRect.bottom - nextRect.top) / (vh * 0.58))
        );
        const scale = 1 - overlap * 0.042;
        current.style.setProperty('--stack-scale', scale.toFixed(4));
      }
    };

    const onScroll = () => {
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
  }
}
