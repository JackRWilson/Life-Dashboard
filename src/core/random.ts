/** A repeatable number from 0 to 1 for a seed, so sample data is stable between visits. */
export function hash(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Roughly bell-shaped noise from -1 to 1. */
export const noise = (seed: string) => (hash(seed + 'a') + hash(seed + 'b') + hash(seed + 'c')) / 1.5 - 1
