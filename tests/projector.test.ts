import { expect, it } from 'vitest';
import { reelLevel } from '../src/lib/projector';

it('fades at both edges of the viewport and peaks at the centre', () => {
  expect(reelLevel(-200, 200, 800)).toBe(0);
  expect(reelLevel(780, 200, 800)).toBe(0);
  expect(reelLevel(-100, 200, 800)).toBeCloseTo(reelLevel(700, 200, 800));
  expect(reelLevel(0, 200, 800)).toBeGreaterThan(reelLevel(-100, 200, 800));
  expect(reelLevel(300, 200, 800)).toBe(1);
  expect(reelLevel(300, 0, 800)).toBe(0);
});
