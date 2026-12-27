import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { addDays, range, type DateKey } from '@/core/dates'
import { useHealth } from '@/modules/health'
import { tempoRendered } from './app'
import { matchRecorded } from './coach'
import { Recording } from './TempoCoach'
import { useWorkouts } from './WorkoutsProvider'

/** A workout moved after it was logged can be this many days from its recording. */
const MOVED = 6

/**
 * On a day opened from Tempo's Plan: under each workout, what Garmin recorded of it, and at the end what it recorded
 * that day that isn't in the plan. They go in the places Tempo leaves for them ([data-host-day]), again each time it draws.
 */
export function DayRecordings({ day }: { day: DateKey }) {
  const health = useHealth()
  const workouts = useWorkouts()
  const places = useRef(new Map<string, HTMLElement>())
  const [ids, setIds] = useState<string[]>([])
  useEffect(() => {
    const mine = places.current
    const place = () => {
      const slots = [...document.querySelectorAll<HTMLElement>('[data-hosted="tempo"] [data-host-day]')]
      for (const slot of slots) {
        const id = slot.dataset.hostDay!
        let el = mine.get(id)
        if (!el) {
          el = Object.assign(document.createElement('div'), { className: 'coach-inline' })
          el.dataset.orbit = '' // Orbit's styles, not Tempo's (build/scope-css.ts)
          mine.set(id, el)
        }
        if (el.parentElement !== slot) slot.append(el)
      }
      const now = slots.map((s) => s.dataset.hostDay!)
      setIds((was) => (was.join() === now.join() ? was : now))
    }
    place()
    const frame = requestAnimationFrame(place)
    tempoRendered.add(place)
    return () => { tempoRendered.delete(place); cancelAnimationFrame(frame); mine.forEach((el) => el.remove()) }
  }, [day])

  const yards = workouts.app?.settings().punit !== 'm'
  const sessions = workouts.on(day)
  const near = range(addDays(day, -MOVED), 2 * MOVED + 1)
  // Logged to a workout on another day: it belongs there, not here.
  const elsewhere = new Set(near.filter((d) => d !== day).flatMap((d) => workouts.on(d).map((s) => s.recorded)))
  const pairs = matchRecorded(sessions, health.activitiesOn(day).filter((a) => !elsewhere.has(a.id)))
  const recordingOf = (id: string) => pairs.find((p) => p.session?.id === id)?.activity
    ?? near.flatMap((d) => health.activitiesOn(d)).find((a) => a.id === sessions.find((s) => s.id === id)?.recorded)
  const extra = pairs.filter((p) => !p.session)

  return ids.map((id) => {
    const el = places.current.get(id)
    if (!el) return null
    if (!id) {
      return createPortal(extra.length > 0 && (
        <section className="card day-extra">
          <header className="card-header"><h2>Also recorded by Garmin</h2></header>
          <div className="coach-recorded">
            {extra.map(({ activity: a }) => <Recording key={a.id} activity={a} session={null} yards={yards} aside={<span className="tag">Not in the plan</span>} />)}
          </div>
        </section>
      ), el, 'day')
    }
    const a = recordingOf(id)
    const s = sessions.find((x) => x.id === id)
    return createPortal(a && s && (
      <div className="day-recording">
        <Recording activity={a} session={s} yards={yards} aside={<span className={s.done ? 'tag tag-good' : 'tag'}>Garmin</span>} />
      </div>
    ), el, id)
  })
}
