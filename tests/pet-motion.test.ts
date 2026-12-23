import { expect, it } from 'vitest';
import {
  catchUp,
  entryFrames,
  flight,
  shuffleCycle,
} from '../src/lib/pet-motion';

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

it('keeps a longer scroll behind and enters from the correct side', () => {
  const near = catchUp(500, 590, 800, 54, false);
  const far = catchUp(500, 2600, 800, 54, false);
  expect(far.delay).toBeGreaterThan(near.delay);
  expect(far.far).toBe(true);
  expect(far.entry).toBeLessThan(0);
  expect(catchUp(2600, 500, 800, 54, true).entry).toBeGreaterThan(800);
});
it('accelerates a short fall and brakes a powered ascent', () => {
  const from = { x: 30, y: 0 },
    to = { x: 30, y: 400 };
  expect(entryFrames(from, to, 'drop', 390)[12].transform).toContain(
    '30px,100px'
  );
  expect(entryFrames(to, from, 'jump', 390)[12].transform).toContain(
    '30px,52px'
  );
});
