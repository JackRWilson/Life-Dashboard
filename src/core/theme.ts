import { createStore } from './store'

export type Theme = 'system' | 'light' | 'dark'
export const themeStore = createStore<Theme>('theme', () => 'system')

function apply() {
  const theme = themeStore.get()
  if (theme === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
}

/** matchMedia for hosted apps: their "match system" theme follows the dashboard's choice. */
export function matchMediaWithTheme(query: string): MediaQueryList {
  const real = window.matchMedia(query)
  const wanted = /^\(prefers-color-scheme: (dark|light)\)$/.exec(query)?.[1]
  if (!wanted) return real
  return new Proxy(real, {
    get(target, key) {
      const theme = themeStore.get()
      if (key === 'matches') return theme === 'system' ? target.matches : theme === wanted
      if (key === 'addEventListener') {
        return (type: 'change', fn: () => void) => {
          target.addEventListener(type, fn)
          themeStore.subscribe(fn)
        }
      }
      const value: unknown = Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

themeStore.subscribe(apply)
apply()
