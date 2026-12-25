import { arrayOf, createStore, isBoolean, isRecord, isString, oneOf } from './store'

/**
 * The theme is layers: a base (system, light or dark), the season's colors on or off, and (themeExtras)
 * the live weather and holiday decorations. The base and the season share one value with Tally, whose
 * themes are light, dark, seasonal and seasonal-dark; "seasonal-system" is the season over the device's choice.
 */
export type Theme = 'system' | 'light' | 'dark' | 'seasonal' | 'seasonal-dark' | 'seasonal-system'
export type Base = 'system' | 'light' | 'dark'
export const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
  { value: 'seasonal', label: 'Seasonal' }, { value: 'seasonal-dark', label: 'Seasonal dark' }, { value: 'seasonal-system', label: 'Seasonal' },
]
export const BASES: { value: Base; label: string }[] = [{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]
export const themeStore = createStore<Theme>('theme', () => 'seasonal-system', oneOf(...THEMES.map((t) => t.value)))

export const baseOf = (t: Theme): Base => (t === 'system' || t === 'seasonal-system' ? 'system' : t.endsWith('dark') ? 'dark' : 'light')
export const isSeasonal = (t: Theme) => t.startsWith('seasonal')
export const themeFrom = (base: Base, seasonal: boolean): Theme =>
  !seasonal ? base : base === 'system' ? 'seasonal-system' : base === 'dark' ? 'seasonal-dark' : 'seasonal'

/** A day you added for the holiday layer: balloons and confetti on it, every year. */
export interface OwnDate { name: string; /** MM-DD */ day: string }
export interface ThemeExtras { weather: boolean; holidays: boolean; dates: OwnDate[] }
export const extrasStore = createStore<ThemeExtras>('themeExtras', () => ({ weather: true, holidays: false, dates: [] }),
  (v) => isRecord(v) && isBoolean(v.weather) && isBoolean(v.holidays) && arrayOf((d) => isRecord(d) && isString(d.name) && isString(d.day))(v.dates))

/** Where the sun is at your weather place, while the weather layer is on (WeatherFx sets it). */
export type Phase = 'dawn' | 'day' | 'dusk' | 'night'
let phase: Phase | null = null
const phaseListeners = new Set<() => void>()
export function setPhase(p: Phase | null) {
  if (p === phase) return
  phase = p
  phaseListeners.forEach((fn) => fn())
  apply()
}

/** Light or dark, or null while the device decides. With the weather on, "system" follows the sun. */
export function resolvedBase(): 'light' | 'dark' | null {
  const b = baseOf(themeStore.get())
  if (b !== 'system') return b
  if (extrasStore.get().weather && phase) return phase === 'night' ? 'dark' : 'light'
  return null
}

/** The theme as Tally knows it: with the season over "system", whichever the page shows now. */
export function tallyTheme(): Theme {
  const t = themeStore.get()
  if (t !== 'seasonal-system') return t
  const b = resolvedBase() ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  return b === 'dark' ? 'seasonal-dark' : 'seasonal'
}
/** For Tally and the other hosted apps: any change to the base, the season or the sun. */
export function onThemeChange(fn: () => void) {
  const a = themeStore.subscribe(fn), b = extrasStore.subscribe(fn)
  phaseListeners.add(fn)
  return () => { a(); b(); phaseListeners.delete(fn) }
}

function apply() {
  const theme = themeStore.get()
  const { dataset } = document.documentElement
  const b = resolvedBase()
  if (b === null) delete dataset.theme
  else dataset.theme = b
  if (isSeasonal(theme)) dataset.seasonal = ''
  else delete dataset.seasonal
}

/**
 * matchMedia for hosted apps: their "match system" theme follows the dashboard's choice. And they count as
 * installed, as Orbit is the app, so none asks to be added to the Home Screen itself.
 */
export function matchMediaWithTheme(query: string): MediaQueryList {
  const real = window.matchMedia(query)
  if (query.replace(/\s/g, '') === '(display-mode:standalone)') {
    return new Proxy(real, { get: (target, key) => key === 'matches' ? true : bound(target, key) })
  }
  const wanted = /^\(prefers-color-scheme: (dark|light)\)$/.exec(query)?.[1]
  if (!wanted) return real
  return new Proxy(real, {
    get(target, key) {
      const chosen = resolvedBase()
      if (key === 'matches') return chosen === null ? target.matches : chosen === wanted
      if (key === 'addEventListener') {
        return (type: 'change', fn: () => void) => {
          target.addEventListener(type, fn)
          onThemeChange(fn)
        }
      }
      return bound(target, key)
    },
  })
}

function bound(target: MediaQueryList, key: string | symbol): unknown {
  const value: unknown = Reflect.get(target, key, target)
  return typeof value === 'function' ? value.bind(target) : value
}

themeStore.subscribe(apply)
extrasStore.subscribe(apply)
apply()
