import { createStore, oneOf } from './store'

/** Tally's themes. The seasonal ones tint everything with the month's color. */
export type Theme = 'system' | 'light' | 'dark' | 'seasonal' | 'seasonal-dark'
export const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
  { value: 'seasonal', label: 'Seasonal' }, { value: 'seasonal-dark', label: 'Seasonal dark' },
]
export const themeStore = createStore<Theme>('theme', () => 'system', oneOf(...THEMES.map((t) => t.value)))

/** Null while the device decides. */
const base = (theme: Theme) => (theme === 'system' ? null : theme.endsWith('dark') ? 'dark' : 'light')

function apply() {
  const theme = themeStore.get()
  const { dataset } = document.documentElement
  if (theme === 'system') delete dataset.theme
  else dataset.theme = base(theme)!
  if (theme.startsWith('seasonal')) dataset.seasonal = ''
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
      const chosen = base(themeStore.get())
      if (key === 'matches') return chosen === null ? target.matches : chosen === wanted
      if (key === 'addEventListener') {
        return (type: 'change', fn: () => void) => {
          target.addEventListener(type, fn)
          themeStore.subscribe(fn)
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
apply()
