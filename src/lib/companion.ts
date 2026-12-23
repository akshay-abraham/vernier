import { get, writable } from 'svelte/store';

export const pets = ['Pip', 'Wisp'] as const;
export type Pet = (typeof pets)[number];
export interface Collection {
  owned: Pet[];
  active: Pet[];
}
export const collection = writable<Collection>({ owned: [], active: [] });
const key = 'vernier:companions';
let ready = false;

export function restorePet() {
  if (ready) return;
  ready = true;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    const owned = pets.filter(
      (p) =>
        saved?.owned?.includes(p) ||
        (!saved && sessionStorage.getItem('vernier:pet') === p)
    );
    collection.set({
      owned,
      active: owned.filter((p) => !saved || saved.active?.includes(p)),
    });
  } catch {
    /* Storage is optional. */
  }
}
function save(value: Collection) {
  collection.set(value);
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* In-memory collection survives client navigation. */
  }
}
export function drawPet(owned: readonly Pet[], roll = Math.random()) {
  const missing = pets.filter((p) => !owned.includes(p));
  const pool = missing.length ? missing : pets;
  return pool[Math.floor(roll * pool.length)];
}
export function setCompanion(mode: string) {
  restorePet();
  if (mode === 'off') {
    save({ ...get(collection), active: [] });
    return;
  }
  if (mode === 'cat' || mode === 'wisp')
    welcome(mode === 'cat' ? 'Pip' : 'Wisp');
}
export function reward() {
  restorePet();
  return welcome(drawPet(get(collection).owned));
}
function welcome(name: Pet) {
  restorePet();
  const { owned, active } = get(collection);

  save({
    owned: [...new Set([...owned, name])],
    active: [...new Set([...active, name])],
  });
  return name;
}
export function togglePet(name: Pet) {
  const { owned, active } = get(collection);
  if (owned.includes(name))
    save({
      owned,
      active: active.includes(name)
        ? active.filter((p) => p !== name)
        : [...active, name],
    });
}
export function nextNote(pattern: readonly number[], roll = Math.random()) {
  const choices = [0, 1, 2, 3].filter((i) => pattern.at(-1) !== i);
  return choices[Math.floor(roll * choices.length)];
}
