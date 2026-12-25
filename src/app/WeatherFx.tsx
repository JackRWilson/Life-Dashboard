import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { holidayOn, type HolidayId } from '@/core/holidays'
import { useStore } from '@/core/store'
import { extrasStore, setPhase, type Phase } from '@/core/theme'
import { useToday } from '@/core/dates'
import { useForecast, type Forecast } from '@/modules/weather/weather'
import './weather-fx.css'

/**
 * The live weather and holiday layers of the theme: the sky behind everything follows your city's weather and
 * the sun, rain or snow falls behind the cards, snow settles on them in the cold, and holidays bring a few
 * decorations. All of it sits behind the page (or on the cards' corners), so text stays easy to read.
 */
export type Sky = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'storm' | 'snow'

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

/** Dawn and dusk are the 40 minutes either side of sunrise and sunset. */
export function phaseOf(f: Forecast, now = new Date()): Phase {
  const rise = clock(f.days[0]?.sunrise ?? null), set = clock(f.days[0]?.sunset ?? null)
  if (rise === null || set === null) return f.now.day ? 'day' : 'night'
  const t = now.getHours() * 60 + now.getMinutes()
  if (Math.abs(t - rise) <= 40) return 'dawn'
  if (Math.abs(t - set) <= 40) return 'dusk'
  return t > rise && t < set ? 'day' : 'night'
}

const rand = (seed: number) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x) }
const many = <T,>(n: number, make: (i: number, r: (k: number) => number) => T) => Array.from({ length: n }, (_, i) => make(i, (k) => rand(i * 17 + k)))
const css = (o: Record<string, string | number>) => o as React.CSSProperties

export function WeatherFx() {
  const { weather, holidays, dates } = useStore(extrasStore)
  const { forecast, place, units } = useForecast()
  const today = useToday()
  const [minute, setMinute] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setMinute(Date.now()), 60_000); return () => clearInterval(t) }, [])
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setStill(q.matches)
    q.addEventListener('change', change)
    return () => q.removeEventListener('change', change)
  }, [])

  const live = weather && forecast ? forecast : null
  const phase = live ? phaseOf(live, new Date(minute)) : null
  const { sky, heavy } = live ? conditionOf(live.now.code) : { sky: null, heavy: false }
  const month = new Date(minute).getMonth()
  const winter = place && place.lat < 0 ? [5, 6, 7].includes(month) : [11, 0, 1].includes(month)
  const snowy = Boolean(live && (sky === 'snow' || (winter && live.now.temp <= (units === 'f' ? 32 : 0))))
  const holiday = holidays ? holidayOn(new Date(`${today}T12:00`), dates)?.id ?? null : null

  useEffect(() => {
    const { dataset } = document.documentElement
    const set = (k: string, v: string | null) => { if (v === null) delete dataset[k]; else dataset[k] = v }
    set('sky', phase); set('weather', sky); set('snow', snowy ? '' : null); set('heavy', heavy ? '' : null); set('holiday', holiday)
    setPhase(phase)
    return () => { for (const k of ['sky', 'weather', 'snow', 'heavy', 'holiday']) delete dataset[k]; setPhase(null) }
  }, [phase, sky, snowy, heavy, holiday])

  const parts = useMemo(() => ({
    rain: many(heavy ? 90 : 45, (_, r) => css({ left: `${r(1) * 104 - 2}%`, height: `${50 + r(2) * 50}px`, animationDuration: `${(heavy ? 0.55 : 0.8) + r(3) * 0.4}s`, animationDelay: `${-r(4) * 2}s`, opacity: 0.25 + r(5) * 0.45 })),
    snow: many(heavy ? 70 : 40, (_, r) => css({ left: `${r(1) * 100}%`, width: `${3 + r(2) * 4}px`, height: `${3 + r(2) * 4}px`, animationDuration: `${9 + r(3) * 9}s`, animationDelay: `${-r(4) * 18}s`, '--sway': `${(r(5) - 0.5) * 80}px`, opacity: 0.55 + r(6) * 0.4 })),
    stars: many(46, (_, r) => css({ left: `${r(1) * 100}%`, top: `${r(2) * 70}%`, width: `${1 + r(3) * 1.6}px`, height: `${1 + r(3) * 1.6}px`, animationDelay: `${-r(4) * 5}s`, animationDuration: `${3 + r(5) * 4}s` })),
    clouds: many(5, (_, r) => css({ top: `${2 + r(1) * 34}%`, width: `${30 + r(2) * 30}vw`, height: `${9 + r(3) * 8}vw`, animationDuration: `${140 + r(4) * 120}s`, animationDelay: `${-r(5) * 260}s` })),
  }), [heavy])

  const showClouds = sky === 'partly' ? 2 : sky && sky !== 'clear' ? 5 : 0
  const fx = live && (
    <>
      {(phase === 'day' || phase === 'dawn' || phase === 'dusk') && (sky === 'clear' || sky === 'partly') && <div className="wx-sun" />}
      {phase === 'night' && (sky === 'clear' || sky === 'partly') && <><div className="wx-moon" />{parts.stars.map((s, i) => <i key={i} className="wx-star" style={s} />)}</>}
      {parts.clouds.slice(0, showClouds).map((s, i) => <i key={i} className="wx-cloud" style={s} />)}
      {sky === 'fog' && <><i className="wx-fog" /><i className="wx-fog two" /></>}
      {!still && (sky === 'rain' || sky === 'storm') && parts.rain.map((s, i) => <i key={i} className="wx-drop" style={s} />)}
      {!still && sky === 'snow' && parts.snow.map((s, i) => <i key={i} className="wx-flake" style={s} />)}
      {!still && sky === 'storm' && <i className="wx-flash" />}
      {snowy && <i className="wx-ground" />}
    </>
  )
  if (!fx && !holiday) return null
  return createPortal(
    <div className="weather-fx" aria-hidden>
      {fx}
      {holiday && !still && <HolidayFx id={holiday} night={phase === 'night'} />}
    </div>,
    document.body,
  )
}

