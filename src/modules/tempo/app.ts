import { weekStartStore, type DateKey } from '@/core/dates'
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
  /** Ticks off a workout a watch recorded and fills in what its log is missing, or corrects it (replace). The recording's id is kept with it. */
  logDone(id: string, record: { id?: string; min?: number | null; hr?: number | null; meters?: number | null }, replace?: boolean): boolean
  /** Swaps a session for Tempo's easier version, as its "Make easier" button does. */
  ease(id: string): void
  settings(): TempoSettings
  /** The training plans to choose from (setSetting 'plan'), and the one in use. */
  plans(): { id: string; name: string }[]
  plan(): string
  setSetting(name: keyof TempoSettings, value: string): void
  /** This week's "How recovered do you feel?" (1 Fresh to 5 Drained, null until answered); null before the plan starts. */
  recovery(): { week: DateKey; answer: number | null } | null
  setRecovery(answer: number): void
  /** The day weeks start on, 0 Sunday or 1 Monday. Tempo regroups its weeks when it changes. */
  setWeekStart(day: 0 | 1): void
  /** Draws the app again unless the user is typing in it. */
  redraw(): void
}

export interface TempoSettings {
  /** The day the plan starts: nothing is planned before it. */
  start: DateKey
  /** Follows Orbit's week start (setWeekStart). */
  weekStart?: 0 | 1
  wunit: 'lb' | 'kg'
  punit: 'm' | 'yd'
  maxHR: string
  restHR: string
  /** What the plan trains for: one of plans(). */
  plan?: string
  /** Only the triathlon plan asks. */
  runsPerWeek: number
  deloadEvery: number
}

export interface TempoSession {
  id: string
  kind: 'swim' | 'bike' | 'run' | 'strength' | 'mobility'
  title: string
  done: boolean
  optional: boolean
  /** How long it took once it's done and logged; until then, what's planned. */
  minutes: number
  /** How long the plan gives it, done or not. */
  planned: number
  /** The watch's recording this was logged from, and the time and heart rate in its log. */
  recorded?: string | null
  loggedMin?: number | null
  loggedHr?: number | null
  /** Distance and time as Tempo shows them. */
  amount: string
  steps: { name: string; detail: string }[]
  intensity: 'easy' | 'moderate' | 'hard'
  /** Swapped for Tempo's easier version ("Make easier"). */
  eased: boolean
}

export interface Tempo { app: HostedApp; api: TempoApi }

/** Told each time Tempo draws a page, so Orbit can put its own parts in (TempoPage.tsx). */
export const tempoRendered = new Set<() => void>()

let tempo: Promise<Tempo> | undefined

async function load(): Promise<Tempo> {
  const [page, client] = await Promise.all([import('virtual:hosted/tempo/index'), isSupabaseConfigured ? getSupabase() : null])
  const app = hostApp(page, {
    TEMPO_HOSTED: { openSettings: () => settingsLink.open('tempo'), rendered: () => tempoRendered.forEach((fn) => fn()) },
    supabase: client && { createClient: () => client },
  }, { ownHash: true })
  let following = false
  return {
    app,
    get api() {
      app.start()
      const api = app.exports.TempoApp as TempoApi
      // Tempo's weeks start on the day Orbit's do.
      if (!following) {
        following = true
        const follow = () => api.setWeekStart(weekStartStore.get())
        follow()
        weekStartStore.subscribe(follow)
      }
      return api
    },
  }
}

/** One Tempo serves the page and every widget, so they always agree. */
export const startTempo = () => (tempo ??= load().catch((e: unknown) => { tempo = undefined; throw e }))
