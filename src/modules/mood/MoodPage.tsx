import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { MoodStatus } from '@/app/PageStatus'
import { useRef, useState } from 'react'
import { addDays, formatDate, formatTime, range, shortDate, useToday } from '@/core/dates'
import { LineChart } from '@/ui/charts'
import { Card, Dialog, PageHeader, SampleTag, Segmented } from '@/ui/ui'
import { byHour, hourOf, meanScore, moodOf, newEntry, SCALE } from './model'
import { MoodDot, MoodPicker } from './MoodPicker'
import { useMood } from './MoodProvider'
import { timeOf } from './MoodWidget'

const COLOR = 'var(--series-1)'
const tint = (v: number) => moodOf(v).color
const STEPS = SCALE.map((s) => s.score).toReversed()
/** The hours the phone app asks about, 9 to 21. */
const ASKED = Array.from({ length: 13 }, (_, i) => i + 9)
const hourLabel = (h: number) => formatTime(`${h}:00`).replace(':00', '')
const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`
const describe = (v: number) => `${moodOf(v).label} (${signed(v)})`
const axis = { ticks: STEPS, formatTick: (v: number) => ({ [-2]: 'Bad', 0: 'Neutral', 2: 'Good' })[v] ?? '', connect: true }

export default function MoodPage() {
  const today = useToday()
  const { on, entries, add, remove, sample, loading, error, importable, importLocal } = useMood()
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [time, setTime] = useState('')
  const [span, setSpan] = useState<'30' | '90' | '180'>('30')
  const [logging, setLogging] = useState(false)

  const day = picked ?? today
  const list = on(day)
  const average = meanScore(list)
  const hours = [...new Set([...ASKED, ...list.map(hourOf)])].sort((a, b) => a - b)
  const first = Math.min(...hours)
  const dayHours = Array.from({ length: Math.max(...hours) - first + 1 }, (_, i) => first + i)

  const days = range(addDays(today, 1 - Number(span)), Number(span))
  const recent = entries.filter((e) => e.date >= days[0]!)
  // Long spans are averaged per week, so the line stays readable.
  const size = span === '30' ? 1 : 7
  const groups = Array.from({ length: Math.ceil(days.length / size) }, (_, i) => days.slice(i * size, (i + 1) * size))

  // A double click submits twice before the form clears: one pick saves once.
  const saved = useRef(false)
  const pick = (s: number) => { saved.current = false; setScore(s) }
  const save = () => {
    if (score === null || saved.current) return
    saved.current = true
    // Another day needs a time; today without one means now.
    const clock = time || (day === today ? null : '12:00')
    const [h = 0, m = 0] = clock?.split(':').map(Number) ?? []
    const [y = 0, mo = 1, d = 1] = day.split('-').map(Number)
    const now = new Date()
    const at = clock ? new Date(y, mo - 1, d, h, m) : now
    add(newEntry(score, note, at > now ? now : at))
    setScore(null)
    setNote('')
    setTime('')
    setLogging(false)
  }
  const name = day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : formatDate(day, { weekday: 'long', month: 'short', day: 'numeric' })

  if (loading) return <><PageHeader title="Mood" /><p className="muted">Loading moods…</p></>
  return (
    <>
      <MoodStatus />
      <PageHeader title="Mood" headline={name} center={
        <>
          <button className="icon-btn" aria-label="Previous day" onClick={() => setPicked(addDays(day, -1))}><ChevronLeft size={20} /></button>
          <b className="mood-day" aria-live="polite">{name}</b>
          <button className="icon-btn" aria-label="Next day" disabled={day >= today} onClick={() => setPicked(addDays(day, 1) >= today ? null : addDays(day, 1))}><ChevronRight size={20} /></button>
        </>
      } actions={
        <button className="btn primary" aria-label="Log mood" onClick={() => setLogging(true)}><Plus size={18} aria-hidden /><span className="btn-text">Log mood</span></button>
      }>
        {sample && <><SampleTag /> These check-ins are made up. Your first one replaces them.</>}
      </PageHeader>
      {error && <div className="notice error" role="alert"><p>{error}</p></div>}
      {importable > 0 && (
        <div className="notice">
          <p>{importable} {importable === 1 ? 'check-in was' : 'check-ins were'} logged in this browser before you signed in.</p>
          <button className="btn" onClick={importLocal}>Copy to my account</button>
        </div>
      )}

      <div className="stack">
        <div className="chart-grid">
          <LineChart title={name} subtitle={average === null ? 'Nothing logged' : `Average: ${describe(average).toLowerCase()}`} {...axis}
            labels={dayHours.map(hourLabel)} format={describe} series={[{ name: 'Mood', color: COLOR, pointColor: tint, values: byHour(list, dayHours) }]} />
          <Card title="Check-ins">
            {!list.length && <p className="muted">Nothing was logged on this day.</p>}
            <ul className="rows mood-list">
              {list.map((e) => (
                <li key={e.id}>
                  <MoodDot color={moodOf(e.score).color} />
                  <div className="grow"><b>{moodOf(e.score).label}</b>{e.note && <p className="muted">{e.note}</p>}</div>
                  <span className="muted">{timeOf(e)}</span>
                  {!sample && <button className="icon-btn" aria-label={`Delete the check-in at ${timeOf(e)}`} onClick={() => remove(e.id)}><Trash2 size={16} /></button>}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="filters">
          <h2 className="section-title grow">Patterns</h2>
          <Segmented label="Time range" value={span} onChange={setSpan} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '180', label: '180 days' }]} />
        </div>
        <div className="chart-grid">
          <LineChart title="Over time" subtitle={size === 1 ? 'Average per day' : 'Average per week'} {...axis} labels={groups.map((g) => shortDate(g[0]!))} format={describe}
            series={[{ name: 'Mood', color: COLOR, pointColor: tint, values: groups.map((g) => meanScore(g.flatMap(on))) }]} />
          <LineChart title="By time of day" subtitle="Average per hour" {...axis} labels={ASKED.map(hourLabel)} format={describe}
            series={[{ name: 'Mood', color: COLOR, pointColor: tint, values: byHour(recent, ASKED) }]} />
        </div>
      </div>

      {logging && (
        <Dialog title={day === today ? 'How have you been feeling?' : `How did you feel on ${shortDate(day)}?`} onClose={() => setLogging(false)}>
          <form className="mood-form" onSubmit={(e) => { e.preventDefault(); save() }}>
            <MoodPicker value={score ?? NaN} onPick={pick} />
            <input aria-label="Note" placeholder="Note (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            <label className="muted mood-time">{day === today ? 'Time, if not now' : 'Time'}
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
            <div className="dialog-actions">
              <button type="button" className="btn" onClick={() => setLogging(false)}>Cancel</button>
              <button className="btn primary" disabled={score === null}>Save</button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}
