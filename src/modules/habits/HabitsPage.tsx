import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { HabitsStatus } from '@/app/PageStatus'
import { useState } from 'react'
import { addDays, formatDate, range, shortDate, useToday, weekStart, type DateKey } from '@/core/dates'
import { Card, PageHeader } from '@/ui/ui'
import { HabitForm } from './HabitForm'
import { HabitToggle } from './HabitToggle'
import { useHabits } from './HabitsProvider'
import { keptRate, streak, type Habit } from './model'

const HEATMAP_WEEKS = 26
const percent = (rate: number | null) => (rate === null ? '–' : `${Math.round(rate * 100)}%`)

export default function HabitsPage() {
  const api = useHabits()
  const { habits, logs } = api
  const today = useToday()
  const [offset, setOffset] = useState(0)
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)

  // Seven days ending today, so the grid is just as useful on a Monday.
  const days = range(addDays(today, offset * 7 - 6), 7)
  const last30 = range(addDays(today, -29), 30)
  const add = (
    <button className="btn primary" onClick={() => setEditing('new')} disabled={api.loading}>
      <Plus size={18} aria-hidden />Add habit
    </button>
  )

  const group = (title: string, items: Habit[]) => items.length > 0 && (
    <tbody>
      <tr className="group-row"><th colSpan={10} scope="rowgroup">{title}</th></tr>
      {items.map((h) => (
        <tr key={h.id}>
          <th scope="row"><button className="link-btn" onClick={() => setEditing(h)} title="Edit habit">{h.name}</button></th>
          {days.map((d) => (
            <td key={d} className="day-cell" data-today={d === today || undefined}>
              <HabitToggle habit={h} date={d} today={today} />
            </td>
          ))}
          <td className="num"><span className="cell-label">Streak </span>{streak(h, logs, today)}</td>
          <td className="num"><span className="cell-label">30 days </span>{percent(keptRate([h], logs, last30, today))}</td>
        </tr>
      ))}
    </tbody>
  )

  return (
    <>
      <HabitsStatus />
      <PageHeader title="Habits" />
      <div className="kpi-row">
        {habits.length > 0 && (
          <div className="kpi-box"><b>{percent(keptRate(habits, logs, last30, today))}</b><span>kept over the last 30 days</span></div>
        )}
        {add}
      </div>

      {api.error && (
        <div className="notice error" role="alert">
          <p>{api.error}</p>
          <button className="btn" onClick={api.retry}>Try again</button>
        </div>
      )}
      {api.sample && (
        <div className="notice">
          <p>These are sample habits, so you can look around. Clear them when you’re ready to track your own.</p>
          <button className="btn" onClick={api.clearSample}>Clear samples</button>
        </div>
      )}
      {api.importable > 0 && (
        <div className="notice">
          <p>This browser has {api.importable} {api.importable === 1 ? 'habit' : 'habits'} from before you signed in.</p>
          <button className="btn" onClick={api.importLocal}>Copy to my account</button>
        </div>
      )}

      {api.loading ? <p className="muted">Loading habits…</p> : !habits.length ? (
        !api.error && (
          <div className="empty">
            <h2>Start with one habit</h2>
            <p>Add something to do more often, or something to stop. You can fill in past days too.</p>
          </div>
        )
      ) : (
        <div className="stack">
          <Card
            title={offset === 0 ? 'Last 7 days' : `${shortDate(days[0]!)} to ${shortDate(days[6]!)}`}
            aside={
              <>
                {offset !== 0 && <button className="btn quiet" onClick={() => setOffset(0)}>Today</button>}
                <button className="icon-btn" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft size={18} /></button>
                <button className="icon-btn" aria-label="Next week" disabled={offset === 0} onClick={() => setOffset(offset + 1)}><ChevronRight size={18} /></button>
              </>
            }
          >
            <table className="habit-table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Habit</span></th>
                  {days.map((d) => (
                    <th key={d} scope="col" className="day-cell" data-today={d === today || undefined}>
                      {formatDate(d, { weekday: 'short' })}<b>{Number(d.slice(8))}</b>
                    </th>
                  ))}
                  <th scope="col" className="num">Streak</th>
                  <th scope="col" className="num">30 days</th>
                </tr>
              </thead>
              {group('Build', habits.filter((h) => h.kind === 'build'))}
              {group('Break (tap a day to record a slip)', habits.filter((h) => h.kind === 'break'))}
            </table>
          </Card>
          <Consistency habits={habits} today={today} />
        </div>
      )}

      {editing && (
        <HabitForm habit={editing === 'new' ? null : editing} onSave={api.save} onDelete={api.remove} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

function Consistency({ habits, today }: { habits: Habit[]; today: DateKey }) {
  const { logs } = useHabits()
  const [active, setActive] = useState<DateKey | null>(null)
  const weeks = range(addDays(weekStart(today), -7 * (HEATMAP_WEEKS - 1)), HEATMAP_WEEKS * 7)
  // Today is still open, so it would look better or worse than it is.
  const rate = (d: DateKey) => (d < today ? keptRate(habits, logs, [d], today) : null)
  const describe = (d: DateKey) => `${formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${
    rate(d) === null ? 'nothing recorded' : `${percent(rate(d))} kept`}`

  return (
    <Card title="Last six months" aside={
      <span className="heat-key" aria-hidden>None kept{[0, 1, 2, 3, 4].map((n) => <i key={n} data-level={n} />)}All kept</span>
    }>
      <div className="heatmap" role="img" onMouseLeave={() => setActive(null)}
        aria-label={`Share of habits kept each day for ${HEATMAP_WEEKS} weeks. ${percent(keptRate(habits, logs, weeks, today))} overall.`}>
        {weeks.map((d) => {
          const r = rate(d)
          return <i key={d} data-level={r === null ? undefined : Math.round(r * 4)} data-active={d === active || undefined}
            data-future={d >= today || undefined} onMouseEnter={() => setActive(d >= today ? null : d)} />
        })}
      </div>
      <p className="muted heat-caption">{describe(active ?? addDays(today, -1))}</p>
    </Card>
  )
}
