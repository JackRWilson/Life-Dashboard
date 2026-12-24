import { addDays, formatDate, formatTime, range, useToday } from '@/core/dates'
import { Kpi, MiniBars, MiniLine } from '@/ui/mini'
import { Card } from '@/ui/ui'
import { meanScore, moodOf, newEntry, SCALE, type MoodEntry } from './model'
import { MoodDot, MoodPicker } from './MoodPicker'
import { useMood } from './MoodProvider'

export const timeOf = (e: MoodEntry) => { const d = new Date(e.at); return formatTime(`${d.getHours()}:${d.getMinutes()}`) }
const hours = (e: MoodEntry) => { const d = new Date(e.at); return d.getHours() + d.getMinutes() / 60 }
// SCALE runs best first: find the ends by value, so better is always higher.
const scores = SCALE.map((s) => s.score), LOW = Math.min(...scores), HIGH = Math.max(...scores)

/** One tap to log how you feel, today's moods by hour, and the last week. */
export function MoodWidget() {
  const today = useToday()
  const { on, add, remove, sample, loading, error } = useMood()
  const list = on(today)
  const average = meanScore(list)
  const last = list[0]
  const days = range(addDays(today, -6), 7)
  const weekMean = meanScore(days.flatMap((d) => on(d)))
  // Bars rise from "very bad", so a better day is a taller bar, in that day's mood color.
  const bars = days.map((d) => {
    const m = meanScore(on(d))
    return { label: formatDate(d, { weekday: 'narrow' }), value: m === null ? null : m - LOW + 0.5, color: m === null ? undefined : moodOf(m).color, now: d === today, tip: `${formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${m === null ? 'no check-ins' : moodOf(m).label.toLowerCase()}` }
  })
  const dots = [...list].reverse().map((e) => ({ x: hours(e), y: e.score, color: moodOf(e.score).color, tip: `${timeOf(e)}: ${moodOf(e.score).label}` }))
  // 7am to 11pm, stretched to take in an early or late check-in so every dot stays on the chart.
  const xMin = Math.min(7, Math.floor(Math.min(...dots.map((d) => d.x)) - 0.5)), xMax = Math.max(23, Math.ceil(Math.max(...dots.map((d) => d.x)) + 0.5))
  const ticks = [0, 4, 8, 12, 16, 20, 24].filter((h) => h > xMin && h < xMax).map((h) => ({ x: h, label: h % 12 === 0 ? (h === 12 ? '12p' : '12a') : `${h % 12}${h < 12 ? 'a' : 'p'}` }))

  return (
    <Card title="Mood" module="mood" sample={sample}>
      {error && <p className="error-text" role="alert">{error}</p>}
      {loading ? <p className="muted">Loading moods…</p> : (
        <>
          <div className="kpis">
            <Kpi label="Today" value={average === null ? '–' : <><MoodDot color={moodOf(average).color} />{moodOf(average).label}</>} sub={`${list.length} check-in${list.length === 1 ? '' : 's'}`} />
            <Kpi label="Last 7 days" value={weekMean === null ? '–' : <><MoodDot color={moodOf(weekMean).color} />{moodOf(weekMean).label}</>} />
          </div>
          <div className="mood-charts">
            <div>
              <h3>Today by hour</h3>
              {dots.length ? <MiniLine dots={dots} xMin={xMin} xMax={xMax} yMin={LOW} yMax={HIGH} label="Today's moods by hour" ticks={ticks} />
                : <p className="muted">No check-ins yet today.</p>}
            </div>
            <div>
              <h3>Last 7 days</h3>
              <MiniBars bars={bars} max={HIGH - LOW + 0.5} label="Average mood each day, last week" />
            </div>
          </div>
          <MoodPicker onPick={(score) => add(newEntry(score, ''))} />
          {last && !sample && Date.now() - Date.parse(last.at) < 5 * 60_000 && (
            <div className="card-footer">
              <span className="mood-line"><MoodDot color={moodOf(last.score).color} />{moodOf(last.score).label} at {timeOf(last)}</span>
              <button className="text-btn" onClick={() => remove(last.id)}>Undo</button>
            </div>
          )}
        </>
      )}
    </Card>
  )
}
