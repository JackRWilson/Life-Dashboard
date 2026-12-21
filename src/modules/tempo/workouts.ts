import { toKey, weekday, type DateKey } from '@/core/dates'
import { hash, noise } from '@/core/random'
import { createStore, useStore } from '@/core/store'

/** Placeholder training plan. Replace this file's data source when Tempo is integrated. */
export type Sport = 'swim' | 'bike' | 'run' | 'strength'

export interface Workout {
  date: DateKey
  sport: Sport
  title: string
  minutes: number
  /** Miles, for running and cycling. */
  miles: number | null
  steps: { name: string; detail: string }[]
  done: boolean
}

type Plan = Omit<Workout, 'date' | 'done'>

/** By weekday, Sunday first. Sunday is a rest day. */
const WEEK: (Plan | null)[] = [
  null,
  { sport: 'run', title: 'Easy run', minutes: 40, miles: 4.5, steps: [
    { name: 'Warm-up', detail: '5 min walk to jog' }, { name: 'Easy', detail: '30 min at conversation pace' }, { name: 'Cool-down', detail: '5 min walk, calf stretch' }] },
  { sport: 'strength', title: 'Upper body strength', minutes: 50, miles: null, steps: [
    { name: 'Bench press', detail: '4 × 6 at 155 lb' }, { name: 'Pull-ups', detail: '4 × 8' }, { name: 'Overhead press', detail: '3 × 8 at 85 lb' }, { name: 'Dumbbell row', detail: '3 × 10 at 60 lb' }] },
  { sport: 'swim', title: 'Endurance swim', minutes: 45, miles: null, steps: [
    { name: 'Warm-up', detail: '300 m easy' }, { name: 'Main set', detail: '6 × 200 m, 20 s rest' }, { name: 'Cool-down', detail: '200 m easy' }] },
  { sport: 'run', title: 'Tempo run', minutes: 45, miles: 5.5, steps: [
    { name: 'Warm-up', detail: '10 min easy' }, { name: 'Tempo', detail: '3 × 8 min, 2 min jog' }, { name: 'Cool-down', detail: '5 min easy' }] },
  { sport: 'strength', title: 'Lower body strength', minutes: 50, miles: null, steps: [
    { name: 'Back squat', detail: '4 × 6 at 205 lb' }, { name: 'Romanian deadlift', detail: '3 × 8 at 165 lb' }, { name: 'Split squat', detail: '3 × 10 at 40 lb' }] },
  { sport: 'bike', title: 'Long ride', minutes: 100, miles: 28, steps: [
    { name: 'Warm-up', detail: '10 min easy spin' }, { name: 'Endurance', detail: '80 min in zone 2' }, { name: 'Cool-down', detail: '10 min easy spin' }] },
]

/** Days the user has ticked or unticked. Every other past day uses sample history. */
const store = createStore<Record<DateKey, boolean>>('sample.workouts', () => ({}))

export function workoutOn(date: DateKey): Workout | null {
  const plan = WEEK[weekday(date)]
  if (!plan) return null
  const done = store.get()[date] ?? (date < toKey(new Date()) && hash(date + 'workout') < 0.86)
  return { ...plan, date, done }
}

/** Minutes and miles actually trained on a day. */
export function trainedOn(date: DateKey): { sport: Sport; minutes: number; miles: number } | null {
  const w = workoutOn(date)
  if (!w?.done) return null
  const scale = 1 + 0.12 * noise(date + 'length')
  return { sport: w.sport, minutes: Math.round(w.minutes * scale), miles: Math.round((w.miles ?? 0) * scale * 10) / 10 }
}

export function useWorkouts() {
  useStore(store)
  return {
    sample: true,
    on: workoutOn,
    setDone: (date: DateKey, done: boolean) => store.set((s) => ({ ...s, [date]: done })),
  }
}
