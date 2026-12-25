import { syncSetting } from '@/core/settingsSync'
import type { DateKey } from '@/core/dates'
import { arrayOf, createStore, isRecord, isString, recordOf } from '@/core/store'
import { HABIT_COLORS, type Habit } from './model'

/**
 * How the habits are shown: their order and any color you picked. An Orbit setting, so it follows your
 * account without changing what's stored about each habit.
 */
export interface HabitLook {
  order: string[]
  colors: Record<string, string>
  /** Habits you stopped tracking, with their last day. Their history is kept; they show under Past habits. */
  ended?: Record<string, DateKey>
}

export const lookStore = syncSetting('habitLook', createStore<HabitLook>('habitLook', () => ({ order: [], colors: {}, ended: {} }),
  (v) => isRecord(v) && arrayOf(isString)(v.order) && recordOf(isString)(v.colors) && (v.ended === undefined || recordOf(isString)(v.ended))))

/** Your order first; habits it doesn't know yet keep their place after those. */
export function ordered(habits: Habit[], order: string[]): Habit[] {
  const at = (h: Habit) => { const i = order.indexOf(h.id); return i < 0 ? order.length + habits.indexOf(h) : i }
  return [...habits].sort((a, b) => at(a) - at(b))
}

/** The color you picked, or one from the palette by the habit's place in the order it was made. */
export const colorOf = (made: Habit[], colors: Record<string, string>, id: string) =>
  colors[id] ?? HABIT_COLORS[Math.max(0, made.findIndex((h) => h.id === id)) % HABIT_COLORS.length]!

/** Moves a habit past the next one of its kind (build or break) up or down; the list keeps its other order. */
export function moved(list: Habit[], id: string, by: -1 | 1): string[] {
  const ids = list.map((h) => h.id)
  const i = ids.indexOf(id), kind = list[i]?.kind
  let j = i + by
  while (j >= 0 && j < list.length && list[j]!.kind !== kind) j += by
  if (i < 0 || j < 0 || j >= list.length) return ids
  ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
  return ids
}
