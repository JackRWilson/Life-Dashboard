import { useSyncExternalStore } from 'react'
import { createStore, oneOf } from './store'

/** A local calendar date, YYYY-MM-DD. Every module stores days this way. */
export type DateKey = string

export function toKey(d: Date): DateKey {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Noon, so that daylight saving changes never move the date. */
export function fromKey(key: DateKey): Date {
  const [y = 1970, m = 1, d = 1] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

/** 0 = Sunday. */
export const weekday = (key: DateKey) => fromKey(key).getDay()

/** The first day of the week, 0 = Sunday. Chosen in Settings, for the dashboard and Plateful. */
export const weekStartStore = createStore<0 | 1>('weekStart', () => 1, oneOf(0, 1))

export const weekStart = (key: DateKey) => addDays(key, -((weekday(key) + 7 - weekStartStore.get()) % 7))

export const range = (start: DateKey, count: number): DateKey[] =>
  Array.from({ length: count }, (_, i) => addDays(start, i))

export const formatDate = (key: DateKey, opts: Intl.DateTimeFormatOptions) =>
  fromKey(key).toLocaleDateString(undefined, opts)

export const shortDate = (key: DateKey) => formatDate(key, { month: 'short', day: 'numeric' })

/** "14:30" to the reader's own clock format. */
export function formatTime(time: string) {
  const [h = 0, m = 0] = time.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function formatMinutes(min: number) {
  const m = Math.round(min)
  const h = Math.floor(m / 60)
  if (!h) return `${m} min`
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`
}

function subscribeToday(notify: () => void) {
  const timer = setInterval(notify, 30_000)
  document.addEventListener('visibilitychange', notify)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', notify)
  }
}

/** Today's date. Rolls over at midnight in a tab that is left open. */
export const useToday = () => useSyncExternalStore(subscribeToday, () => toKey(new Date()))
