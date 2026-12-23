import type { Pet } from './companion';
import type { Cue } from './companion-sound';

export type Mood = Cue | 'walk' | 'sit';
const lines: Partial<Record<Mood, [string[], string[]]>> = {
  fall: [
    ['I meant to do that.', 'Eight lives left.', 'Nobody saw that.'],
    ['I dropped my shadow.', 'Wrong floor!'],
  ],
  tired: [
    ['Wait for me…', 'Tiny legs, remember?', 'One stair at a time.'],
    ['Even ghosts need a breather.', 'Slow haunt, please.'],
  ],
  love: [
    ['Prrrrrr.', 'Right behind the ears.', 'You can stay.'],
    ['You felt that?', 'Warm hands!'],
  ],
  annoyed: [
    ['Easy on the whiskers.', 'One paw at a time.'],
    ['I was being mysterious.', 'You’re scaring me!'],
  ],
  near: [
    ['Is that a string?', 'Pounce?', 'I see you.'],
    ['Behind you.', 'Can you see me?'],
  ],
  sleep: [
    ['Five more minutes.', 'Wake me for breakfast.'],
    ['Night shift.', 'Boo… tomorrow.'],
  ],
  possess: [[], ['I moved it.', 'Haunted edition.', 'Did that just move?']],
  peek: [
    ['Good view up here.'],
    ['Boo!', 'Found you!', 'Just passing through.'],
  ],
  climb: [['Wall privileges.', 'Almost there!'], []],
  arrive: [
    ['Got a window seat?', 'Coming through!'],
    ['New room to haunt.', 'I know a shortcut.'],
  ],
  play: [
    ['Again!', 'You found my tune.'],
    ['That’s my song!', 'An encore?'],
  ],
};
const places: [string, string[], string[]][] = [
  [
    '.gh-chassis',
    ['So many tiny boxes.', 'I stepped on Tuesday.'],
    ['A year of little windows.', 'I haunt the quiet squares.'],
  ],
  [
    '.sr-card,.cinema-ribbon-card',
    ['Save me a seat.', 'Is there popcorn?'],
    ['I do my own stunts.', 'No spoilers.'],
  ],
  [
    '.print-card,.vf-aperture,.specimen-hit-area',
    ['My good side, please.', 'Hold still…'],
    ['Photobomb!', 'I blinked.'],
  ],
  [
    '.patch-bank-rack,.patch-console',
    ['Clicky keys.', 'Can I sit on this keyboard?'],
    ['Is this plugged in?', 'Ghost in the machine.'],
  ],
  [
    '.dossier-card,.catalog-card,.plate-bezel',
    ['This box fits.', 'I’ll check the next one.'],
    ['Loose screws?', 'I live in the margins.'],
  ],
  [
    '.resume-sheet,.links-rail',
    ['Add professional napper.', 'I can be a reference.'],
    ['I left invisible ink.', 'No paper trail.'],
  ],
  [
    '.economist-card',
    ['Save me the crossword.', 'I like the rustle.'],
    ['A page turner.', 'I read through it.'],
  ],
  [
    '.vernier-footer',
    ['End of the line.', 'Back up we go?'],
    ['The floor is haunted.', 'We made it.'],
  ],
];

let quietUntil = 0;
const spoken = new Map<string, number>();
export function speech(name: Pet) {
  return (mood: Mood, el?: Element) => {
    const now = performance.now();
    if (now < quietUntil || Math.random() > 0.28) return '';
    const ghost = name === 'Wisp';
    const place = el && places.find(([selector]) => el.matches(selector));
    const hour = new Date().getHours();
    const night = hour >= 22 || hour < 6;
    const options =
      mood === 'arrive' && hour >= 6 && hour < 10
        ? ghost
          ? ['Sunlight again?', 'Dawn patrol.']
          : ['Breakfast?', 'A sunny windowsill!']
        : mood === 'arrive' && night
          ? ghost
            ? ['My kind of hour.', 'Midnight patrol.']
            : ['Still awake?', 'Quiet paws tonight.']
          : place && ['walk', 'leap', 'swoop', 'sit'].includes(mood)
            ? place[ghost ? 2 : 1]
            : lines[mood]?.[ghost ? 1 : 0];
    const fresh = options?.filter((line) => now >= (spoken.get(line) ?? 0));
    if (!fresh?.length) return '';
    const line = fresh[Math.floor(Math.random() * fresh.length)];
    spoken.set(line, now + 3600000);
    quietUntil = now + 65000 + Math.random() * 45000;
    return line;
  };
}

// Sample the visible page instead of measuring every poster or grid cell.
const surfaces =
  '.gh-chassis,.print-card,.sr-card,.plate-bezel,.vf-aperture,.patch-bank-rack,.patch-console,.specimen-hit-area,.dossier-card,.catalog-card,.cinema-ribbon-card,.economist-card,.links-rail,.resume-sheet,.vernier-footer,main article,main section';
export function landing(x: number, y: number, avoid?: Element) {
  const w = innerWidth,
    h = innerHeight;
  const seen = new Set<Element>();
  for (const [px, py] of [
    [x, y],
    [w * 0.23, h * 0.58],
    [w * 0.77, h * 0.6],
    [w * 0.5, h * 0.82],
    [w * 0.5, h * 0.35],
  ]) {
    const tile = document.elementFromPoint(px, py)?.closest(surfaces);
    if (!tile || tile === avoid || seen.has(tile)) continue;
    seen.add(tile);
    const r = tile.getBoundingClientRect();
    if (
      r.width < 90 ||
      r.right < 65 ||
      r.left > w - 65 ||
      r.top < 140 ||
      r.top > h - 48
    )
      continue;
    return { tile, r };
  }
}
