import { useApps } from '@/core/apps'
import { addDays, formatMinutes, range, useToday, weekday } from '@/core/dates'
import { keptRate, useHabits } from '@/modules/habits'
import { useHealth } from '@/modules/health'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { Card } from '@/ui/ui'
import { middle, moodLinks, type Condition } from './links'
import { meanScore, moodOf } from './model'
import { useMood } from './MoodProvider'

const DAYS = 90
const signed = (v: number) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`)

/** How your mood differs on days with a workout, a long night, all habits kept and so on. It needs nothing but check-ins. */
export function MoodLinks() {
  const today = useToday()
  const isOn = useApps()
  const mood = useMood(), health = useHealth(), workouts = useWorkouts(), tasks = useTasks()
  const { all: habits, logs, sample: habitsSample } = useHabits()
  // Real moods are never set against made-up figures.
  const uses = (sample: boolean) => mood.sample || !sample
  const days = range(addDays(today, -DAYS), DAYS)
  const conditions: Condition[] = [{ id: 'weekend', label: 'Weekends', on: (d) => weekday(d) % 6 === 0 }]
  if (uses(health.sample)) {
    const add = (id: string, key: 'sleepMinutes' | 'steps' | 'stress', label: (m: number) => string) => {
      const m = middle(days.map((d) => health.on(d)[key]))
      if (m) conditions.push({ id, label: label(m), on: (d) => { const v = health.on(d)[key]; return v === null ? null : key === 'stress' ? v < m : v > m } })
    }
    add('sleep', 'sleepMinutes', (m) => `Slept over ${formatMinutes(m)}`)
    add('steps', 'steps', (m) => `Over ${(Math.round(m / 100) * 100).toLocaleString()} steps`)
    add('stress', 'stress', (m) => `Stress under ${Math.round(m)}`)
  }
  if (isOn('tempo') && uses(workouts.sample)) {
    const from = days.find((d) => workouts.on(d).length)
    conditions.push({ id: 'workout', label: 'Worked out', on: (d) => (from && d >= from ? workouts.on(d).some((w) => w.done) : null) })
  }
  if (isOn('habits') && uses(habitsSample)) conditions.push({ id: 'habits', label: 'Kept every habit', on: (d) => { const r = keptRate(habits, logs, [d], today); return r === null ? null : r === 1 } })
  if (isOn('tally') && uses(tasks.sample)) conditions.push({ id: 'tasks', label: 'Finished every task', on: (d) => { const c = tasks.counts(d); return c.total ? c.done === c.total : null } })
  const links = moodLinks(days, (d) => meanScore(mood.on(d)), conditions)

  return (
    <Card title="What goes with your moods" aside={<span className="muted">Last {DAYS} days</span>}>
      {!links.length ? (
        <p className="muted">After a couple of weeks of check-ins, this shows how your mood differs on days with a workout, a long night or all your habits kept.</p>
      ) : (
        <>
          <ul className="rows mood-bars">
            {links.map(({ id, label, days: n, average, delta }) => (
              <li key={id} title={`${label}: ${moodOf(average).label.toLowerCase()} on average, over ${n} days`}>
                <span className="mood-bar-name">{label}</span>
                <span className="grow mood-bar"><i style={{ '--c': moodOf(average).color, width: `${((average + 3) / 6) * 100}%` } as React.CSSProperties} /></span>
                <span className="mood-delta" data-good={delta > 0.15 || undefined} data-bad={delta < -0.15 || undefined}>{signed(delta)}</span>
              </li>
            ))}
          </ul>
          <p className="muted stand-note">The bar is your average mood on those days; the number is how much higher or lower it was than on the other days.</p>
        </>
      )}
    </Card>
  )
}
