import { weekStartStore, type DateKey } from '@/core/dates'
import { hostApp, type HostedApp } from '@/core/hosted'
import { settingsLink } from '@/core/settingsLink'
import { getSupabase, isSupabaseConfigured } from '@/core/supabase'
import './plateful-host.css'

/** What Plateful offers the dashboard: src/dashboard.ts in Plateful. */
export interface PlatefulApi {
  sync(): { status: 'off' | 'busy' | 'ok' | 'offline' | 'error'; error: string }
  /** Looks for changes made on other devices. */
  check(): void
  isLoaded(): boolean
  hasMeals(): boolean
  onChange(fn: () => void): void
  on(date: DateKey): PlannedMeal[]
  weekStart(): 0 | 1
  setWeekStart(day: 0 | 1): Promise<void>
  /** Whether days are split into breakfast, lunch, dinner and snack. Saved in the account. */
  mealSlots(): boolean
  setMealSlots(on: boolean): void
  /** A photo's address, or null while it hasn't reached this device. */
  photo(id: string): Promise<string | null>
  /** How many things are left on the shopping list of the week starting on this day. */
  toBuy(weekStart: DateKey): number
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

/** A meal belongs to a day but has no time. */
export interface PlannedMeal {
  id: string
  name: string
  minutes: number | null
  servings: number | null
  /** Null while days aren't split, or when the meal isn't sorted yet. */
  slot?: MealSlot | null
  photoId?: string | null
}

export interface Plateful { app: HostedApp; api: PlatefulApi }

let plateful: Promise<Plateful> | undefined

async function load(): Promise<Plateful> {
  const [page, client] = await Promise.all([import('virtual:hosted/plateful/app'), isSupabaseConfigured ? getSupabase() : null])
  const app = hostApp(page, { PLATEFUL_HOST: { client, openSettings: () => settingsLink.open('plateful') } }, { ownHash: true })
  await app.start()
  const api = app.exports.PlatefulApp as PlatefulApi
  // One setting for both. The first time, Plateful's choice counts.
  if (localStorage.getItem('life.weekStart') === null) weekStartStore.set(api.weekStart())
  const follow = () => void api.setWeekStart(weekStartStore.get())
  follow()
  weekStartStore.subscribe(follow)
  return { app, api }
}

/** One Plateful serves the page and every widget, so they always agree. */
export const startPlateful = () => (plateful ??= load().catch((e: unknown) => { plateful = undefined; throw e }))
