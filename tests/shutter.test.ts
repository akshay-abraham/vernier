import { afterEach, expect, it, vi } from 'vitest';
import { bootShutter } from '../src/lib/shutter';

vi.mock('../src/lib/foley', () => ({
  getFoley: () => ({
    paperSweep: vi.fn(),
    isEnabled: () => true,
    bootOpen: vi.fn(),
  }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(reduced = false, armed = false) {
  vi.useFakeTimers();
  const animation = Promise.withResolvers<void>();
  const swap = Promise.withResolvers<void>();
  const closing = Promise.withResolvers<void>();
  const blade = {
    getAnimations: () => [
      {
        finished:
          shutter.dataset.state === 'closing'
            ? closing.promise
            : animation.promise,
      },
    ],
  };
  const button = { animate: vi.fn(), focus: vi.fn() };
  const shutter = Object.assign(new EventTarget(), {
    dataset: {} as Record<string, string>,
    style: { setProperty: vi.fn() },
    setAttribute: vi.fn(),
    removeAttribute: vi.fn(),
    querySelector: () => button,
    querySelectorAll: () => [blade, blade],
  });
  const transit = { dataset: {}, textContent: '' };
  const doc = Object.assign(new EventTarget(), {
    documentElement: { dataset: armed ? { vernierBoot: 'armed' } : {} },
    getElementById: (id: string) =>
      id === 'vernierTransit'
        ? transit
        : id === 'vernierShutter'
          ? shutter
          : id === 'vernierShutterLabel'
            ? { animate: vi.fn() }
            : null,
  });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout }));
  vi.stubGlobal('location', { pathname: '/' });
  vi.stubGlobal('innerWidth', 1440);
  vi.stubGlobal('innerHeight', 900);
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  bootShutter();
  const navigate = (
    loader: () => Promise<void> = async () => {},
    signal?: AbortSignal
  ) => {
    const event = Object.assign(new Event('astro:before-preparation'), {
      to: new URL('https://example.org/projects'),
      loader,
      signal,
    });
    doc.dispatchEvent(event);
    return event.loader();
  };
  const startSwap = () =>
    doc.dispatchEvent(
      Object.assign(new Event('astro:before-swap'), {
        viewTransition: { finished: swap.promise },
      })
    );
  return {
    click: () => shutter.dispatchEvent(new Event('click')),
    transit,
    closing,
    navigate,
    startSwap,
    swap,
    animation,
    state: () => shutter.dataset.state,
  };
}

it('keeps the blades closed through the swap, then waits for the opening to finish', async () => {
  const s = setup();
  const swapped = vi.fn(s.startSwap);
  const loading = s.navigate().then(swapped);
  await vi.advanceTimersByTimeAsync(300);
  expect(swapped).not.toHaveBeenCalled();
  s.closing.resolve();
  await loading;
  await vi.advanceTimersByTimeAsync(800);
  expect(s.state()).toBe('latched');
  s.swap.resolve();
  await vi.advanceTimersByTimeAsync(800);
  expect(s.state()).toBe('opening');
  s.animation.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.state()).toBeUndefined();
});

it('does not let a stale swap open a newer navigation', async () => {
  const s = setup();
  s.navigate();
  s.startSwap();
  s.navigate();
  s.swap.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.state()).toBe('closing');
});

it('skips motion for reduced motion visitors', async () => {
  const s = setup(true);
  s.navigate();
  s.startSwap();
  s.swap.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.state()).toBeUndefined();
});

it('releases the first visit at four seconds and keeps it visible through the full animation', async () => {
  const s = setup(false, true);
  await vi.advanceTimersByTimeAsync(3999);
  expect(s.state()).toBeUndefined();
  await vi.advanceTimersByTimeAsync(561);
  expect(s.state()).toBe('release');
  s.animation.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.state()).toBeUndefined();
});

it('opens immediately on click and cancels the automatic release', async () => {
  const s = setup(false, true);
  s.click();
  expect(s.state()).toBe('release');
  s.animation.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.state()).toBeUndefined();
  await vi.advanceTimersByTimeAsync(4000);
  expect(s.state()).toBeUndefined();
});

it('marks a slow route, releases the current page, then closes again when ready', async () => {
  const s = setup();
  const gate = Promise.withResolvers<void>();
  const loading = s.navigate(() => gate.promise);
  s.closing.resolve();
  await vi.advanceTimersByTimeAsync(499);
  expect(s.transit.textContent).toBe('');
  await vi.advanceTimersByTimeAsync(1);
  expect(s.transit.textContent).toBe('In transit');
  await vi.advanceTimersByTimeAsync(7500);
  expect(s.state()).toBe('opening');
  expect(s.transit.textContent).toContain('Still loading PROJECTS');
  s.animation.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(s.state()).toBeUndefined();
  gate.resolve();
  await loading;
  expect(s.state()).toBe('latched');
  expect(s.transit.textContent).toBe('');
});

it('does not let a superseded load clear the active status', async () => {
  const s = setup();
  const first = Promise.withResolvers<void>();
  const second = Promise.withResolvers<void>();
  const old = s.navigate(() => first.promise);
  s.closing.resolve();
  await vi.advanceTimersByTimeAsync(700);
  const active = s.navigate(() => second.promise);
  await vi.advanceTimersByTimeAsync(600);
  first.resolve();
  await old;
  expect(s.transit.textContent).toBe('In transit');
  second.resolve();
  await active;
  expect(s.transit.textContent).toBe('');
  expect(s.state()).toBe('latched');
});

it('clears the transit status on abort and ignores late completion', async () => {
  const s = setup();
  const gate = Promise.withResolvers<void>();
  const controller = new AbortController();
  const loading = s.navigate(() => gate.promise, controller.signal);
  s.closing.resolve();
  await vi.advanceTimersByTimeAsync(700);
  controller.abort();
  s.animation.resolve();
  await vi.advanceTimersByTimeAsync(9000);
  gate.resolve();
  await loading;
  expect(s.transit.textContent).toBe('');
  expect(s.state()).toBeUndefined();
});

it('recovers the visible page when a loader throws', async () => {
  const s = setup();
  await expect(
    s.navigate(async () => {
      throw new Error('unavailable');
    })
  ).rejects.toThrow('unavailable');
  s.animation.resolve();
  await vi.advanceTimersByTimeAsync(9000);
  expect(s.transit.textContent).toBe('');
  expect(s.state()).toBeUndefined();
});
