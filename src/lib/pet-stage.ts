import type { Pet } from './companion';

export interface Spot {
  x: number;
  y: number;
}
const spots = new Map<Pet, Spot>();
export function neighbor(name: Pet) {
  return spots.get(name === 'Pip' ? 'Wisp' : 'Pip');
}
export function leave(name: Pet) {
  spots.delete(name);
}
export function reserve(
  name: Pet,
  target: Spot,
  size: number,
  width: number,
  height: number
) {
  const other = neighbor(name);
  const gap = size + Math.max(26, Math.min(70, width * 0.09));
  const xMin = 8,
    xMax = width - size - 8;
  const yMin = 72,
    yMax = height - size - 12;
  let x = Math.min(xMax, Math.max(xMin, target.x));
  let y = Math.min(yMax, Math.max(yMin, target.y));
  if (other && Math.abs(other.y - y) < gap && Math.abs(other.x - x) < gap) {
    const left = other.x - gap,
      right = other.x + gap;
    if (
      left >= xMin &&
      (right > xMax || x < other.x || (x === other.x && name === 'Pip'))
    )
      x = left;
    else if (right <= xMax) x = right;
    else
      y = other.y - gap >= yMin ? other.y - gap : Math.min(yMax, other.y + gap);
  }
  const spot = { x: Math.round(x), y: Math.round(y) };
  spots.set(name, spot);
  return spot;
}

// One observer set for both actors. Re-read only the two occupied surfaces.
const followers = new Set<() => void>();
let disconnect: (() => void) | undefined;
export function followLayout(update: () => void) {
  followers.add(update);
  if (!disconnect) {
    let frame = 0;
    const refresh = () => {
      frame = 0;
      followers.forEach((fn) => fn());
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(refresh);
    };
    const resize = new ResizeObserver(schedule);
    const mutation = new MutationObserver(schedule);
    const connect = () => {
      resize.disconnect();
      mutation.disconnect();
      const main = document.querySelector('main');
      if (!main) return;
      resize.observe(main);
      main
        .querySelectorAll(
          '.patch-console,.patch-bank-rack,.catalog-grid,.sr-poster-grid'
        )
        .forEach((el) => resize.observe(el));
      mutation.observe(main, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-pressed', 'hidden', 'open'],
      });
      schedule();
    };
    const events = new AbortController();
    const { signal } = events;
    window.addEventListener('scroll', schedule, { passive: true, signal });
    window.addEventListener('resize', schedule, { signal });
    document.addEventListener('astro:page-load', connect, { signal });
    document.addEventListener('transitionend', schedule, { signal });
    connect();
    disconnect = () => {
      events.abort();
      resize.disconnect();
      mutation.disconnect();
      cancelAnimationFrame(frame);
    };
  }
  return () => {
    followers.delete(update);
    if (!followers.size) {
      disconnect?.();
      disconnect = undefined;
    }
  };
}
