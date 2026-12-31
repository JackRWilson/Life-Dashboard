import type { ModuleId } from './modules'
import { syncSetting } from './settingsSync'
import { arrayOf, createStore, isString, useStore } from './store'

/** Everything that can be turned off in Settings. Home and Settings always stay. */
export type AppId = Exclude<ModuleId, 'home' | 'settings'>
export const APPS: { id: AppId; about: string }[] = [
  { id: 'tally', about: 'Tasks, notes and the little buddy on the bottom bar.' },
  { id: 'tempo', about: 'Training plans and workouts.' },
  { id: 'plateful', about: 'Meal plans, recipes and shopping lists.' },
  { id: 'habits', about: 'Habits and their streaks.' },
  { id: 'mood', about: 'Mood check-ins.' },
  { id: 'insights', about: 'Charts and highlights from the apps you use, and from Garmin.' },
]

/** The apps turned off: kept rather than the ones that are on, so an app added later starts out on. */
export const appsOffStore = syncSetting('appsOff', createStore<string[]>('appsOff', () => [], arrayOf(isString)))
export const setApp = (id: AppId, on: boolean) => appsOffStore.set((off) => (on ? off.filter((x) => x !== id) : [...new Set([...off, id])]))

/** Whether an app is on, which Home, the navigation, Insights and Settings go by. Its data is kept either way. */
export function useApps() {
  const off = useStore(appsOffStore)
  return (id: ModuleId) => !off.includes(id)
}
