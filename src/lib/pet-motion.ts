import type { Spot } from './pet-stage';

export function flight(
  from: Spot,
  to: Spot,
  style: 'jump' | 'drift' | 'vanish' | 'rush'
) {
  const bend = Math.random() < 0.5 ? -1 : 1;
  const height = Math.min(105, Math.max(0, Math.min(from.y, to.y) - 72));
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20,
      wave = Math.sin(Math.PI * t),
      swing = Math.sin(2 * Math.PI * t);
    const progress = t;
    const x = from.x + (to.x - from.x) * t;
    let y = from.y + (to.y - from.y) * progress;
    let angle = 0;
    if (style === 'jump') y -= height * 4 * t * (1 - t);
    else {
      y += bend * (style === 'rush' ? 95 * swing : 54 * wave);
      angle = bend * wave * 16;
      if (style === 'rush') {
        const direction = Math.sign(to.x - from.x);
        angle = direction * (38 * wave - 18 * swing);
      }
    }
    const stretch = style === 'rush' ? 1 + 0.32 * wave ** 4 : 1;
    return {
      transform: `translate3d(${x}px,${Math.max(72, y)}px,0) rotate(${angle}deg) scale(${stretch},${1 / stretch})`,
      opacity: style === 'vanish' ? Math.max(0, 1 - 2 * wave) : 1,
    };
  });
}

export function shuffleCycle<T>(choices: readonly T[]) {
  let bag: T[] = [],
    last: T | undefined;
  return () => {
    if (!bag.length) bag = [...choices];
    const pool = bag.length > 1 ? bag.filter((v) => v !== last) : bag;
    last = pool[Math.floor(Math.random() * pool.length)];
    bag.splice(bag.indexOf(last), 1);
    return last;
  };
}

// Page-space coordinates survive scroll bursts and direction reversals.
export function catchUp(
  originY: number,
  scrollTop: number,
  height: number,
  size: number,
  ghost: boolean
) {
  const relative = originY - scrollTop;
  const down = relative < 65;
  const gap = Math.max(0, -relative, relative - height);
  const far = gap > height * 0.42;
  const screens = Math.min(4, gap / height);
  return {
    down,
    far,
    entry: down ? -size * 2 : height + size,
    delay: Math.round((ghost ? 75 : 140) + screens * (ghost ? 160 : 290)),
    duration: Math.round(
      (ghost ? 680 : down && far ? 1600 : 900) + screens * 150
    ),
  };
}

export function entryFrames(
  start: Spot,
  end: Spot,
  style: 'rush' | 'drift' | 'vanish' | 'jump' | 'drop' | 'chute',
  width: number
) {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24,
      wave = Math.sin(Math.PI * t);
    const progress =
      style === 'drop' ? t * t : style === 'chute' ? t : 1 - (1 - t) ** 2;
    const bend =
      style === 'rush'
        ? Math.sin(2 * Math.PI * t) * width * 0.23
        : style === 'chute'
          ? Math.sin(2 * Math.PI * t) * 23
          : 0;
    const x = start.x + (end.x - start.x) * t + bend;
    const y =
      start.y +
      (end.y - start.y) * progress -
      (style === 'jump' ? wave * 48 : 0);
    const angle = wave * (style === 'rush' ? 42 : style === 'jump' ? -10 : 8);
    return {
      transform: `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) rotate(${angle}deg)`,
      opacity: style === 'vanish' ? Math.max(0, 1 - 1.4 * wave) : 1,
    };
  });
}
