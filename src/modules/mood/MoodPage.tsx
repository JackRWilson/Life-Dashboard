import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { MoodStatus } from '@/app/PageStatus'
import { useEffect, useRef, useState } from 'react'
import { addDays, formatDate, formatTime, range, shortDate, toKey, useToday, weekStart, type DateKey } from '@/core/dates'
import { LineChart } from '@/ui/charts'
import { Hero } from '@/ui/Hero'
import { Card, Dialog, PageHeader, SampleTag, Segmented } from '@/ui/ui'
import { byHour, hourOf, meanScore, moodOf, newEntry, SCALE, type MoodEntry } from './model'
import { MoodFace, QuickFaces, SUGGESTED_TAGS, tagsOf } from './MoodFace'
import { MoodPicker } from './MoodPicker'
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
/** Lines and the shade under them run from the bad colors at the bottom to the good ones at the top. */
const GRADIENT = SCALE.map((s) => ({ value: s.score, color: s.color }))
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
  const [quick, setQuick] = useState<number | null>(null)
  useEffect(() => {
    if (quick === null) return
    const timer = setTimeout(() => setQuick(null), 1800)
    return () => clearTimeout(timer)
  }, [quick])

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
  const logNow = (s: number) => { add(newEntry(s, '')); setQuick(s) }
  const toggleTag = (t: string) => setNote((n) => (tagsOf(n).includes(t) ? n.replace(new RegExp(`\\s*#${t}\\b`, 'i'), '').trim() : `${n.trim()} #${t}`.trim()))
  const usedTags = [...new Set([...SUGGESTED_TAGS, ...entries.flatMap((e) => tagsOf(e.note))])].slice(0, 14)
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

      <MoodHero day={day} today={today} name={name} list={list} entries={entries} on={on} quick={quick} onQuick={logNow} />

      <div className="stack">
        <h2 className="section-title">Your day</h2>
        <div className="chart-grid">
          <LineChart title={name} subtitle={average === null ? 'Nothing logged' : `Average: ${describe(average).toLowerCase()}`} {...axis}
            labels={dayHours.map(hourLabel)} format={describe} series={[{ name: 'Mood', color: COLOR, pointColor: tint, gradient: GRADIENT, values: byHour(list, dayHours) }]} />
          <Card title="Check-ins">
            {!list.length && <p className="muted">Nothing was logged on this day.</p>}
            <ul className="rows mood-list">
              {list.map((e) => (
                <li key={e.id}>
                  <div className="grow">
                    <span className="mood-pill" style={{ '--c': moodOf(e.score).color } as React.CSSProperties}><MoodFace score={e.score} size={18} />{moodOf(e.score).label}</span>
                    {e.note.replace(/#[\p{L}\p{N}_-]+/gu, '').trim() && <p className="muted mood-note">{e.note.replace(/#[\p{L}\p{N}_-]+/gu, '').trim()}</p>}
                    {tagsOf(e.note).length > 0 && <span className="mood-tags">{tagsOf(e.note).map((t) => <span key={t} className="mood-tag">#{t}</span>)}</span>}
                  </div>
                  <span className="muted">{timeOf(e)}</span>
                  {!sample && <button className="icon-btn" aria-label={`Delete the check-in at ${timeOf(e)}`} onClick={() => remove(e.id)}><Trash2 size={16} /></button>}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <h2 className="section-title">Your moods</h2>
        <div className="chart-grid">
          <MoodMonth day={day} today={today} on={on} onPick={(d) => setPicked(d === today ? null : d)} />
          <GoodDays entries={entries} />
        </div>

        <div className="filters">
          <h2 className="section-title grow">Patterns</h2>
          <Segmented label="Time range" value={span} onChange={setSpan} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '180', label: '180 days' }]} />
        </div>
        <div className="chart-grid">
          <LineChart title="Over time" subtitle={size === 1 ? 'Average per day' : 'Average per week'} {...axis} labels={groups.map((g) => shortDate(g[0]!))} format={describe}
            series={[{ name: 'Mood', color: COLOR, pointColor: tint, gradient: GRADIENT, values: groups.map((g) => meanScore(g.flatMap(on))) }]} />
          <LineChart title="By time of day" subtitle="Average per hour" {...axis} labels={ASKED.map(hourLabel)} format={describe}
            series={[{ name: 'Mood', color: COLOR, pointColor: tint, gradient: GRADIENT, values: byHour(recent, ASKED) }]} />
        </div>
      </div>

      {logging && (
        <Dialog title={day === today ? 'How have you been feeling?' : `How did you feel on ${shortDate(day)}?`} onClose={() => setLogging(false)}>
          <form className="mood-form" onSubmit={(e) => { e.preventDefault(); save() }}>
            <MoodPicker value={score ?? NaN} onPick={pick} />
            <input aria-label="Note" placeholder="Note (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="mood-tags pick" role="group" aria-label="Tags">
              {usedTags.map((t) => <button key={t} type="button" className="mood-tag" aria-pressed={tagsOf(note).includes(t)} onClick={() => toggleTag(t)}>#{t}</button>)}
            </div>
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

/** Today's mood as a face, set against your usual, with one tap to log how you feel now. */
function MoodHero({ day, today, name, list, entries, on, quick, onQuick }: {
  day: DateKey; today: DateKey; name: string; list: MoodEntry[]; entries: MoodEntry[]; on(d: DateKey): MoodEntry[]; quick: number | null; onQuick(score: number): void
}) {
  const average = meanScore(list)
  const span = (from: number, days: number) => meanScore(range(addDays(day, from), days).flatMap(on))
  const usual = meanScore(entries.filter((e) => e.date < day && e.date >= addDays(day, -30)))
  const [week, weekBefore] = [span(-6, 7), span(-13, 7)]
  const month = span(-29, 30)
  const diff = average === null || usual === null ? null : average - usual
  const versus = diff === null ? null : diff > 0.4 ? 'Better than your usual' : diff < -0.4 ? 'Lower than your usual' : 'About your usual'
  return (
    <Hero
      visual={<MoodFace score={average} size={88} />}
      eyebrow={name}
      title={average === null ? (day === today ? 'No check-ins yet today' : 'Nothing logged') : moodOf(average).label}
      sub={versus && usual !== null && <>{versus} <span className="muted">(last 30 days: {moodOf(usual).label.toLowerCase()})</span></>}
      facts={[
        { label: 'Check-ins', value: String(list.length), note: day === today ? 'today' : 'that day' },
        { label: 'This week', value: week === null ? '–' : moodOf(week).label, trend: week === null || weekBefore === null ? null : { by: week - weekBefore, text: signed(week - weekBefore) } },
        { label: 'Last 30 days', value: month === null ? '–' : moodOf(month).label },
      ]}
    >
      {day === today && (
        <div className="hero-quick">
          <span className="muted">{quick === null ? 'How are you right now?' : `Saved: ${moodOf(quick).label.toLowerCase()}`}</span>
          <QuickFaces onPick={onQuick} saved={quick} />
        </div>
      )}
    </Hero>
  )
}

/** A month of days, each in the color of its mood. A day opens it above. */
function MoodMonth({ day, today, on, onPick }: { day: DateKey; today: DateKey; on(d: DateKey): MoodEntry[]; onPick(d: DateKey): void }) {
  const [month, setMonth] = useState(day.slice(0, 7))
  useEffect(() => setMonth(day.slice(0, 7)), [day])
  const first = `${month}-01`
  const [y = 0, m = 1] = month.split('-').map(Number)
  const length = new Date(y, m, 0).getDate()
  const start = weekStart(first)
  const cells = range(start, Math.ceil((range(start, 42).indexOf(addDays(first, length - 1)) + 1) / 7) * 7)
  const shift = (by: number) => setMonth(toKey(new Date(y, m - 1 + by, 1)).slice(0, 7))
  return (
    <Card title={formatDate(first, { month: 'long', year: 'numeric' })} aside={
      <>
        <button className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
        <button className="icon-btn" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => shift(1)}><ChevronRight size={18} /></button>
      </>
    }>
      <div className="mood-month">
        {cells.slice(0, 7).map((d) => <span key={`h${d}`} className="mood-month-head">{formatDate(d, { weekday: 'narrow' })}</span>)}
        {cells.map((d) => {
          const avg = meanScore(on(d))
          const inMonth = d.startsWith(month)
          return (
            <button key={d} type="button" className="mood-month-day" disabled={d > today} data-out={!inMonth || undefined} data-active={d === day || undefined}
              style={avg === null ? undefined : { '--c': moodOf(avg).color } as React.CSSProperties} data-mood={avg !== null || undefined}
              aria-label={`${formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${avg === null ? 'nothing logged' : moodOf(avg).label}`}
              onClick={() => onPick(d)}>{Number(d.slice(8))}</button>
          )
        })}
      </div>
    </Card>
  )
}

/** Tags (#gym, #tired) and how the check-ins that carry them compare with the rest. */
function GoodDays({ entries }: { entries: MoodEntry[] }) {
  const all = meanScore(entries)
  const tags = [...new Set(entries.flatMap((e) => tagsOf(e.note)))]
    .map((t) => { const with_ = entries.filter((e) => tagsOf(e.note).includes(t)); return { t, n: with_.length, avg: meanScore(with_)! } })
    .filter((x) => x.n >= 3)
    .sort((a, b) => b.avg - a.avg)
  return (
    <Card title="What goes with your moods" aside={<span className="muted">From the tags on your check-ins</span>}>
      {!tags.length || all === null ? (
        <p className="muted">Add tags like #gym or #tired when you log a mood. Once a tag has been used a few times, this shows how those moments compare with the rest.</p>
      ) : (
        <ul className="rows tag-moods">
          {tags.slice(0, 8).map(({ t, n, avg }) => (
            <li key={t}>
              <span className="mood-tag">#{t}</span>
              <span className="grow tag-bar"><i style={{ '--c': moodOf(avg).color, width: `${((avg + 3) / 6) * 100}%` } as React.CSSProperties} /></span>
              <span className="tag-delta" data-good={avg - all > 0.15 || undefined} data-bad={avg - all < -0.15 || undefined}>{signed(avg - all)}</span>
              <span className="muted tag-n">{n}×</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
