import { expect, it } from 'vitest';
import { FrameClock } from '../src/lib/frame-clock';

it.each([
  [60, 60],
  [60, 30],
  [120, 60],
  [144, 60],
])('paces %i Hz displays at %i fps', (hz, fps) => {
  const clock = new FrameClock();
  clock.reset(0);
  const samples = Array.from({ length: hz * 10 }, (_, i) =>
    clock.step(Math.round(((i + 1) * 10000) / hz) / 10, fps)
  ).filter(Boolean);
  expect(Math.abs(samples.length - fps * 10)).toBeLessThanOrEqual(1);
  expect(clock.step(30000, fps)).toBe(0.05);
});
