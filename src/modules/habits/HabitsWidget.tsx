import { Link } from 'react-router'
import { addDays, formatDate, range, useToday, weekday } from '@/core/dates'
import { Kpi, MiniBars, Ring } from '@/ui/mini'
import { Card } from '@/ui/ui'
import { HabitToggle } from './HabitToggle'
import { useHabits } from './HabitsProvider'
import { habitColor, keptRate, outcome, statusOn, streak, valueOn, type DayStatus, type Habit } from './model'

const DAYS = 14
const STATUS_TEXT: Record<DayStatus, string> = { done: 'kept', clean: 'kept', missed: 'missed', slipped: 'slipped', pending: 'to do', off: 'not scheduled' }

/** Today's habits to tick, with how the week and the last two weeks went. */
export function HabitsWidget() {
  const { habits, logs, loading, sample, error } = useHabits()
  const today = useToday()
  const due = habits.filter((h) => h.days.includes(weekday(today)) && h.startedOn <= today)
  const week = range(addDays(today, -6), 7)

  // A habit to break counts as kept today until it slips.
  const keptToday = due.filter((h) => { const s = statusOn(h, logs, today, today); return outcome(s) === true || (h.kind === 'break' && s === 'pending') }).length
  const weekRate = keptRate(habits, logs, week, today)
  const best = habits.reduce((m, h) => Math.max(m, streak(h, logs, today)), 0)
  const days = range(addDays(today, -(DAYS - 1)), DAYS)
  const bars = days.map((d) => {
    const rate = keptRate(habits, logs, [d], today)
    return { label: formatDate(d, { weekday: 'narrow' }), value: rate === null ? null : rate * 100, now: d === today, tip: `${formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${rate === null ? 'nothing decided yet' : `${Math.round(rate * 100)}% kept`}` }
  })

  const note = (h: Habit) => {
    if (h.kind === 'build' && h.target > 1) return `${valueOn(logs, h.id, today)}/${h.target}`
    const run = streak(h, logs, today)
    return run ? `${run}d` : ''
  }

  return (
    <Card title="Habits" module="habits" sample={sample}>
      {error && <p className="error-text" role="alert">{error}</p>}
      {loading ? <p className="muted">Loading habits…</p> : !habits.length ? (
        <p className="muted">No habits yet. <Link to="/habits" viewTransition>Add your first habit</Link></p>
      ) : (
        <>
          <div className="kpis">
            <Ring value={due.length ? keptToday / due.length : null} label={`${keptToday} of ${due.length} kept today`}>{keptToday}/{due.length}</Ring>
            <Kpi label="Last 7 days" value={weekRate === null ? '–' : `${Math.round(weekRate * 100)}%`} sub="kept" />
            <Kpi label="Best streak" value={best} sub={best === 1 ? 'day' : 'days'} />
          </div>
          <MiniBars bars={bars} max={100} label="Share of habits kept each day, last two weeks" />
          {due.length > 0 && (
            <ul className="rows habit-rows">
              <li className="habit-week-head" aria-hidden>
                <span className="grow" />
                <span className="week-dots">{week.map((d) => <i key={d}>{formatDate(d, { weekday: 'narrow' })}</i>)}</span>
                <span className="habit-note" />
              </li>
              {due.map((h) => (
                <li key={h.id} style={{ '--accent': habitColor(habits, h.id) } as React.CSSProperties}>
                  <HabitToggle habit={h} date={today} today={today} />
                  <span className="grow">{h.name}</span>
                  <span className="week-dots">
                    {week.map((d) => {
                      const s = statusOn(h, logs, d, today)
                      return <i key={d} data-status={s} data-today={d === today || undefined} title={`${formatDate(d, { weekday: 'short' })}: ${STATUS_TEXT[s]}`} />
                    })}
                  </span>
                  <span className="muted habit-note">{note(h)}</span>
                </li>
              ))}
            </ul>
          )}
          {!due.length && <p className="muted">Nothing is scheduled today.</p>}
        </>
      )}
    </Card>
  )
}