const FALLING: Partial<Record<HolidayId, string[]>> = { stpatrick: ['🍀', '☘'], thanksgiving: ['🍂', '🍁'], christmas: ['✨'] }
const CONFETTI = ['#ff5d73', '#ffc145', '#5ce1e6', '#8c7bff', '#7bd88f']

/** A few holiday things drifting behind the page: confetti, hearts, leaves, bats, fireworks, balloons. */
function HolidayFx({ id, night }: { id: HolidayId; night: boolean }) {
  const confetti = useMemo(() => many(26, (i, r) => css({ left: `${r(1) * 100}%`, background: CONFETTI[i % CONFETTI.length]!, animationDuration: `${10 + r(2) * 8}s`, animationDelay: `${-r(3) * 18}s`, '--sway': `${(r(4) - 0.5) * 120}px`, '--spin': `${360 + r(5) * 720}deg` })), [])
  const drift = useMemo(() => many(9, (_, r) => css({ left: `${4 + r(1) * 92}%`, fontSize: `${14 + r(2) * 10}px`, animationDuration: `${16 + r(3) * 12}s`, animationDelay: `${-r(4) * 28}s`, '--sway': `${(r(5) - 0.5) * 100}px` })), [])
  const spots = useMemo(() => many(4, (i, r) => css({ left: `${12 + r(1) * 76}%`, top: `${8 + r(2) * 40}%`, animationDelay: `${i * 1.6 + r(3)}s`, '--c': CONFETTI[i % CONFETTI.length]! })), [])
  if (id === 'newyear' || id === 'own') return (
    <>
      {confetti.map((s, i) => <i key={i} className="hx-confetti" style={s} />)}
      {id === 'own' && drift.slice(0, 6).map((s, i) => <span key={i} className="hx-rise" style={s}>🎈</span>)}
    </>
  )
  if (id === 'valentine') return <>{drift.map((s, i) => <span key={i} className="hx-rise" style={s}>{i % 3 ? '♥' : '💗'}</span>)}</>
  if (id === 'halloween') return <>{drift.slice(0, 3).map((s, i) => <span key={i} className="hx-bat" style={{ ...s, top: `${10 + i * 14}%`, animationDelay: `${-i * 9}s` }}>🦇</span>)}</>
  if (id === 'july4') return <>{spots.map((s, i) => <i key={i} className="hx-firework" style={s} data-night={night || undefined} />)}</>
  if (id === 'christmas') return <>{drift.map((s, i) => <span key={i} className="hx-twinkle" style={{ ...s, top: `${6 + (i * 37) % 80}%` }}>✨</span>)}</>
  const list = FALLING[id]
  return list ? <>{drift.map((s, i) => <span key={i} className="hx-fall" style={s}>{list[i % list.length]}</span>)}</> : null
}
