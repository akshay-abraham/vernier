import { getFoley } from '@/lib/foley';

export function bootProjectsCatalog(): void {
  if (typeof window === 'undefined') return;

  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-discipline-filter]')
  );
  const cards = Array.from(
    document.querySelectorAll<HTMLElement>('[data-project-card]')
  );
  const countEl = document.getElementById('projectsVisibleCount');

  if (buttons.length === 0 || cards.length === 0) return;

  const foley = getFoley();

  const applyFilter = (discipline: string, withAudio: boolean) => {
    let visible = 0;
    for (const card of cards) {
      const cardDisc = card.dataset.discipline ?? '';
      const match = discipline === 'all' || cardDisc === discipline;
      card.classList.toggle('is-hidden', !match);
      if (match) visible++;
    }

    for (const btn of buttons) {
      const active = (btn.dataset.disciplineFilter ?? 'all') === discipline;
      btn.setAttribute('aria-pressed', String(active));
    }

    if (countEl) {
      countEl.textContent = `SHOWING ${String(visible).padStart(2, '0')} OF ${String(cards.length).padStart(2, '0')} SYSTEMS`;
    }

    if (withAudio) {
      const activeIdx = Math.max(
        0,
        buttons.findIndex(
          (b) => (b.dataset.disciplineFilter ?? 'all') === discipline
        )
      );
      foley.detent(0.94 + activeIdx * 0.055);
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: window.innerWidth * 0.5,
            y: 260,
            strength: 0.72,
          },
        })
      );
    }
  };

  buttons.forEach((btn) => {
    if (btn.dataset.bound === 'true') return;
    btn.dataset.bound = 'true';
    btn.addEventListener('click', () => {
      const target = btn.dataset.disciplineFilter ?? 'all';
      applyFilter(target, true);
      const url = new URL(window.location.href);
      if (target === 'all') url.searchParams.delete('discipline');
      else url.searchParams.set('discipline', target);
      window.history.replaceState(window.history.state, '', url.toString());
    });
  });

  // Honor initial ?discipline= query parameter
  const initial =
    new URLSearchParams(window.location.search).get('discipline') ?? 'all';
  const valid = buttons.some((b) => b.dataset.disciplineFilter === initial)
    ? initial
    : 'all';
  applyFilter(valid, false);
}
