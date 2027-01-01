import type { DateKey } from '@/core/dates'

/** One thing that was or wasn't so on a day (null: not known), and how it's told. */
export interface Condition { id: string; label: string; group: 'health' | 'workouts' | 'habits' | 'other'; on(d: DateKey): boolean | null }
export interface Link extends Omit<Condition, 'on'> { days: number; average: number; delta: number }
/** Not enough days yet: how many more it takes with it, and without it. */
export interface Waiting extends Omit<Condition, 'on'> { withIt: number; without: number }

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
/** Fewer days than this on either side say too little. */
export const MIN_DAYS = 3

/**
 * The average mood on days a condition held, and how far that is from the days it didn't. Biggest differences first,
 * then what still needs more days, the nearest first.
 */
export function moodLinks(days: DateKey[], mood: (d: DateKey) => number | null, conditions: Condition[]): { links: Link[]; waiting: Waiting[] } {
  const felt = days.flatMap((d) => { const m = mood(d); return m === null ? [] : [{ d, m }] })
  const links: Link[] = [], waiting: Waiting[] = []
  for (const { on, ...about } of conditions) {
    const yes = felt.filter((x) => on(x.d) === true).map((x) => x.m), no = felt.filter((x) => on(x.d) === false).map((x) => x.m)
    const withIt = Math.max(0, MIN_DAYS - yes.length), without = Math.max(0, MIN_DAYS - no.length)
    if (withIt || without) waiting.push({ ...about, withIt, without })
    else links.push({ ...about, days: yes.length, average: mean(yes), delta: mean(yes) - mean(no) })
  }
  links.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  waiting.sort((a, b) => a.withIt + a.without - b.withIt - b.without)
  return { links, waiting }
}

/** The middle of the known values, for "more than usual" conditions; null with too few. */
export function middle(values: (number | null)[]): number | null {
  const known = values.filter((v) => v !== null).sort((a, b) => a - b)
  return known.length < MIN_DAYS * 2 ? null : known[Math.floor(known.length / 2)]!
}
