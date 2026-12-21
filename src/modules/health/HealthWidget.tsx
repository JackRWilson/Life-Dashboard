import { addDays, formatMinutes, range, useToday } from '@/core/dates'
import { Sparkline } from '@/ui/charts'
import { Card } from '@/ui/ui'
import { healthOn, type HealthDay } from './health'

const METRICS: { key: keyof HealthDay; label: string; unit?: string; format?(v: number): string; betterDown?: boolean; precision?: number }[] = [
  { key: 'sleepMinutes', label: 'Sleep', format: formatMinutes },
  { key: 'hrv', label: 'HRV', unit: 'ms' },
  { key: 'restingHr', label: 'Resting heart rate', unit: 'bpm', betterDown: true },
  { key: 'bodyBattery', label: 'Body Battery' },
  { key: 'steps', label: 'Steps yesterday' },
  { key: 'stress', label: 'Stress yesterday', betterDown: true },
]

export function HealthWidget() {
  const today = useToday()
  return (
    <Card title="Health" sample aside={<span className="muted">Compared with your 14-day average</span>}>
      <div className="stats">
        {METRICS.map((m) => {
          // Steps and stress are only complete once the day is over.
          const end = m.label.endsWith('yesterday') ? addDays(today, -1) : today
          const values = range(addDays(end, -14), 15).map((d) => healthOn(d)[m.key])
          const value = values.at(-1)!
          const average = values.slice(0, -1).reduce((a, b) => a + b, 0) / 14
          const change = Math.round(value - average)
          const format = m.format ?? ((v: number) => v.toLocaleString())
          const good = change === 0 ? undefined : (change < 0) === Boolean(m.betterDown)
          return (
            <div key={m.key} className="stat">
              <h3>{m.label}</h3>
              <p className="stat-value">{format(value)}{m.unit && <small> {m.unit}</small>}</p>
              <p className="stat-delta" data-good={good}>
                {change === 0 ? 'Average' : `${format(Math.abs(change))} ${change > 0 ? 'above' : 'below'}`}
              </p>
              <Sparkline values={values} />
            </div>
          )
        })}
      </div>
    </Card>
  )
}
