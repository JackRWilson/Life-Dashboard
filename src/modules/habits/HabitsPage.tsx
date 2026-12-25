import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Flame, Plus, X } from 'lucide-react'
import { HabitsStatus } from '@/app/PageStatus'
import { useState } from 'react'
import { addDays, formatDate, range, shortDate, useToday, weekStart, type DateKey } from '@/core/dates'
import { useWide } from '@/core/useWide'
import { Hero } from '@/ui/Hero'
import { Ring } from '@/ui/mini'
import { Card, PageHeader } from '@/ui/ui'
import { HabitForm } from './HabitForm'
import { HabitToggle } from './HabitToggle'
import { useHabits } from './HabitsProvider'
import { keptRate, milestoneOf, outcome, statusOn, streak, type Habit, type Logs } from './model'

const percent = (rate: number | null) => (rate === null ? '–' : `${Math.round(rate * 100)}%`)
/** Percentage points between two rates, for a trend arrow. */
const change = (now: number | null, before: number | null) => (now === null || before === null ? null : { by: Math.round((now - before) * 100), text: `${now >= before ? '+' : '−'}${Math.abs(Math.round((now - before) * 100))} pts` })
const tint = (color: string) => ({ '--accent': color }) as React.CSSProperties

export default function HabitsPage() {
  const api = useHabits()
  const { habits, all, archived, logs, colorOf } = api
  const today = useToday()
  const [ordering, setOrdering] = useState(false)
  const [offset, setOffset] = useState(0)
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)

  // Seven days ending today, so the grid is just as useful on a Monday.
  const days = range(addDays(today, offset * 7 - 6), 7)
  const last30 = range(addDays(today, -29), 30)
  const add = (
    <button className="btn primary" onClick={() => setEditing('new')} disabled={api.loading} aria-label="Add habit">
      <Plus size={18} aria-hidden /><span className="btn-text">Add habit</span>
    </button>
  )

  const group = (title: string, items: Habit[]) => items.length > 0 && (
    <tbody>
      <tr className="group-row"><th colSpan={10} scope="rowgroup">{title}</th></tr>
      {items.map((h, i) => (
        <tr key={h.id} style={tint(colorOf(h.id))}>
          <th scope="row">
            <span className="habit-head">
              {ordering && (
                <span className="habit-order">
                  <button className="icon-btn" aria-label={`Move ${h.name} up`} disabled={i === 0} onClick={() => api.move(h.id, -1)}><ArrowUp size={16} /></button>
                  <button className="icon-btn" aria-label={`Move ${h.name} down`} disabled={i === items.length - 1} onClick={() => api.move(h.id, 1)}><ArrowDown size={16} /></button>
                </span>
              )}
              <button className="link-btn habit-name" onClick={() => setEditing(h)} title="Edit habit"><i className="habit-swatch" aria-hidden />{h.name}</button>
            </span>
          </th>
          {days.map((d) => (
            <td key={d} className="day-cell" data-today={d === today || undefined}>
              <HabitToggle habit={h} date={d} today={today} />
            </td>
          ))}
          <td className="num"><span className="cell-label">Streak </span><Streak n={streak(h, logs, today)} /></td>
          <td className="num"><span className="cell-label">30 days </span>{percent(keptRate([h], logs, last30, today))}</td>
        </tr>
      ))}
    </tbody>
  )

  return (
    <>
      <HabitsStatus />
      <PageHeader title="Habits" actions={add}
        headline={all.length ? `${percent(keptRate(all, logs, last30, today))} kept · 30 days` : 'Habits'} />
      {!api.loading && habits.length > 0 && <HabitsHero habits={habits} all={all} logs={logs} today={today} />}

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

      {api.loading ? <p className="muted">Loading habits…</p> : !all.length ? (
        !api.error && (
          <div className="empty">
            <h2>Start with one habit</h2>
            <p>Add something to do more often, or something to stop. You can fill in past days too.</p>
          </div>
        )
      ) : (
        <div className="stack habits-stack">
          {!habits.length && <div className="empty"><h2>Nothing tracked right now</h2><p>Add a habit, or bring back one of your past habits below.</p></div>}
          {habits.length > 0 && <Card
            title={offset === 0 ? 'Last 7 days' : `${shortDate(days[0]!)} to ${shortDate(days[6]!)}`}
            aside={
              <>
                <button className="btn quiet" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>{ordering ? 'Done' : <><ArrowUpDown size={16} aria-hidden />Reorder</>}</button>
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
          </Card>}
          <Consistency habits={all} today={today} />
          {archived.length > 0 && <PastHabits habits={archived} today={today} />}
        </div>
      )}

      {editing && (
        <HabitForm habit={editing === 'new' ? null : editing} color={editing === 'new' ? null : colorOf(editing.id)} onColor={api.setColor} onSave={api.save} onArchive={api.archive} onDelete={api.remove} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

/** Today in a ring, the longest streak going, and how the last week and month compare with the ones before. */
function HabitsHero({ habits, all, logs, today }: { habits: Habit[]; all: Habit[]; logs: Logs; today: DateKey }) {
  const { colorOf } = useHabits()
  const due = habits.filter((h) => statusOn(h, logs, today, today) !== 'off')
  // A habit to break counts as kept today until it slips.
  const kept = due.filter((h) => { const s = statusOn(h, logs, today, today); return outcome(s) === true || (h.kind === 'break' && s === 'pending') }).length
  // Habits you've stopped tracking still count for the days they were tracked.
  const rate = (from: number, days: number) => keptRate(all, logs, range(addDays(today, from), days), today)
  const [week, weekBefore, month, monthBefore] = [rate(-6, 7), rate(-13, 7), rate(-29, 30), rate(-59, 30)]
  const runs = habits.map((h) => ({ h, n: streak(h, logs, today) })).sort((a, b) => b.n - a.n)
  const top = runs[0]
  const going = runs.filter((r) => r.n >= 7).length
  return (
    <Hero
      visual={<Ring value={due.length ? kept / due.length : null} color="var(--app)" label={`${kept} of ${due.length} kept today`}>{kept}/{due.length}</Ring>}
      eyebrow="Today"
      title={!due.length ? 'Nothing scheduled today' : kept === due.length ? 'All kept today' : `${kept} of ${due.length} kept today`}
      sub={top && top.n > 0 && <span className="hero-streak" style={tint(colorOf(top.h.id))}><Flame size={16} aria-hidden /> {top.n}-day streak: <b>{top.h.name}</b>{milestoneOf(top.n) && <span className="milestone">{milestoneOf(top.n)}+ days</span>}</span>}
      facts={[
        { label: 'Last 7 days', value: percent(week), trend: change(week, weekBefore) },
        { label: 'Last 30 days', value: percent(month), trend: change(month, monthBefore) },
        { label: 'Streaks of 7+', value: String(going), note: `of ${habits.length} habits` },
      ]}
    />
  )
}

/** A streak, with a flame once it's a week long. */
function Streak({ n }: { n: number }) {
  const m = milestoneOf(n)
  return <span className="streak" data-hot={n >= 7 || undefined} title={m ? `Past the ${m}-day mark` : undefined}>{n >= 7 && <Flame size={14} aria-hidden />}{n}</span>
}

/** Every day of the last year (half a year on phones) as a small square, like a contribution graph. A day opens its habits. */
function Consistency({ habits, today }: { habits: Habit[]; today: DateKey }) {
  const { logs, colorOf } = useHabits()
  const wide = useWide()
  const count = wide ? 53 : 26
  const [picked, setPicked] = useState<DateKey | null>(null)
  const first = addDays(weekStart(today), -7 * (count - 1))
  const days = range(first, count * 7)
  const weeks = Array.from({ length: count }, (_, i) => days.slice(i * 7, i * 7 + 7))
  // Today is still open, so it would look better or worse than it is.
  const rate = (d: DateKey) => (d < today ? keptRate(habits, logs, [d], today) : null)
  const day = picked ?? addDays(today, -1)
  const scheduled = habits.filter((h) => statusOn(h, logs, day, today) !== 'off')

  return (
    <Card title={wide ? 'Past year' : 'Past six months'} aside={
      <span className="heat-key" aria-hidden>None kept{[0, 1, 2, 3, 4].map((n) => <i key={n} data-level={n} />)}All kept</span>
    }>
      <div className="contrib" style={{ '--weeks': count } as React.CSSProperties}>
        <span className="contrib-corner" />
        {weeks.map((w, i) => {
          const firstOfMonth = w.find((d) => d.endsWith('-01'))
          // The first column names its month too, unless a new month starts right after it.
          const lead = i === 0 && !weeks.slice(1, 3).some((x) => x.some((d) => d.endsWith('-01')))
          return <span key={w[0]} className="contrib-month">{(firstOfMonth || lead) && formatDate(firstOfMonth ?? w[0]!, { month: 'short' })}</span>
        })}
        {weeks[0]!.map((d, row) => (
          <span key={d} className="contrib-weekday" style={{ gridRow: row + 2 }}>{row % 2 === 0 ? formatDate(d, { weekday: 'short' }) : ''}</span>
        ))}
        {days.map((d, i) => {
          const r = rate(d)
          const future = d >= today
          return (
            <button key={d} type="button" className="contrib-day" style={{ gridColumn: Math.floor(i / 7) + 2, gridRow: (i % 7) + 2 }}
              data-level={r === null ? undefined : Math.round(r * 4)} data-future={future || undefined} data-active={d === day || undefined} disabled={future}
              aria-label={`${formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${r === null ? 'nothing recorded' : `${percent(r)} kept`}`}
              onClick={() => setPicked(d)} />
          )
        })}
      </div>
      <div className="contrib-detail">
        <p><b>{formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}</b> <span className="muted">{rate(day) === null ? 'Nothing recorded' : `${percent(rate(day))} kept`}</span></p>
        {scheduled.length > 0 && (
          <ul className="habit-chips">
            {scheduled.map((h) => {
              const ok = outcome(statusOn(h, logs, day, today))
              return (
                <li key={h.id} style={tint(colorOf(h.id))} data-kept={ok === null ? undefined : ok}>
                  {ok === true ? <Check size={14} strokeWidth={3} aria-label="kept" /> : ok === false ? <X size={14} strokeWidth={3} aria-label="missed" /> : null}{h.name}
                </li>
              )
            })}
          </ul>
        )}
        {!scheduled.length && <p className="muted">No habits were scheduled.</p>}
      </div>
    </Card>
  )
}

/** Habits you stopped tracking, with their history: bring one back, or delete it for good. */
function PastHabits({ habits, today }: { habits: Habit[]; today: DateKey }) {
  const { logs, colorOf, restore, remove } = useHabits()
  const [deleting, setDeleting] = useState<string | null>(null)
  return (
    <Card title="Past habits" aside={<span className="muted">Their history still counts above</span>}>
      <ul className="rows past-habits">
        {habits.map((h) => {
          const days = h.endedOn! >= h.startedOn ? range(h.startedOn, Math.round((Date.parse(h.endedOn!) - Date.parse(h.startedOn)) / 864e5) + 1) : []
          return (
            <li key={h.id} style={tint(colorOf(h.id))}>
              <i className="habit-swatch" aria-hidden />
              <div className="grow">
                <b>{h.name}</b>
                <p className="muted">{when(h.startedOn, today)} to {when(h.endedOn!, today)} · {percent(keptRate([h], logs, days, today))} kept · best streak {bestStreak(h, logs, days, today)} days</p>
              </div>
              {deleting === h.id ? (
                <span className="actions">
                  <span className="muted">Delete it and its history for good?</span>
                  <button className="btn" onClick={() => setDeleting(null)}>Keep it</button>
                  <button className="btn danger" onClick={() => remove(h.id)}>Delete</button>
                </span>
              ) : (
                <span className="actions">
                  <button className="btn" onClick={() => restore(h.id)}>Track again</button>
                  <button className="btn quiet danger-text" onClick={() => setDeleting(h.id)}>Delete</button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** "Mar 3", or "Mar 3, 2025" for another year. */
const when = (d: DateKey, today: DateKey) => formatDate(d, { month: 'short', day: 'numeric', ...(d.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) })

/** The longest run of kept days in these days. */
function bestStreak(h: Habit, logs: Logs, days: DateKey[], today: DateKey) {
  let best = 0, run = 0
  for (const d of days) {
    const kept = outcome(statusOn(h, logs, d, today))
    if (kept === false) run = 0
    else if (kept) best = Math.max(best, ++run)
  }
  return best
}
