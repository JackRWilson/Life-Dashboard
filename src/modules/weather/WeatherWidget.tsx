import { formatDate } from '@/core/dates'
import { Card } from '@/ui/ui'
import { PlaceSearch } from './PlaceSearch'
import { describe, useForecast } from './weather'

export function WeatherWidget() {
  const { forecast, error, place } = useForecast()
  if (!place) {
    return (
      <Card title="Weather">
        <p className="muted">Choose your city to see its forecast. You can change it in Settings.</p>
        <PlaceSearch />
      </Card>
    )
  }
  if (!forecast) {
    return <Card title="Weather" aside={<span className="muted">{place.name}</span>}><p className="muted">{error ?? 'Loading the forecast…'}</p></Card>
  }
  const now = describe(forecast.now.code, forecast.now.day)
  const [today, ...later] = forecast.days
  return (
    <Card title="Weather" aside={<span className="muted" title={place.region}>{place.name}</span>}>
      <div className="weather-now">
        <now.icon size={40} strokeWidth={1.6} aria-hidden />
        <p className="stat-value">{forecast.now.temp}°</p>
        <p>{now.label}{today && <><br /><span className="muted">High {today.high}°, low {today.low}°{forecast.now.feels !== forecast.now.temp && `, feels like ${forecast.now.feels}°`}</span></>}</p>
      </div>
      <ul className="rows forecast">
        {later.map((d) => {
          const w = describe(d.code)
          return (
            <li key={d.date}>
              <span className="day">{formatDate(d.date, { weekday: 'short' })}</span>
              <w.icon size={20} strokeWidth={1.8} role="img" aria-label={w.label} />
              <span className="grow muted">{d.rain >= 10 && `${d.rain}% rain`}</span>
              <span>{d.high}° <span className="muted">{d.low}°</span></span>
            </li>
          )
        })}
      </ul>
      {error && <p className="muted">Showing the last forecast: {error}</p>}
    </Card>
  )
}
