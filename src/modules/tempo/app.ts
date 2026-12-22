import type { DateKey } from '@/core/dates'
import { hostApp, type HostedApp } from '@/core/hosted'
import { settingsLink } from '@/core/settingsLink'
import { getSupabase, isSupabaseConfigured } from '@/core/supabase'
import './tempo-host.css'

/** What Tempo offers the dashboard: `window.TempoApp` at the end of Tempo's js/ui.js. */
export interface TempoApi {
  sync: { status: 'off' | 'busy' | 'ok' | 'offline' | 'error'; error: string }
  /** Looks for changes made on other devices. */
  check(): void
  isSetUp(): boolean
  onChange(fn: () => void): void
  on(date: DateKey): TempoSession[]
  setDone(id: string, done: boolean): void
  /** Ticks off a workout a watch recorded and fills in what its log is missing. False if it was already done. */
  logDone(id: string, record: { min?: number | null; hr?: number | null; meters?: number | null }): boolean
  /** Swaps a session for Tempo's easier version, as its "Make easier" button does. */
  ease(id: string): void
  settings(): TempoSettings
  setSetting(name: keyof TempoSettings, value: string): void
  /** Draws the app again unless the user is typing in it. */
  redraw(): void
}

export interface TempoSettings {
  /** The Monday the plan starts. */
  start: DateKey
  wunit: 'lb' | 'kg'
  punit: 'm' | 'yd'
  maxHR: string
  restHR: string
  runsPerWeek: number
  deloadEvery: number
}

export interface TempoSession {
  id: string
  kind: 'swim' | 'bike' | 'run' | 'strength' | 'mobility'
  title: string
  done: boolean
  optional: boolean
  minutes: number
  /** Distance and time as Tempo shows them. */
  amount: string
  steps: { name: string; detail: string }[]
  intensity: 'easy' | 'moderate' | 'hard'
  /** Swapped for Tempo's easier version ("Make easier"). */
  eased: boolean
}

export interface Tempo { app: HostedApp; api: TempoApi }

let tempo: Promise<Tempo> | undefined

async function load(): Promise<Tempo> {
  const [page, client] = await Promise.all([import('virtual:hosted/tempo/index'), isSupabaseConfigured ? getSupabase() : null])
  const app = hostApp(page, { TEMPO_HOSTED: { openSettings: () => settingsLink.open('tempo') }, supabase: client && { createClient: () => client } }, { ownHash: true })
  return { app, get api() { app.start(); return app.exports.TempoApp as TempoApi } }
}

/** One Tempo serves the page and every widget, so they always agree. */
export const startTempo = () => (tempo ??= load().catch((e: unknown) => { tempo = undefined; throw e }))
