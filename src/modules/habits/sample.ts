import { addDays, range, toKey } from '@/core/dates'
import { hash } from '@/core/random'
import { EVERY_DAY, type Habit, type HabitsData, type Logs } from './model'

const DAYS = 180
const WEEKDAYS = [1, 2, 3, 4, 5]

const HABITS: (Omit<Habit, 'startedOn'> & { odds: number })[] = [
  { id: 's-read', name: 'Read 20 minutes', kind: 'build', days: EVERY_DAY, target: 1, unit: '', odds: 0.82 },
  { id: 's-water', name: 'Drink water', kind: 'build', days: EVERY_DAY, target: 8, unit: 'glasses', odds: 0.7 },
  { id: 's-mobility', name: 'Morning mobility', kind: 'build', days: WEEKDAYS, target: 1, unit: '', odds: 0.76 },
  { id: 's-bed', name: 'In bed by 11', kind: 'build', days: EVERY_DAY, target: 1, unit: '', odds: 0.64 },
  { id: 's-scroll', name: 'Phone in bed', kind: 'break', days: EVERY_DAY, target: 0, unit: '', odds: 0.78 },
  { id: 's-snack', name: 'Late-night snacks', kind: 'break', days: EVERY_DAY, target: 0, unit: '', odds: 0.86 },
]

/** Six months of believable history, shown until you clear it and add your own habits. */
export function sampleHabits(): HabitsData {
  const today = toKey(new Date())
  const start = addDays(today, -DAYS)
  const logs: Logs = {}
  for (const h of HABITS) {
    const days: Record<string, number> = {}
    range(start, DAYS).forEach((date, i) => {
      // Consistency drifts upward, so the trend charts have something to show.
      const kept = hash(date + h.id) < h.odds - 0.14 + (0.2 * i) / DAYS
      if (h.kind === 'break') {
        if (!kept) days[date] = 1
      } else if (kept) days[date] = h.target
      else if (h.target > 1) days[date] = Math.floor(hash(date + 'part' + h.id) * h.target)
    })
    logs[h.id] = days
  }
  logs['s-mobility']![today] = 1
  logs['s-water']![today] = 3
  return { habits: HABITS.map(({ odds: _, ...h }) => ({ ...h, startedOn: start })), logs }
}
