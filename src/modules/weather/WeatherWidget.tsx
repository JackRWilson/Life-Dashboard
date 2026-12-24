import { Droplets, Sunrise, Sunset, Wind } from 'lucide-react'
import { formatDate, formatTime } from '@/core/dates'
import { MiniBars, MiniLine } from '@/ui/mini'
import { Card } from '@/ui/ui'
import { PlaceSearch } from './PlaceSearch'
import { describe, useForecast } from './weather'

/** "2026-12-21T16:40", local to the place, as a clock time. */
const clock = (t: string | null) => (t ? formatTime(t.slice(11, 16)) : '–')
const hourLabel = (t: string) => { const h = Number(t.slice(11, 13)); return `${h % 12 || 12}${h < 12 ? 'a' : 'p'}` }

export function WeatherWidget() {
  const { forecast, error, place, units } = useForecast()
  if (!place) {
    return (
      <Card title="Weather">
        <p className="muted">Choose your city to see its forecast. It’s saved to your account, and you can change it in Settings.</p>
        <PlaceSearch />
      </Card>
    )
  }
  if (!forecast) {
    return <Card title="Weather" aside={<span className="muted">{place.name}</span>}><p className="muted">{error ?? 'Loading the forecast…'}</p></Card>
  }
  const now = describe(forecast.now.code, forecast.now.day)
  const [today, ...later] = forecast.days
  const hours = forecast.hours
  const temps = hours.map((h) => h.temp)
  const lo = Math.min(...temps, ...forecast.days.map((d) => d.low)), hi = Math.max(...temps, ...forecast.days.map((d) => d.high))
  return (
    <Card title="Weather" aside={<span className="muted" title={place.region}>{place.name}</span>}>
      <div className="weather-now">
        <now.icon size={44} strokeWidth={1.6} aria-hidden />
        <p className="stat-value">{forecast.now.temp}°</p>
        <p>{now.label}{today && <><br /><span className="muted">High {today.high}°, low {today.low}°{forecast.now.feels !== forecast.now.temp && `, feels like ${forecast.now.feels}°`}</span></>}</p>
      </div>
      <ul className="weather-facts">
        {forecast.now.wind !== null && <li title="Wind"><Wind size={16} aria-hidden />{forecast.now.wind} {units === 'f' ? 'mph' : 'km/h'}</li>}
        {forecast.now.humidity !== null && <li title="Humidity"><Droplets size={16} aria-hidden />{forecast.now.humidity}%</li>}
        {today?.sunrise && <li title="Sunrise"><Sunrise size={16} aria-hidden />{clock(today.sunrise)}</li>}
        {today?.sunset && <li title="Sunset"><Sunset size={16} aria-hidden />{clock(today.sunset)}</li>}
      </ul>
      {hours.length > 1 && (
        <>
          <h3>Next 24 hours</h3>
          <MiniLine dots={hours.map((h, i) => ({ x: i, y: h.temp, above: i === 0 ? 'Now' : i % 3 === 0 ? hourLabel(h.time) : undefined, now: i === 0, tip: `${i ? hourLabel(h.time) : 'Now'}: ${h.temp}°, ${describe(h.code).label.toLowerCase()}` }))}
            xMin={0} xMax={hours.length - 1} yMin={Math.min(...temps) - 2} yMax={Math.max(...temps) + 2} label="Temperature over the next 24 hours"
            ticks={hours.map((h, i) => ({ x: i, label: hourLabel(h.time) })).filter((_, i) => i % 6 === 0)} height={56}
            dividers={hours.flatMap((h, i) => (i && h.time.slice(0, 10) !== hours[i - 1]!.time.slice(0, 10) ? [i] : []))} />
          {hours.some((h) => h.rain >= 10) && (
            <MiniBars height={26} max={100} label="Chance of rain each hour"
              bars={hours.map((h) => ({ label: '', value: h.rain, tip: `${hourLabel(h.time)}: ${h.rain}% chance of rain` }))} />
          )}
        </>
      )}
      <ul className="rows forecast">
        {later.map((d) => {
          const w = describe(d.code)
          return (
            <li key={d.date}>
              <span className="day">{formatDate(d.date, { weekday: 'short' })}</span>
              <w.icon size={20} strokeWidth={1.8} role="img" aria-label={w.label} />
              <span className="rain muted">{d.rain >= 10 ? `${d.rain}%` : ''}</span>
              <span className="muted temp">{d.low}°</span>
              {/* Where the day's range sits within the whole week's */}
              <span className="range" title={`${d.low}° to ${d.high}°`}><i style={{ left: `${((d.low - lo) / (hi - lo || 1)) * 100}%`, right: `${100 - ((d.high - lo) / (hi - lo || 1)) * 100}%` }} /></span>
              <span className="temp">{d.high}°</span>
            </li>
          )
        })}
      </ul>
      {error && <p className="muted">Showing the last forecast: {error}</p>}
    </Card>
  )
}
