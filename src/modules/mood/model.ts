import { addDays, range, toKey, weekday, type DateKey } from '@/core/dates'
import { hash, noise } from '@/core/random'

/** One check-in. */
export interface MoodEntry {
  id: string
  /** The moment it is about, as an ISO time. */
  at: string
  /** The day it belongs to where the user was. */
  date: DateKey
  score: number
  note: string
}

/** The scale of the Mood Check-in watch app, best first. */
export const SCALE = [
  { score: 3, label: 'Very good', color: '#2e7d32' },
  { score: 2, label: 'Good', color: '#43a047' },
  { score: 1, label: 'Slightly good', color: '#8bc34a' },
  { score: 0, label: 'Neutral', color: '#9e9e9e' },
  { score: -1, label: 'Slightly bad', color: '#ffb300' },
  { score: -2, label: 'Bad', color: '#e64a19' },
  { score: -3, label: 'Very bad', color: '#b71c1c' },
]
/** The step nearest to a score or an average. */
export const moodOf = (score: number) => SCALE.reduce((best, s) => (Math.abs(s.score - score) < Math.abs(best.score - score) ? s : best))

export const meanScore = (entries: MoodEntry[]) => (entries.length ? entries.reduce((sum, e) => sum + e.score, 0) / entries.length : null)

export const hourOf = (e: MoodEntry) => new Date(e.at).getHours()

/** The average at each of these hours; null where nothing was logged. */
export const byHour = (entries: MoodEntry[], hours: number[]) => hours.map((h) => meanScore(entries.filter((e) => hourOf(e) === h)))

/** The average on each of these days' weekdays. */
export const byWeekday = (entries: MoodEntry[], week: DateKey[]) => week.map((d) => meanScore(entries.filter((e) => weekday(e.date) === weekday(d))))

/** How many check-ins each step of the scale got, and its share of them all. */
export const mix = (entries: MoodEntry[]) => SCALE.map((s) => {
  const count = entries.filter((e) => moodOf(e.score).score === s.score).length
  return { ...s, count, share: entries.length ? count / entries.length : 0 }
})

/** Newest first. */
export const sorted = (entries: MoodEntry[]) => [...entries].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))

/** An entry for this moment, or for a time on another day. */
export function newEntry(score: number, note: string, at = new Date()): MoodEntry {
  return { id: crypto.randomUUID(), at: at.toISOString(), date: toKey(at), score, note: note.trim() }
}

/** Placeholder check-ins, up to now. */
export function sampleEntries(now = new Date()): MoodEntry[] {
  const today = toKey(now)
  return sorted(range(addDays(today, -181), 182).flatMap((date) => [9, 12, 15, 18, 21].flatMap((hour): MoodEntry[] => {
    const [y = 0, m = 1, d = 1] = date.split('-').map(Number)
    const at = new Date(y, m - 1, d, hour, 5)
    if (at > now || hash(`${date}${hour}skip`) < 0.18) return []
    const value = 0.9 + 1.5 * noise(`${date}mood`) + 1.3 * noise(`${date}${hour}`) + (hour >= 15 && hour < 21 ? 0.4 : 0)
    // Today shows a mix, so the page's colors show from the start.
    const score = date === today ? [1, 2, 0, 2, -1][[9, 12, 15, 18, 21].indexOf(hour)]! : Math.max(-3, Math.min(3, Math.round(value)))
    return [{ id: `s-${date}-${hour}`, at: at.toISOString(), date, score, note: '' }]
  })))
}
