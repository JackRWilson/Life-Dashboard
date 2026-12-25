import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { holidayOn } from '@/core/holidays'
import { useStore } from '@/core/store'
import { extrasStore, onThemeChange, resolvedBase, setPhase, type Phase } from '@/core/theme'
import { useToday } from '@/core/dates'
import { useForecast, type Forecast } from '@/modules/weather/weather'
import { createScene, moonPhase, type Sky } from './sky/scene'
import { setCardLook } from './sky/cards'
import './weather-fx.css'

/**
 * The live weather and holiday layers of the theme. The sky behind everything follows your city's weather and
 * the sun (drawn on a canvas, see sky/scene.ts); every card, in Orbit and in the apps it hosts, gets its own
 * dusting of snow, rain beads or fog, and on holidays its own decoration (sky/cards.ts).
 */
export type { Sky }

export function conditionOf(code: number): { sky: Sky; heavy: boolean } {
  if (code <= 1) return { sky: 'clear', heavy: false }
  if (code === 2) return { sky: 'partly', heavy: false }
  if (code === 3) return { sky: 'cloudy', heavy: false }
  if (code === 45 || code === 48) return { sky: 'fog', heavy: false }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { sky: 'snow', heavy: code === 75 || code === 86 }
  if (code >= 95) return { sky: 'storm', heavy: true }
  if (code >= 51) return { sky: 'rain', heavy: [63, 65, 67, 81, 82].includes(code) }
  return { sky: 'cloudy', heavy: false }
}

const clock = (iso: string | null) => (iso ? Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) : null)
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes()

/** Dawn and dusk are the 40 minutes either side of sunrise and sunset. */
export function phaseOf(f: Forecast, now = new Date()): Phase {
  const rise = clock(f.days[0]?.sunrise ?? null), set = clock(f.days[0]?.sunset ?? null)
  if (rise === null || set === null) return f.now.day ? 'day' : 'night'
  const t = minutes(now)
  if (Math.abs(t - rise) <= 40) return 'dawn'
  if (Math.abs(t - set) <= 40) return 'dusk'
  return t > rise && t < set ? 'day' : 'night'
}

/** How far the sun (by day) or the moon (by night) has come across the sky, 0 → 1. */
export function arcOf(f: Forecast, now = new Date()): number | null {
  const rise = clock(f.days[0]?.sunrise ?? null), set = clock(f.days[0]?.sunset ?? null)
  if (rise === null || set === null || set <= rise) return null
  const t = minutes(now), night = 1440 - set + rise
  if (t >= rise && t <= set) return (t - rise) / (set - rise)
  return (t > set ? t - set : t + 1440 - set) / night
}

function useDark() {
  const read = () => (resolvedBase() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'
  const [dark, setDark] = useState(read)
  useEffect(() => {
    const q = matchMedia('(prefers-color-scheme: dark)'), change = () => setDark(read())
    q.addEventListener('change', change)
    const off = onThemeChange(change)
    return () => { q.removeEventListener('change', change); off() }
  }, [])
  return dark
}

function useReducedMotion() {
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)'), change = () => setStill(q.matches)
    q.addEventListener('change', change)
    return () => q.removeEventListener('change', change)
  }, [])
  return still
}

export function WeatherFx() {
  const { weather, holidays, dates } = useStore(extrasStore)
  const { forecast, place, units } = useForecast()
  const today = useToday()
  const [minute, setMinute] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setMinute(Date.now()), 60_000); return () => clearInterval(t) }, [])
  const still = useReducedMotion()
  const dark = useDark()

  const now = new Date(minute)
  const live = weather && forecast ? forecast : null
  const phase = live ? phaseOf(live, now) : null
  const arc = live ? arcOf(live, now) : null
  const { sky, heavy } = live ? conditionOf(live.now.code) : { sky: null, heavy: false }
  const month = now.getMonth()
  const winter = place && place.lat < 0 ? [5, 6, 7].includes(month) : [11, 0, 1].includes(month)
  const snowy = Boolean(live && (sky === 'snow' || (winter && live.now.temp <= (units === 'f' ? 32 : 0))))
  const wind = live?.now.wind != null ? Math.min(1, live.now.wind / (units === 'f' ? 40 : 64)) : 0.15
  const holiday = holidays ? holidayOn(new Date(`${today}T12:00`), dates)?.id ?? null : null

  useEffect(() => {
    const { dataset } = document.documentElement
    const set = (k: string, v: string | null) => { if (v === null) delete dataset[k]; else dataset[k] = v }
    set('sky', phase); set('weather', sky); set('snow', snowy ? '' : null); set('heavy', heavy ? '' : null); set('holiday', holiday)
    setPhase(phase)
    // The sky's colours blend from one weather or time of day to the next, but start as they are: not from blank.
    const blend = phase ? requestAnimationFrame(() => requestAnimationFrame(() => set('skyBlend', ''))) : 0
    if (!phase) set('skyBlend', null)
    return () => {
      cancelAnimationFrame(blend)
      for (const k of ['sky', 'weather', 'snow', 'heavy', 'holiday']) delete dataset[k]
      setPhase(null)
    }
  }, [phase, sky, snowy, heavy, holiday, still])

  const onCards = snowy ? 'snow' : sky === 'rain' || sky === 'storm' ? 'rain' : sky === 'fog' ? 'fog' : null
  // The cards keep what they have: only a layer that changes fades out and back in (sky/cards.ts).
  useEffect(() => setCardLook({ weather: onCards, heavy: Boolean(onCards && heavy), holiday, still }), [onCards, heavy, holiday, still])
  useEffect(() => () => setCardLook(null), [])

  const show = Boolean(live || holiday)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ReturnType<typeof createScene> | null>(null)
  useEffect(() => {
    if (!show || !canvas.current) return
    scene.current = createScene(canvas.current)
    return () => { scene.current?.destroy(); scene.current = null }
  }, [show])
  const moon = moonPhase(now)
  useEffect(() => {
    scene.current?.set({ sky, phase, heavy, arc, moon, wind, ground: snowy, holiday, dark, still })
  }, [show, sky, phase, heavy, arc, moon, wind, snowy, holiday, dark, still])

  if (!show) return null
  return createPortal(<canvas ref={canvas} className="weather-fx" aria-hidden />, document.body)
}
