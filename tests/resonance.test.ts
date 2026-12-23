import { expect, it } from 'vitest';
import { responseFor } from '../src/lib/companion';
it('plays the same melody with three different response rules', () => {
  const melody = Object.freeze([0, 2, 1, 0, 2]);
  expect(responseFor('Pip', melody)).toEqual([0, 2, 1, 0, 2]);
  expect(responseFor('Wisp', melody)).toEqual([2, 0, 1, 2, 0]);
  expect(responseFor('Fold', melody)).toEqual([2, 0, 1, 2, 0]);
  expect(responseFor('Fold', [1, 2, 2])).toEqual([1, 0, 0]);
  expect(responseFor('Wisp', [1, 2, 2])).toEqual([2, 2, 1]);
});
