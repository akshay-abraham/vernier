import { afterEach, expect, it } from 'vitest';
import { leave, neighbor, reserve } from '../src/lib/pet-stage';

afterEach(() => {
  leave('Pip');
  leave('Wisp');
});

it.each([
  [320, 568, 54],
  [390, 844, 54],
  [1366, 768, 68],
])(
  'separates the same landing at %i px and follows a moving ledge',
  (width, height, size) => {
    const point = { x: width / 2, y: 210 };
    const cat = reserve('Pip', point, size, width, height);
    const ghost = reserve('Wisp', point, size, width, height);
    expect(Math.abs(ghost.x - cat.x)).toBeGreaterThan(size + 20);
    const moved = reserve(
      'Pip',
      { x: cat.x, y: cat.y - 32 },
      size,
      width,
      height
    );
    expect(moved).toEqual({ x: cat.x, y: cat.y - 32 });
    expect(neighbor('Wisp')).toEqual(moved);
    leave('Pip');
    expect(neighbor('Wisp')).toBeUndefined();
  }
);

it('keeps the second pet inside the visible area near the right edge', () => {
  const spot = { x: 600, y: 990 };
  const first = reserve('Wisp', spot, 54, 320, 568);
  const second = reserve('Pip', spot, 54, 320, 568);
  expect(first.x).toBeLessThanOrEqual(320 - 54);
  expect(second.x).toBeLessThan(first.x - 54);
  expect(second.y).toBeLessThanOrEqual(568 - 54);
});
