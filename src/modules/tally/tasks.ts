import { addDays, toKey, weekStart, type DateKey } from '@/core/dates'
import { hash } from '@/core/random'
import { createStore, useStore } from '@/core/store'

/**
 * Placeholder tasks, kept in this browser. When Tally is integrated, replace the body
 * of useTasks and taskCounts with its data; nothing outside this file needs to change.
 */
export interface Task {
  id: string
  title: string
  date: DateKey
  /** HH:MM, or null for any time. */
  time: string | null
  tag: string | null
  done: boolean
}

const SAMPLE: [title: string, time: string | null, tag: string | null][][] = [
  /* Sun */ [['Plan the week', '17:00', null], ['Water the plants', null, 'Home'], ['Call home', '18:30', null]],
  /* Mon */ [['Team standup', '09:30', 'Work'], ['Review pull requests', '11:00', 'Work'], ['Book dentist appointment', null, 'Errands'], ['Update resume draft', null, 'Career'], ['Take out recycling', '20:00', 'Home']],
  /* Tue */ [['Team standup', '09:30', 'Work'], ['Finish data model write-up', null, 'Work'], ['Pick up package', null, 'Errands'], ['Pay electric bill', null, 'Home']],
  /* Wed */ [['Team standup', '09:30', 'Work'], ['One-on-one', '14:00', 'Work'], ['Grocery run', '18:00', 'Errands'], ['Back up photos', null, 'Home']],
  /* Thu */ [['Team standup', '09:30', 'Work'], ['Sprint demo prep', '13:00', 'Work'], ['Renew library books', null, 'Errands']],
  /* Fri */ [['Team standup', '09:30', 'Work'], ['Sprint demo', '15:00', 'Work'], ['Clear inbox', null, 'Work'], ['Order bike tube', null, 'Errands']],
  /* Sat */ [['Clean the bike', null, 'Home'], ['Laundry', null, 'Home'], ['Farmers market', '10:00', 'Errands']],
]

interface State {
  /** Mondays whose sample tasks were already added, so deleted ones stay deleted. */
  weeks: DateKey[]
  tasks: Task[]
}

function withSampleWeek(state: State, monday: DateKey): State {
  if (state.weeks.includes(monday)) return state
  const today = toKey(new Date())
  const added = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    return SAMPLE[(i + 1) % 7]!.map(([title, time, tag], n): Task => {
      const id = `${date}-${n}`
      return { id, title, date, time, tag, done: date < today ? hash(id) < 0.85 : date === today && n === 0 }
    })
  }).flat()
  return { weeks: [...state.weeks, monday], tasks: [...state.tasks, ...added] }
}

const store = createStore<State>('sample.tasks', () =>
  withSampleWeek({ weeks: [], tasks: [] }, weekStart(toKey(new Date()))))

const byTime = (a: Task, b: Task) => (a.time ?? '99').localeCompare(b.time ?? '99')

export function useTasks() {
  const { tasks } = useStore(store)
  const update = (fn: (tasks: Task[]) => Task[]) => store.set((s) => ({ ...s, tasks: fn(s.tasks) }))
  return {
    sample: true,
    on: (date: DateKey) => tasks.filter((t) => t.date === date).sort(byTime),
    add: (date: DateKey, title: string) =>
      update((all) => [...all, { id: crypto.randomUUID(), title, date, time: null, tag: null, done: false }]),
    edit: (id: string, patch: Partial<Task>) => update((all) => all.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    remove: (id: string) => update((all) => all.filter((t) => t.id !== id)),
  }
}

/** Adds the sample tasks for a new week if the app is still open from the last one. */
export function ensureWeek(monday: DateKey) {
  if (!store.get().weeks.includes(monday)) store.set((s) => withSampleWeek(s, monday))
}

/** Completed and total tasks for any day, including older sample history. */
export function taskCounts(date: DateKey): { done: number; total: number } {
  const { weeks, tasks } = store.get()
  if (weeks.includes(weekStart(date))) {
    const day = tasks.filter((t) => t.date === date)
    return { done: day.filter((t) => t.done).length, total: day.length }
  }
  const total = 3 + Math.floor(hash(date + 'tasks') * 4)
  return { total, done: Math.round(total * (0.55 + 0.45 * hash(date + 'done'))) }
}
