import type { Spot } from './pet-stage';

export function flight(
  from: Spot,
  to: Spot,
  style: 'jump' | 'drift' | 'vanish' | 'rush' | 'chute' | 'drop'
) {
  const bend = Math.random() < 0.5 ? -1 : 1;
  const height = Math.min(105, Math.max(0, Math.min(from.y, to.y) - 72));
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20,
      wave = Math.sin(Math.PI * t),
      swing = Math.sin(2 * Math.PI * t);
    const progress = style === 'drop' ? t * t : t;
    let x = from.x + (to.x - from.x) * t;
    let y = from.y + (to.y - from.y) * progress;
    let angle = 0;
    if (style === 'jump') y -= height * 4 * t * (1 - t);
    else if (style === 'chute') {
      x += 24 * swing;
      angle = 12 * swing;
    } else if (style === 'drop') angle = bend * 32 * wave;
    else {
      y += bend * (style === 'rush' ? 95 * swing : 54 * wave);
      angle = bend * wave * 16;
    }
    return {
      transform: `translate3d(${x}px,${Math.max(72, y)}px,0) rotate(${angle}deg)`,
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
