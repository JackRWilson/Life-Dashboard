import { Link } from 'react-router'
import { useToday, weekday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { HabitToggle } from './HabitToggle'
import { useHabits } from './HabitsProvider'
import { statusOn, streak, valueOn, type Habit } from './model'

export function HabitsWidget() {
  const { habits, logs, loading, sample, error } = useHabits()
  const today = useToday()
  const due = habits.filter((h) => h.days.includes(weekday(today)) && h.startedOn <= today)

  const note = (h: Habit) => {
    if (h.kind === 'build' && h.target > 1) return `${valueOn(logs, h.id, today)} of ${h.target} ${h.unit}`
    if (statusOn(h, logs, today, today) === 'slipped') return 'Slipped today'
    const run = streak(h, logs, today)
    return run ? `${run} ${run === 1 ? 'day' : 'days'}${h.kind === 'break' ? ' clean' : ''}` : ''
  }
  const list = (items: Habit[]) => (
    <ul className="rows">
      {items.map((h) => (
        <li key={h.id}>
          <HabitToggle habit={h} date={today} today={today} />
          <span className="grow">{h.name}</span>
          <span className="muted">{note(h)}</span>
        </li>
      ))}
    </ul>
  )
  const build = due.filter((h) => h.kind === 'build')
  const avoid = due.filter((h) => h.kind === 'break')

  return (
    <Card title="Habits" module="habits" sample={sample}>
      {error && <p className="error-text" role="alert">{error}</p>}
      {loading ? <p className="muted">Loading habits…</p> : !due.length ? (
        !error && (
          <p className="muted">
            {habits.length ? 'Nothing is scheduled today. ' : 'No habits yet. '}
            <Link to="/habits" viewTransition>{habits.length ? 'See all habits' : 'Add your first habit'}</Link>
          </p>
        )
      ) : (
        <>
          {build.length > 0 && list(build)}
          {avoid.length > 0 && <><h3>Avoid (tap if you slip)</h3>{list(avoid)}</>}
        </>
      )}
    </Card>
  )
}
