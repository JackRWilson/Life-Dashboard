import { addDays, weekday, type DateKey } from '@/core/dates'

export interface Habit {
  id: string
  name: string
  /** "build" is a good habit to do; "break" is a bad one to avoid. */
  kind: 'build' | 'break'
  /** Weekdays it applies to, 0 = Sunday. Habits to break always apply every day. */
  days: number[]
  /** build: how many times a day counts as done. break: how many slips a day are allowed. */
  target: number
  /** Optional label for the count, e.g. "glasses". */
  unit: string
  /** Days before this are ignored. */
  startedOn: DateKey
}

/** Count per habit per day. A missing day is zero. */
export type Logs = Record<string, Record<DateKey, number>>

export interface HabitsData {
  habits: Habit[]
  logs: Logs
}

export type DayStatus =
  | 'done'
  | 'missed'
  | 'clean'
  | 'slipped'
  /** Today, and still undecided. */
  | 'pending'
  /** Not scheduled, before it started, or in the future. */
  | 'off'

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

export const valueOn = (logs: Logs, id: string, date: DateKey) => logs[id]?.[date] ?? 0

export function statusOn(habit: Habit, logs: Logs, date: DateKey, today: DateKey): DayStatus {
  if (date < habit.startedOn || date > today || !habit.days.includes(weekday(date))) return 'off'
  const value = valueOn(logs, habit.id, date)
  if (habit.kind === 'break') return value > habit.target ? 'slipped' : date === today ? 'pending' : 'clean'
  if (value >= habit.target) return 'done'
  return date === today ? 'pending' : 'missed'
}

/** true = kept, false = not kept, null = doesn't count (yet). */
export function outcome(status: DayStatus): boolean | null {
  if (status === 'done' || status === 'clean') return true
  if (status === 'missed' || status === 'slipped') return false
  return null
}

/** Scheduled days kept in a row. Today only counts once it is decided. */
export function streak(habit: Habit, logs: Logs, today: DateKey): number {
  let count = 0
  for (let date = today; date >= habit.startedOn; date = addDays(date, -1)) {
    const kept = outcome(statusOn(habit, logs, date, today))
    if (kept === false) break
    if (kept) count++
  }
  return count
}

/** Share of decided habit-days that were kept (0 to 1), or null if there were none. */
export function keptRate(habits: Habit[], logs: Logs, dates: DateKey[], today: DateKey): number | null {
  let kept = 0
  let total = 0
  for (const habit of habits) {
    for (const date of dates) {
      const result = outcome(statusOn(habit, logs, date, today))
      if (result === null) continue
      total++
      if (result) kept++
    }
  }
  return total ? kept / total : null
}

/** What one tap does: count up to the point where the day is decided, then clear. */
export function nextValue(habit: Habit, value: number): number {
  const decided = habit.kind === 'break' ? habit.target + 1 : habit.target
  return value >= decided ? 0 : value + 1
}

export function withHabit(data: HabitsData, habit: Habit): HabitsData {
  const exists = data.habits.some((h) => h.id === habit.id)
  return {
    ...data,
    habits: exists ? data.habits.map((h) => (h.id === habit.id ? habit : h)) : [...data.habits, habit],
  }
}

export function withoutHabit(data: HabitsData, id: string): HabitsData {
  const { [id]: _, ...logs } = data.logs
  return { habits: data.habits.filter((h) => h.id !== id), logs }
}

export function withValue(data: HabitsData, id: string, date: DateKey, value: number): HabitsData {
  const days = { ...data.logs[id] }
  if (value > 0) days[date] = value
  else delete days[date]
  return { ...data, logs: { ...data.logs, [id]: days } }
}

/** Each habit's own color, by its place in the list, so the table, its grid and Home tell them apart. */
export const HABIT_COLORS = ['#7c6cf0', '#2bb5a0', '#f08a3c', '#e0559a', '#3d9be9', '#c9a227', '#8fc142', '#b065e0']
export const habitColor = (habits: Habit[], id: string) => HABIT_COLORS[Math.max(0, habits.findIndex((h) => h.id === id)) % HABIT_COLORS.length]!

/** Streak lengths worth a cheer. */
export const MILESTONES = [7, 14, 30, 50, 100, 200, 365]
/** The milestone a streak has reached, if any. */
export const milestoneOf = (n: number) => MILESTONES.findLast((m) => n >= m) ?? null
