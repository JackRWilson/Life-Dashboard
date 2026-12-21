import { createStore } from './store'

export type Theme = 'system' | 'light' | 'dark'
export const themeStore = createStore<Theme>('theme', () => 'system')

function apply() {
  const theme = themeStore.get()
  if (theme === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
}
themeStore.subscribe(apply)
apply()
