import { expect, it } from 'vitest';
import { drawPet, nextNote, pets } from '../src/lib/companion';
it('draws either pet first, then guarantees the missing one', () => {
  expect(drawPet([], 0)).toBe('Pip');
  expect(drawPet([], 0.999)).toBe('Wisp');
  for (const pet of pets) expect(drawPet([pet])).not.toBe(pet);
  expect(pets).toContain(drawPet(pets));
});
it('uses all four keys and avoids ambiguous repeated cues', () => {
  const rolls = [0, 0.25, 0.5, 0.75];
  expect(rolls.map((r) => nextNote([], r))).toEqual([0, 1, 2, 3]);
  for (let i = 0; i < 4; i++)
    for (const r of rolls) expect(nextNote([i], r)).not.toBe(i);
});
