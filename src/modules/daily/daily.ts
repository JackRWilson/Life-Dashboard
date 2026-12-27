import { fromKey, type DateKey } from '@/core/dates'

/** The day's item from a list: the next one each day, the same on every device, starting over after the last. */
export function ofTheDay<T>(list: readonly T[], day: DateKey): T {
  const d = fromKey(day)
  const n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
  return list[n % list.length]!
}
