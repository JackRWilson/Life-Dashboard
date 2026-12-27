import { fromKey, type DateKey } from '@/core/dates'

/** The day's item from a list: the next one each day, the same on every device, starting over after the last. */
export const ofTheDay = <T,>(list: readonly T[], day: DateKey): T => someOfTheDay(list, day, 1)[0]!

/** As ofTheDay, but the next few each day. */
export function someOfTheDay<T>(list: readonly T[], day: DateKey, count: number): T[] {
  const d = fromKey(day)
  const n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
  return Array.from({ length: count }, (_, i) => list[(n * count + i) % list.length]!)
}
