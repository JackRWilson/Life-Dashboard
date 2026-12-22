import { useEffect } from 'react'
import { addDays, range, useToday } from '@/core/dates'
import { arrayOf, createStore, isString } from '@/core/store'
import { useHealth } from '@/modules/health'
import { matchRecorded } from './coach'
import { useWorkouts } from './WorkoutsProvider'

/** The workouts already ticked off from Garmin, so one you untick by hand stays unticked. */
const loggedStore = createStore<string[]>('tempo.autolog', () => [], arrayOf(isString))
const DAYS_BACK = 7

/**
 * Ticks off Tempo's planned workouts that Garmin recorded in the past week, with their time, average heart rate
 * and a swim's distance. Runs wherever Orbit is open, not only on the Tempo page. Never on sample data.
 */
export function AutoLog() {
  const today = useToday()
  const health = useHealth()
  const workouts = useWorkouts()
  const app = workouts.app

  useEffect(() => {
    if (!app || health.sample || workouts.sample || health.loading) return
    const done = new Set(loggedStore.get())
    const added: string[] = []
    for (const day of range(addDays(today, 1 - DAYS_BACK), DAYS_BACK)) {
      for (const { activity: a, session: s } of matchRecorded(workouts.on(day), health.activitiesOn(day))) {
        const key = s && `${s.id}:${a.id}`
        if (!s || !key || s.done || done.has(key)) continue
        added.push(key)
        app.logDone(s.id, { min: a.minutes, hr: a.avgHr, meters: a.miles ? a.miles * 1609.344 : null })
      }
    }
    // Only the last few hundred are worth remembering: older days are never looked at again.
    if (added.length) loggedStore.set([...done, ...added].slice(-300))
  }, [app, health, workouts, today])

  return null
}
