import type { DateKey } from '@/core/dates'
import { hostApp, type HostedApp } from '@/core/hosted'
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
}

/** A meal belongs to a day but has no time or slot. */
export interface PlannedMeal {
  id: string
  name: string
  minutes: number | null
  servings: number | null
}

export interface Plateful { app: HostedApp; api: PlatefulApi }

let plateful: Promise<Plateful> | undefined

async function load(): Promise<Plateful> {
  const [page, client] = await Promise.all([import('virtual:hosted/plateful/app'), isSupabaseConfigured ? getSupabase() : null])
  const app = hostApp(page, { PLATEFUL_HOST: { client } }, { ownHash: true })
  await app.start()
  return { app, api: app.exports.PlatefulApp as PlatefulApi }
}

/** One Plateful serves the page and every widget, so they always agree. */
export const startPlateful = () => (plateful ??= load().catch((e: unknown) => { plateful = undefined; throw e }))
