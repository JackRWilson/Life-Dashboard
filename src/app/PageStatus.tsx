import { useApps } from '@/core/apps'
import { addDays, range, useToday, weekStart } from '@/core/dates'
import { keptRate, outcome, statusOn, useHabits } from '@/modules/habits'
import { useHealth } from '@/modules/health'
import { meanScore, moodOf, useMood } from '@/modules/mood'
import { useMeals } from '@/modules/plateful'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { BarContent } from './OrbitBar'

/** Each page's line in Orbit's bottom bar. Tally and Tempo lend their own bars instead. */


function Meter({ done, total }: { done: number; total: number }) {
  return <span className="sb-meter" aria-hidden><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></span>
}

export function HomeStatus() {
  const today = useToday()
  const { done, total } = useTasks().counts(today)
  const workouts = useWorkouts().on(today)
  const meals = useMeals().on(today)
  const isOn = useApps()
  return (
    <BarContent>
      {isOn('tally') && <span className="sb-item">Tasks <b>{done}/{total}</b><Meter done={done} total={total} /></span>}
      {isOn('tempo') && <span className="sb-item">Workouts <b>{workouts.filter((w) => w.done).length}/{workouts.length}</b></span>}
      {isOn('plateful') && <span className="sb-item">{meals.length ? <>Cooking <b>{meals.map((m) => m.name).join(', ')}</b></> : 'No meals planned today'}</span>}
    </BarContent>
  )
}

export function HabitsStatus() {
  const today = useToday()
  const { all: habits, logs } = useHabits()
  const due = habits.filter((h) => statusOn(h, logs, today, today) !== 'off')
  // A habit to break counts as kept today until it slips.
  const kept = due.filter((h) => { const s = statusOn(h, logs, today, today); return outcome(s) === true || (h.kind === 'break' && s === 'pending') }).length
  const rate = keptRate(habits, logs, range(addDays(today, -29), 30), today)
  return (
    <BarContent>
      <span className="sb-item">Today <b>{kept}/{due.length}</b><Meter done={kept} total={due.length} /></span>
      {rate !== null && <span className="sb-item">Last 30 days <b>{Math.round(rate * 100)}%</b></span>}
    </BarContent>
  )
}

export function MoodStatus() {
  const today = useToday()
  const { on } = useMood()
  const list = on(today)
  const mean = meanScore(list)
  const week = range(weekStart(today), 7).flatMap((d) => on(d))
  const weekMean = meanScore(week)
  return (
    <BarContent>
      <span className="sb-item">Today <b>{list.length} check-in{list.length === 1 ? '' : 's'}</b></span>
      {mean !== null && <span className="sb-item">Average <b>{moodOf(mean).label.toLowerCase()}</b></span>}
      {weekMean !== null && <span className="sb-item">This week <b>{moodOf(weekMean).label.toLowerCase()}</b></span>}
    </BarContent>
  )
}

export function PlatefulStatus() {
  const today = useToday()
  // Sample meals belong to Home's preview: Plateful's own page is empty until you plan, and so is its bar.
  const meals = useMeals()
  const on = meals.sample ? () => [] : meals.on
  const days = range(weekStart(today), 7)
  const planned = days.filter((d) => on(d).length > 0).length
  const tomorrow = on(addDays(today, 1))
  return (
    <BarContent>
      <span className="sb-item">This week <b>{planned}/7</b> days planned<Meter done={planned} total={7} /></span>
      {tomorrow.length > 0 && <span className="sb-item">Tomorrow <b>{tomorrow.map((m) => m.name).join(', ')}</b></span>}
    </BarContent>
  )
}

export function InsightsStatus() {
  const { sync, lastSync } = useHealth()
  const when = lastSync && new Date(lastSync).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return (
    <BarContent>
      <span className="sb-item">Garmin <b>{sync === 'off' ? 'not connected' : sync === 'busy' ? 'syncing…' : when ? `synced ${when}` : sync === 'setup' ? 'not set up' : 'not synced yet'}</b></span>
      <span className="sb-item">Updated <b>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</b></span>
    </BarContent>
  )
}

/** While Tally starts: today's tasks, where Tally's own bar shows them. */
export function TallyStatus() {
  const today = useToday()
  const { done, total } = useTasks().counts(today)
  return <BarContent><span className="sb-item">{total ? <>Today <b>{done}/{total}</b><Meter done={done} total={total} /></> : 'Nothing planned today'}</span></BarContent>
}

/** While Tempo starts: the week's sessions. */
export function TempoStatus() {
  const today = useToday()
  const { on } = useWorkouts()
  const week = range(weekStart(today), 7).flatMap((d) => on(d)).filter((w) => !w.optional || w.done)
  return (
    <BarContent>
      <span className="sb-item">This week <b>{week.filter((w) => w.done).length}/{week.length}</b> done</span>
    </BarContent>
  )
}
