import { addDays, formatMinutes, range, useToday } from '@/core/dates'
import { Link } from 'react-router'
import { Sparkline } from '@/ui/charts'
import { Card } from '@/ui/ui'
import { average, type HealthDay } from './health'
import { useHealth } from './HealthProvider'

const METRICS: { key: keyof HealthDay; label: string; unit?: string; format?(v: number): string; betterDown?: boolean }[] = [
  { key: 'sleepMinutes', label: 'Sleep', format: formatMinutes },
  { key: 'hrv', label: 'HRV', unit: 'ms' },
  { key: 'restingHr', label: 'Resting heart rate', unit: 'bpm', betterDown: true },
  { key: 'bodyBattery', label: 'Body Battery' },
  { key: 'steps', label: 'Steps yesterday' },
  { key: 'stress', label: 'Stress yesterday', betterDown: true },
]

export function HealthWidget() {
  const today = useToday()
  const { on, sample, loading, sync, error } = useHealth()
  return (
    <Card title="Health" sample={sample && !loading} aside={<span className="muted">Compared with your 14-day average</span>}>
      {sync === 'setup' && <p className="muted">Garmin still has to be switched on. <Link to="/settings" viewTransition>Finish in Settings</Link></p>}
      {sync === 'failed' && error && <p className="error-text" role="alert">{error}</p>}
      {loading ? <p className="muted">Loading health data…</p> : (
        <div className="stats">
          {METRICS.map((m) => {
            // Steps and stress are only complete once the day is over.
            const end = m.label.endsWith('yesterday') ? addDays(today, -1) : today
            const values = range(addDays(end, -14), 15).map((d) => on(d)[m.key])
            const value = values.at(-1)!
            const usual = average(values.slice(0, -1))
            const change = value === null || usual === null ? null : Math.round(value - usual)
            const format = m.format ?? ((v: number) => v.toLocaleString())
            const known = values.filter((v) => v !== null)
            return (
              <div key={m.key} className="stat">
                <h3>{m.label}</h3>
                {value === null
                  ? <p className="stat-value muted">–</p>
                  : <p className="stat-value">{format(value)}{m.unit && <small> {m.unit}</small>}</p>}
                <p className="stat-delta" data-good={change ? (change < 0) === Boolean(m.betterDown) : undefined}>
                  {value === null ? 'Not synced yet' : change === null ? 'No average yet' : change === 0 ? 'Average' : `${format(Math.abs(change))} ${change > 0 ? 'above' : 'below'}`}
                </p>
                {known.length > 1 && <Sparkline values={known} />}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
