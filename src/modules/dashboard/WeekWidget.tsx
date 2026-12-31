import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { useApps } from '@/core/apps'
import { formatDate, range, useToday, weekStart, type DateKey } from '@/core/dates'
import { moduleById, type ModuleId } from '@/core/modules'
import { keptRate, statusOn, useHabits } from '@/modules/habits'
import { meanScore, MoodDot, moodOf, useMood } from '@/modules/mood'
import { SlotHeading, useMeals } from '@/modules/plateful'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { Card } from '@/ui/ui'

/** Every app's week side by side: days across, apps down. */
export function WeekWidget() {
  const today = useToday()
  const days = range(weekStart(today), 7)
  const { all: habits, logs } = useHabits()
  const workouts = useWorkouts()
  const meals = useMeals()
  const tasks = useTasks()
  const mood = useMood()

  const isOn = useApps()
  const rows: { id: ModuleId; cell(d: DateKey): React.ReactNode }[] = [
    { id: 'tally', cell: (d) => {
      if (tasks.status !== 'ready') return <span className="muted">–</span>
      const { done, total } = tasks.counts(d)
      if (!total) return <span className="muted">No tasks</span>
      return <><span className="meter"><i style={{ width: `${(done / total) * 100}%` }} /></span>{d <= today ? `${done} of ${total} done` : `${total} planned`}</>
    } },
    { id: 'tempo', cell: (d) => {
      if (workouts.status !== 'ready') return <span className="muted">–</span>
      const list = workouts.on(d)
      if (!list.length) return <span className="muted">Rest day</span>
      return list.map((w) => <div key={w.id}>{w.title}{w.done && <Check className="done-mark" size={15} strokeWidth={2.8} aria-label="completed" />}</div>)
    } },
    { id: 'plateful', cell: (d) => {
      if (meals.status === 'loading' || meals.status === 'failed') return <span className="muted">–</span>
      const list = meals.on(d)
      return list.length ? list.map((m, i) => <div key={m.id}><SlotHeading meals={list} i={i} />{m.name}</div>) : <span className="muted">Not planned</span>
    } },
    { id: 'habits', cell: (d) => {
      if (d === today) {
        const due = habits.filter((h) => h.kind === 'build').map((h) => statusOn(h, logs, d, today)).filter((s) => s !== 'off')
        const done = due.filter((s) => s === 'done').length
        if (due.length) return <><span className="meter"><i style={{ width: `${(done / due.length) * 100}%` }} /></span>{done} of {due.length} done</>
      }
      const rate = keptRate(habits, logs, [d], today)
      if (rate === null) return <span className="muted">–</span>
      return <><span className="meter"><i style={{ width: `${rate * 100}%` }} /></span>{Math.round(rate * 100)}% kept</>
    } },
    { id: 'mood', cell: (d) => {
      const average = meanScore(mood.on(d))
      return average === null ? <span className="muted">–</span> : <span className="mood-line"><MoodDot color={moodOf(average).color} />{moodOf(average).label}</span>
    } },
  ]

  return (
    <Card title="This week" sample={(tasks.sample && isOn('tally')) || (workouts.sample && isOn('tempo')) || (meals.sample && isOn('plateful')) || (mood.sample && isOn('mood'))}>
      <div className="scroll-x" tabIndex={0} role="region" aria-label="This week by app">
        <table className="week">
          <thead>
            <tr>
              <td />
              {days.map((d) => (
                <th key={d} scope="col" data-today={d === today || undefined} aria-current={d === today ? 'date' : undefined}>
                  {formatDate(d, { weekday: 'short' })} <b>{Number(d.slice(8))}</b>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.filter((r) => isOn(r.id)).map(({ id, cell }) => {
              const m = moduleById(id)
              return (
                <tr key={id} data-module={id}>
                  <th scope="row"><Link to={m.path} viewTransition><m.icon size={16} className="card-icon" aria-hidden /><span>{m.name}</span></Link></th>
                  {days.map((d) => <td key={d} data-today={d === today || undefined}>{cell(d)}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
