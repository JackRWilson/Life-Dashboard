import { formatTime, useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { meanScore, moodOf, newEntry, type MoodEntry } from './model'
import { MoodDot, MoodPicker } from './MoodPicker'
import { useMood } from './MoodProvider'

export const timeOf = (e: MoodEntry) => { const d = new Date(e.at); return formatTime(`${d.getHours()}:${d.getMinutes()}`) }

/** One tap to log how you feel, with today so far below it. */
export function MoodWidget() {
  const today = useToday()
  const { on, add, remove, sample, loading, error } = useMood()
  const list = on(today)
  const average = meanScore(list)
  const last = list[0]
  return (
    <Card title="Mood" module="mood" sample={sample}>
      {error && <p className="error-text" role="alert">{error}</p>}
      {loading ? <p className="muted">Loading moods…</p> : (
        <>
          <p className="muted mood-ask">How have you been feeling this last hour?</p>
          <MoodPicker onPick={(score) => add(newEntry(score, ''))} />
          <div className="card-footer">
            {last && average !== null ? (
              <>
                <span className="mood-line"><MoodDot color={moodOf(last.score).color} />{moodOf(last.score).label} at {timeOf(last)}</span>
                {!sample && Date.now() - Date.parse(last.at) < 5 * 60_000
                  ? <button className="text-btn" onClick={() => remove(last.id)}>Undo</button>
                  : <span className="muted">Today: {moodOf(average).label.toLowerCase()}</span>}
              </>
            ) : <span className="muted">Nothing logged today yet.</span>}
          </div>
        </>
      )}
    </Card>
  )
}
