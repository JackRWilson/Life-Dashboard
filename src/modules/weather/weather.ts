import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { syncSetting } from '@/core/settingsSync'
import { createStore, isNumber, isRecord, isString, useStore } from '@/core/store'

/**
 * Forecasts from Open-Meteo: free, no key, no account. It only learns the chosen city's position,
 * rounded to about a kilometer.
 */
export interface Place { name: string; region: string; lat: number; lon: number }
export interface WeatherSettings { place: Place | null; units: 'f' | 'c' }
export const weatherStore = syncSetting('weather', createStore<WeatherSettings>('weather', () => ({ place: null, units: 'f' }),
  (v) => isRecord(v) && (v.units === 'f' || v.units === 'c')
    && (v.place === null || (isRecord(v.place) && isString(v.place.name) && isNumber(v.place.lat) && isNumber(v.place.lon)))))
export const useWeatherSettings = () => useStore(weatherStore)

export interface Day { date: string; code: number; high: number; low: number; rain: number; sunrise: string | null; sunset: string | null }
export interface Hour { time: string; temp: number; rain: number; code: number }
export interface Forecast {
  now: { temp: number; feels: number; code: number; day: boolean; humidity: number | null; wind: number | null }
  /** The next 24 hours, from this one. */
  hours: Hour[]
  days: Day[]
}

/** WMO weather codes, as Open-Meteo reports them. */
export function describe(code: number, day = true): { label: string; icon: LucideIcon } {
  if (code === 0) return { label: 'Clear', icon: day ? Sun : Moon }
  if (code <= 2) return { label: code === 1 ? 'Mostly clear' : 'Partly cloudy', icon: day ? CloudSun : CloudMoon }
  if (code === 3) return { label: 'Cloudy', icon: Cloud }
  if (code === 45 || code === 48) return { label: 'Fog', icon: CloudFog }
  if (code >= 51 && code <= 57) return { label: code >= 56 ? 'Freezing drizzle' : 'Drizzle', icon: CloudDrizzle }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: code === 66 || code === 67 ? 'Freezing rain' : code >= 80 ? 'Showers' : 'Rain', icon: CloudRain }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', icon: CloudSnow }
  if (code >= 95) return { label: 'Thunderstorms', icon: CloudLightning }
  return { label: 'Cloudy', icon: Cloud }
}

const round = (n: number) => Math.round(n * 100) / 100

export function forecastUrl(place: Place, units: 'f' | 'c'): string {
  const q = new URLSearchParams({
    latitude: String(round(place.lat)), longitude: String(round(place.lon)),
    current: 'temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
    temperature_unit: units === 'f' ? 'fahrenheit' : 'celsius', wind_speed_unit: units === 'f' ? 'mph' : 'kmh',
    timezone: 'auto', forecast_days: '7',
  })
  return `https://api.open-meteo.com/v1/forecast?${q}`
}

/** Open-Meteo's answer in the widget's shape. */
export function toForecast(data: any): Forecast {
  const c = data.current, d = data.daily, h = data.hourly
  const num = (v: unknown) => (typeof v === 'number' ? Math.round(v) : null)
  // Hourly times are local to the place, like the current time Open-Meteo reports.
  const nowHour = typeof c.time === 'string' ? c.time.slice(0, 13) : ''
  const times: string[] = h?.time ?? []
  const from = Math.max(0, times.findIndex((t) => t.slice(0, 13) === nowHour))
  return {
    now: { temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature), code: c.weather_code, day: c.is_day === 1, humidity: num(c.relative_humidity_2m), wind: num(c.wind_speed_10m) },
    hours: times.slice(from, from + 24).map((time, i) => ({ time, temp: Math.round(h.temperature_2m[from + i]), rain: h.precipitation_probability?.[from + i] ?? 0, code: h.weather_code?.[from + i] ?? 0 })),
    days: (d.time as string[]).map((date, i) => ({
      date, code: d.weather_code[i], high: Math.round(d.temperature_2m_max[i]), low: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i] ?? 0,
      sunrise: d.sunrise?.[i] ?? null, sunset: d.sunset?.[i] ?? null,
    })),
  }
}

export async function searchPlaces(name: string, signal?: AbortSignal): Promise<Place[]> {
  const q = new URLSearchParams({ name, count: '6', language: 'en', format: 'json' })
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`, { signal })
  if (!response.ok) throw new Error(`Search failed (${response.status})`)
  const data = (await response.json()) as { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] }
  return (data.results ?? []).map((r) => ({ name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }))
}

const REFRESH_MS = 30 * 60_000
const cache = new Map<string, { at: number; forecast: Forecast }>()

export function useForecast(): { forecast: Forecast | null; error: string | null; place: Place | null; units: 'f' | 'c' } {
  const { place, units } = useWeatherSettings()
  const url = place && forecastUrl(place, units)
  const [state, setState] = useState<{ url: string | null; forecast: Forecast | null; error: string | null }>({ url: null, forecast: null, error: null })
  useEffect(() => {
    if (!url) return
    let stopped = false
    const load = async () => {
      const hit = cache.get(url)
      if (hit && Date.now() - hit.at < REFRESH_MS) return setState({ url, forecast: hit.forecast, error: null })
      try {
        const response = await fetch(url)
        if (!response.ok) throw new Error(`The forecast service answered ${response.status}.`)
        const forecast = toForecast(await response.json())
        cache.set(url, { at: Date.now(), forecast })
        if (!stopped) setState({ url, forecast, error: null })
      } catch (e) {
        if (!stopped) setState((s) => ({ url, forecast: s.url === url ? s.forecast : null, error: e instanceof Error ? e.message : 'The forecast could not be loaded.' }))
      }
    }
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    const onShow = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onShow)
    return () => { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [url])
  const current = state.url === url
  return { forecast: current ? state.forecast : null, error: current ? state.error : null, place, units }
}
