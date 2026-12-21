import { Cloud, CloudRain, CloudSun, Sun, type LucideIcon } from 'lucide-react'
import { addDays, formatDate, useToday } from '@/core/dates'
import { Card } from '@/ui/ui'

/** Placeholder forecast. A free, key-free API such as Open-Meteo can fill the same shape. */
interface Day { icon: LucideIcon; label: string; high: number; low: number; rain: number }
const FORECAST: Day[] = [
  { icon: CloudSun, label: 'Partly cloudy', high: 46, low: 33, rain: 10 },
  { icon: Sun, label: 'Sunny', high: 49, low: 31, rain: 0 },
  { icon: Cloud, label: 'Cloudy', high: 44, low: 35, rain: 20 },
  { icon: CloudRain, label: 'Rain', high: 41, low: 36, rain: 80 },
  { icon: CloudSun, label: 'Partly cloudy', high: 43, low: 30, rain: 15 },
]
const NOW = 42

export function WeatherWidget() {
  const today = useToday()
  const now = FORECAST[0]!
  return (
    <Card title="Weather" sample>
      <div className="weather-now">
        <now.icon size={40} strokeWidth={1.6} aria-hidden />
        <p className="stat-value">{NOW}°</p>
        <p>{now.label}<br /><span className="muted">High {now.high}°, low {now.low}°</span></p>
      </div>
      <ul className="rows forecast">
        {FORECAST.slice(1).map((d, i) => (
          <li key={i}>
            <span className="day">{formatDate(addDays(today, i + 1), { weekday: 'short' })}</span>
            <d.icon size={20} strokeWidth={1.8} role="img" aria-label={d.label} />
            <span className="grow muted">{d.rain > 0 && `${d.rain}% rain`}</span>
            <span>{d.high}° <span className="muted">{d.low}°</span></span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
