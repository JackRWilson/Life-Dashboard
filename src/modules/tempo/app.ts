import type { DateKey } from '@/core/dates'
import { hostApp, type HostedApp } from '@/core/hosted'
import { getSupabase, isSupabaseConfigured } from '@/core/supabase'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import '@fontsource/jetbrains-mono/latin-600.css'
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
  /** Draws the app again unless the user is typing in it. */
  redraw(): void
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
}

export interface Tempo { app: HostedApp; api: TempoApi }

let tempo: Promise<Tempo> | undefined

async function load(): Promise<Tempo> {
  const [page, client] = await Promise.all([import('virtual:hosted/tempo/index'), isSupabaseConfigured ? getSupabase() : null])
  const app = hostApp(page, { TEMPO_HOSTED: true, supabase: client && { createClient: () => client } }, { ownHash: true })
  return { app, get api() { app.start(); return app.exports.TempoApp as TempoApi } }
}

/** One Tempo serves the page and every widget, so they always agree. */
export const startTempo = () => (tempo ??= load().catch((e: unknown) => { tempo = undefined; throw e }))
