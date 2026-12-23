import { writable } from 'svelte/store';

export const pets = ['Pip', 'Wisp', 'Fold'] as const;
export type Pet = (typeof pets)[number];
export const companion = writable<Pet | null>(null);
const key = 'vernier:pet';

export function restorePet() {
  try {
    const saved = sessionStorage.getItem(key);
    companion.set(pets.find((name) => name === saved) ?? null);
  } catch {
    // The in-memory store still works with storage disabled.
  }
}

export function adopt(name: Pet | null) {
  companion.set(name);
  try {
    if (name) sessionStorage.setItem(key, name);
    else sessionStorage.removeItem(key);
  } catch {
    // Private browsing can deny storage.
  }
}

// Keep the demo melody unchanged when switching between response rules.
export function responseFor(pet: Pet, melody: readonly number[]): number[] {
  switch (pet) {
    case 'Pip':
      return [...melody];
    case 'Wisp':
      return [...melody].reverse();
    case 'Fold':
      return melody.map((note) => 2 - note);
  }
}
