import { formatMinutes, toKey, weekday, type DateKey } from '@/core/dates'
import { hash, noise } from '@/core/random'
import { createStore, recordOf } from '@/core/store'
import type { TempoSession } from './app'

/** Placeholder workouts, shown until Tempo has a plan. */
type Plan = Omit<TempoSession, 'id' | 'done' | 'optional' | 'planned' | 'amount' | 'intensity' | 'eased'> & { miles?: number }

/** By weekday, Sunday first. Sunday is a rest day. */
const WEEK: (Plan | null)[] = [
  null,
  { kind: 'run', title: 'Easy run', minutes: 40, miles: 4.5, steps: [
    { name: 'Warm-up', detail: '5 min walk to jog' }, { name: 'Easy', detail: '30 min at conversation pace' }, { name: 'Cool-down', detail: '5 min walk, calf stretch' }] },
  { kind: 'strength', title: 'Upper body strength', minutes: 50, steps: [
    { name: 'Bench press', detail: '4 × 6 at 155 lb' }, { name: 'Pull-ups', detail: '4 × 8' }, { name: 'Overhead press', detail: '3 × 8 at 85 lb' }, { name: 'Dumbbell row', detail: '3 × 10 at 60 lb' }] },
  { kind: 'swim', title: 'Endurance swim', minutes: 45, steps: [
    { name: 'Warm-up', detail: '300 m easy' }, { name: 'Main set', detail: '6 × 200 m, 20 s rest' }, { name: 'Cool-down', detail: '200 m easy' }] },
  { kind: 'run', title: 'Tempo run', minutes: 45, miles: 5.5, steps: [
    { name: 'Warm-up', detail: '10 min easy' }, { name: 'Tempo', detail: '3 × 8 min, 2 min jog' }, { name: 'Cool-down', detail: '5 min easy' }] },
  { kind: 'strength', title: 'Lower body strength', minutes: 50, steps: [
    { name: 'Back squat', detail: '4 × 6 at 205 lb' }, { name: 'Romanian deadlift', detail: '3 × 8 at 165 lb' }, { name: 'Split squat', detail: '3 × 10 at 40 lb' }] },
  { kind: 'bike', title: 'Long ride', minutes: 100, miles: 28, steps: [
    { name: 'Warm-up', detail: '10 min easy spin' }, { name: 'Endurance', detail: '80 min in zone 2' }, { name: 'Cool-down', detail: '10 min easy spin' }] },
]

/** Days the user has ticked or unticked. Every other past day uses sample history. */
export const sampleStore = createStore<Record<DateKey, boolean>>('sample.workouts', () => ({}), recordOf((v) => typeof v === 'boolean'))

export function sampleOn(date: DateKey): (TempoSession & { miles: number })[] {
  const plan = WEEK[weekday(date)]
  if (!plan) return []
  const done = sampleStore.get()[date] ?? (date < toKey(new Date()) && hash(date + 'workout') < 0.86)
  // Finished workouts vary a little from the plan.
  const scale = done ? 1 + 0.12 * noise(date + 'length') : 1
  const minutes = Math.round(plan.minutes * scale)
  const miles = Math.round((plan.miles ?? 0) * scale * 10) / 10
  return [{ ...plan, id: date, done, optional: false, intensity: /tempo|long|strength/i.test(plan.title) ? 'hard' : 'easy', eased: false, minutes, planned: plan.minutes, miles, amount: `${formatMinutes(minutes)}${miles ? `, ${miles} mi` : ''}` }]
}
