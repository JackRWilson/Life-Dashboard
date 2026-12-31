import type { DateKey } from '@/core/dates'

/** One thing that was or wasn't so on a day (null: not known), and how it's told. */
export interface Condition { id: string; label: string; on(d: DateKey): boolean | null }
export interface Link { id: string; label: string; days: number; average: number; delta: number }

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
/** Fewer days than this on either side say too little. */
export const MIN_DAYS = 4

/** The average mood on days a condition held, and how far that is from the days it didn't. Biggest differences first. */
export function moodLinks(days: DateKey[], mood: (d: DateKey) => number | null, conditions: Condition[]): Link[] {
  const felt = days.flatMap((d) => { const m = mood(d); return m === null ? [] : [{ d, m }] })
  return conditions.flatMap(({ id, label, on }) => {
    const yes = felt.filter((x) => on(x.d) === true).map((x) => x.m), no = felt.filter((x) => on(x.d) === false).map((x) => x.m)
    if (yes.length < MIN_DAYS || no.length < MIN_DAYS) return []
    return [{ id, label, days: yes.length, average: mean(yes), delta: mean(yes) - mean(no) }]
  }).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
}

/** The middle of the known values, for "more than usual" conditions; null with too few. */
export function middle(values: (number | null)[]): number | null {
  const known = values.filter((v) => v !== null).sort((a, b) => a - b)
  return known.length < MIN_DAYS * 2 ? null : known[Math.floor(known.length / 2)]!
}
