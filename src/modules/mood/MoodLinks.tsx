import { useState } from 'react'
import { useApps } from '@/core/apps'
import { addDays, formatMinutes, range, useToday, weekday, type DateKey } from '@/core/dates'
import { outcome, statusOn, useHabits } from '@/modules/habits'
import { useHealth } from '@/modules/health'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { Card, Segmented } from '@/ui/ui'
import { middle, moodLinks, type Condition, type Waiting } from './links'
import { meanScore, moodOf } from './model'
import { useMood } from './MoodProvider'

const DAYS = 90
const TOP = 7
const SPORTS: [string, string][] = [['run', 'Went running'], ['bike', 'Went cycling'], ['swim', 'Went swimming'], ['strength', 'Lifted'], ['mobility', 'Did mobility']]
const signed = (v: number) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`)
const needs = ({ withIt, without }: Waiting) =>
  `${[withIt && `${withIt} more with it`, without && `${without} more without it`].filter(Boolean).join(', ')}`
type Tab = 'top' | Condition['group']

/** How your mood differs on days with each habit kept, a workout, a long night and so on. It needs nothing but check-ins. */
export function MoodLinks() {
  const today = useToday()
  const isOn = useApps()
  const mood = useMood(), health = useHealth(), workouts = useWorkouts(), tasks = useTasks()
  const { habits, logs, sample: habitsSample } = useHabits()
  const [chosen, setTab] = useState<Tab>('top')
  // Real moods are never set against made-up figures.
  const uses = (sample: boolean) => mood.sample || !sample
  const days = range(addDays(today, -DAYS), DAYS)
  const moodOn = (d: DateKey) => meanScore(mood.on(d))
  const conditions: Condition[] = []

  if (uses(health.sample)) {
    // "More than usual" goes by the days that have a mood, so both halves have about as many.
    const felt = days.filter((d) => moodOn(d) !== null)
    const add = (key: 'sleepMinutes' | 'sleepScore' | 'hrv' | 'steps' | 'stress', label: (m: number) => string) => {
      const m = middle(felt.map((d) => health.on(d)[key]))
      if (m !== null) conditions.push({ id: key, group: 'health', label: label(m), on: (d) => { const v = health.on(d)[key]; return v === null ? null : key === 'stress' ? v < m : v > m } })
    }
    add('sleepMinutes', (m) => `Slept over ${formatMinutes(m)}`)
    add('sleepScore', (m) => `Sleep score over ${Math.round(m)}`)
    add('hrv', (m) => `HRV over ${Math.round(m)} ms`)
    add('steps', (m) => `Over ${m.toLocaleString()} steps`)
    add('stress', (m) => `Stress under ${Math.round(m)}`)
  }
  const planned = isOn('tempo') && uses(workouts.sample), recorded = uses(health.sample)
  if (planned || recorded) {
    // Ticked off in Tempo or recorded by Garmin. Days before either had any say nothing.
    const kinds = new Map(days.map((d) => [d, new Set([
      ...(planned ? workouts.on(d).filter((w) => w.done).map((w) => w.kind as string) : []),
      ...(recorded ? health.activitiesOn(d).map((a) => a.sport) : []),
    ].filter((k) => SPORTS.some(([id]) => id === k)))]))
    const from = days.find((d) => kinds.get(d)!.size > 0 || (planned && workouts.on(d).length > 0))
    const known = (d: DateKey) => from !== undefined && d >= from
    if (from) conditions.push({ id: 'workout', group: 'workouts', label: 'Worked out', on: (d) => (known(d) ? kinds.get(d)!.size > 0 : null) })
    for (const [id, label] of SPORTS) {
      if (days.some((d) => kinds.get(d)!.has(id))) conditions.push({ id, group: 'workouts', label, on: (d) => (known(d) ? kinds.get(d)!.has(id) : null) })
    }
    if (from) conditions.push({ id: 'after', group: 'workouts', label: 'Day after a workout', on: (d) => { const before = kinds.get(addDays(d, -1)); return before && known(addDays(d, -1)) ? before.size > 0 : null } })
  }
  if (isOn('habits') && uses(habitsSample)) {
    for (const h of habits) conditions.push({ id: `habit-${h.id}`, group: 'habits', label: h.kind === 'break' ? `Avoided ${h.name}` : h.name, on: (d) => outcome(statusOn(h, logs, d, today)) })
  }
  if (isOn('tally') && uses(tasks.sample)) conditions.push({ id: 'tasks', group: 'other', label: 'Finished every task', on: (d) => { const c = tasks.counts(d); return c.total ? c.done === c.total : null } })
  conditions.push({ id: 'weekend', group: 'other', label: 'Weekends', on: (d) => weekday(d) % 6 === 0 })

  const all = moodLinks(days, moodOn, conditions)
  const has = (g: Condition['group']) => conditions.some((c) => c.group === g)
  const options = ([['top', 'Strongest'], ['habits', 'Habits'], ['workouts', 'Workouts'], ['health', 'Health']] as [Tab, string][])
    .filter(([id]) => id === 'top' || has(id as Condition['group'])).map(([value, label]) => ({ value, label }))
  const tab = options.some((o) => o.value === chosen) ? chosen : 'top'
  const links = tab === 'top' ? all.links.slice(0, TOP) : all.links.filter((l) => l.group === tab)
  const waiting = tab === 'top' ? all.waiting : all.waiting.filter((w) => w.group === tab)

  return (
    <Card title="What goes with your moods" aside={<span className="muted">Last {DAYS} days</span>}>
      {options.length > 1 && <div className="mood-links-tabs"><Segmented label="Show" value={tab} onChange={setTab} options={options} /></div>}
      {!links.length ? (
        <p className="muted">Not enough days to compare yet. It takes a few days with a mood logged where something happened, and a few where it didn’t.</p>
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
      {waiting.length > 0 && (
        <details className="mood-links-wait" open={!links.length || undefined}>
          <summary>{waiting.length} still need{waiting.length === 1 ? 's' : ''} more days</summary>
          <ul>{waiting.map((w) => <li key={w.id}><b>{w.label}</b>: {needs(w)}</li>)}</ul>
        </details>
      )}
    </Card>
  )
}
