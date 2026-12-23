import { expect, it } from 'vitest';
import { flight, shuffleCycle } from '../src/lib/pet-motion';

it('uses every route before recycling and avoids immediate repeats', () => {
  const pick = shuffleCycle(['drift', 'rush', 'vanish']);
  const paths = Array.from({ length: 60 }, () => pick());
  for (let i = 0; i < paths.length; i += 3) {
    expect(new Set(paths.slice(i, i + 3)).size).toBe(3);
    if (i) expect(paths[i]).not.toBe(paths[i - 1]);
  }
});

it('returns to full opacity after crossing the page invisibly', () => {
  const frames = flight({ x: 120, y: 250 }, { x: 300, y: 420 }, 'vanish');
  expect(frames[0].opacity).toBe(1);
  expect(frames[10].opacity).toBe(0);
  expect(frames.at(-1)?.opacity).toBeCloseTo(1);
});
