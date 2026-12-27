import { useEffect } from 'react'
import { addDays, range, useToday } from '@/core/dates'
import { arrayOf, createStore, isString } from '@/core/store'
import { useHealth } from '@/modules/health'
import { toLog } from './coach'
import { useWorkouts } from './WorkoutsProvider'

/** The workouts already ticked off from Garmin, so one you untick by hand stays unticked. */
const loggedStore = createStore<string[]>('tempo.autolog', () => [], arrayOf(isString))
const DAYS_BACK = 7

/**
 * Ticks off Tempo's planned workouts that Garmin recorded in the past week, with their time, average heart rate
 * and a swim's distance, and completes ones ticked by hand. Runs wherever Orbit is open, not only on the Tempo page. Never on sample data.
 */
export function AutoLog() {
  const today = useToday()
  const health = useHealth()
  const workouts = useWorkouts()
  const app = workouts.app

  useEffect(() => {
    if (!app || health.sample || workouts.sample || health.loading) return
    // First what other devices logged, so nothing is filled in on a plan that is out of date.
    if (app.sync.status !== 'ok') return
    const done = new Set(loggedStore.get())
    const added: string[] = []
    const days = range(addDays(today, 1 - DAYS_BACK), DAYS_BACK).map((d) => ({ sessions: workouts.on(d), activities: health.activitiesOn(d) }))
    for (const { activity: a, session: s, replace } of toLog(days)) {
      const key = `${s.id}:${a.id}`
      if (!s.done && done.has(key)) continue
      added.push(key)
      app.logDone(s.id, { id: a.id, min: a.minutes, hr: a.avgHr, meters: a.miles ? a.miles * 1609.344 : null }, replace)
    }
    // Only the last few hundred are worth remembering: older days are never looked at again.
    if (added.length) loggedStore.set([...done, ...added].slice(-300))
  }, [app, health, workouts, today])

  return null
}
