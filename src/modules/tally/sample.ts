import { addDays, toKey, weekStart, type DateKey } from '@/core/dates'
import { hash } from '@/core/random'
import { arrayOf, createStore, isRecord, isString } from '@/core/store'

/** Placeholder tasks, shown until you sign in. Kept in this browser. */
interface SampleTask {
  id: string
  title: string
  date: DateKey
  /** HH:MM, or null for any time. */
  time: string | null
  done: boolean
}

const SAMPLE: [title: string, time: string | null][][] = [
  /* Sun */ [['Plan the week', '17:00'], ['Water the plants', null], ['Call home', '18:30']],
  /* Mon */ [['Team standup', '09:30'], ['Review pull requests', '11:00'], ['Book dentist appointment', null], ['Update resume draft', null], ['Take out recycling', '20:00']],
  /* Tue */ [['Team standup', '09:30'], ['Finish data model write-up', null], ['Pick up package', null], ['Pay electric bill', null]],
  /* Wed */ [['Team standup', '09:30'], ['One-on-one', '14:00'], ['Grocery run', '18:00'], ['Back up photos', null]],
  /* Thu */ [['Team standup', '09:30'], ['Sprint demo prep', '13:00'], ['Renew library books', null]],
  /* Fri */ [['Team standup', '09:30'], ['Sprint demo', '15:00'], ['Clear inbox', null], ['Order bike tube', null]],
  /* Sat */ [['Clean the bike', null], ['Laundry', null], ['Farmers market', '10:00']],
]

interface State {
  /** Mondays whose sample tasks were already added, so deleted ones stay deleted. */
  weeks: DateKey[]
  tasks: SampleTask[]
}

function withSampleWeek(state: State, monday: DateKey): State {
  if (state.weeks.includes(monday)) return state
  const today = toKey(new Date())
  const added = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    return SAMPLE[(i + 1) % 7]!.map(([title, time], n): SampleTask => {
      const id = `${date}-${n}`
      return { id, title, date, time, done: date < today ? hash(id) < 0.85 : date === today && n === 0 }
    })
  }).flat()
  return { weeks: [...state.weeks, monday], tasks: [...state.tasks, ...added] }
}

const isTask = (t: unknown) => isRecord(t) && isString(t.id) && isString(t.title) && isString(t.date) && typeof t.done === 'boolean'
export const sampleStore = createStore<State>('sample.tasks', () =>
  withSampleWeek({ weeks: [], tasks: [] }, weekStart(toKey(new Date()))),
(v) => isRecord(v) && arrayOf(isString)(v.weeks) && arrayOf(isTask)(v.tasks))

/** Adds the sample tasks of a week the first time it is shown. */
export function ensureSampleWeek(monday: DateKey) {
  if (!sampleStore.get().weeks.includes(monday)) sampleStore.set((s) => withSampleWeek(s, monday))
}

/** Invented totals for days without sample tasks, so the trend charts have a history. */
export function sampleCounts(date: DateKey) {
  const total = 3 + Math.floor(hash(date + 'tasks') * 4)
  return { total, done: Math.round(total * (0.55 + 0.45 * hash(date + 'done'))) }
}
