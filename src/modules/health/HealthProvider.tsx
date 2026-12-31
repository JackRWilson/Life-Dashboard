import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '@/core/auth'
import { addDays, toKey, type DateKey } from '@/core/dates'
import { getSupabase } from '@/core/supabase'
import { activityFromRow, healthFromRow, NO_HEALTH, sampleHealthOn, type Activity, type ActivityRow, type HealthDay, type HealthRow } from './health'

/** While Orbit is open. Supabase's schedule also syncs every 30 minutes while it's closed. */
const SYNC_AFTER_MINUTES = 30
/** Insights looks back 26 weeks at most. */
const DAYS_KEPT = 200

interface HealthData { days: Map<DateKey, HealthDay>; activities: Map<DateKey, Activity[]>; lastSync: string | null }

export interface HealthApi {
  /** Placeholder data: signed out, or nothing has been imported yet. */
  sample: boolean
  loading: boolean
  on(date: DateKey): HealthDay
  activitiesOn(date: DateKey): Activity[]
  /** "setup" means the Garmin function or its secrets are missing. */
  sync: 'off' | 'idle' | 'busy' | 'setup' | 'failed'
  lastSync: string | null
  error: string | null
  /** Asks Garmin for new data, or for this many days back. */
  syncNow(days?: number): void
}

const HealthContext = createContext<HealthApi | null>(null)
const NO_ACTIVITIES: Activity[] = []

async function load(): Promise<HealthData> {
  const sb = await getSupabase()
  const from = addDays(toKey(new Date()), -DAYS_KEPT)
  const [health, activities, runs] = await Promise.all([
    sb.from('health_daily').select('date,sleep_minutes,sleep_score,resting_hr,hrv_ms,steps,stress_avg,body_battery_high,weight_kg').gte('date', from),
    sb.from('activities').select('external_id,sport,name,local_date,duration_s,distance_m,avg_hr,calories,started_at,max_hr,metrics').gte('local_date', from).order('started_at', { ascending: false }).limit(1000),
    sb.from('sync_runs').select('started_at').eq('provider', 'garmin').eq('status', 'succeeded').order('started_at', { ascending: false }).limit(1),
  ])
  const error = health.error ?? activities.error ?? runs.error
  if (error) throw new Error(error.message)
  const byDate = new Map<DateKey, Activity[]>()
  for (const row of (activities.data as ActivityRow[]).reverse()) {
    byDate.set(row.local_date, [...(byDate.get(row.local_date) ?? []), activityFromRow(row)])
  }
  return {
    days: new Map((health.data as HealthRow[]).map((r) => [r.date, healthFromRow(r)])),
    activities: byDate,
    lastSync: (runs.data as { started_at: string }[])[0]?.started_at ?? null,
  }
}

/** Runs the import on the server; the Garmin key never comes here. */
async function requestSync(days?: number): Promise<{ status?: string; code?: string; error?: string }> {
  const sb = await getSupabase()
  const { data, error } = await sb.functions.invoke('garmin-sync', { body: { today: toKey(new Date()), days } })
  if (!error) return data as { status: string }
  const response = (error as { context?: unknown }).context
  if (response instanceof Response) {
    if (response.status === 404) return { code: 'setup' }
    const body = (await response.json().catch(() => null)) as { code?: string; error?: string } | null
    if (body?.error) return body
  }
  // A function that was never deployed looks like a network failure to the browser.
  return { code: 'unreachable', error: 'The Garmin import could not be reached.' }
}

/** Health data and recorded activities, imported from Garmin by a Supabase function. */
export function HealthProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const userId = user?.id
  const [cloud, setCloud] = useState<{ userId: string; data: HealthData } | null>(null)
  const [sync, setSync] = useState<HealthApi['sync']>('idle')
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)

  const syncNow = useCallback(async (days?: number) => {
    if (!userId || busy.current) return
    busy.current = true
    setSync('busy')
    setError(null)
    try {
      const result = await requestSync(days)
      if (result.error || result.code) {
        const setup = result.code === 'setup' || result.code === 'unreachable'
        setSync(setup ? 'setup' : 'failed')
        setError(result.code === 'setup' ? null : result.error ?? null)
        // Weeks that arrived before a failure still count.
        if (setup) return
      } else setSync('idle')
      setCloud({ userId, data: await load() })
    } catch {
      setSync('failed')
      setError('Your health data could not be loaded.')
    } finally {
      busy.current = false
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return setCloud(null)
    let left = false
    const stale = (last: string | null) => !last || Date.now() - Date.parse(last) > SYNC_AFTER_MINUTES * 60_000
    let last: string | null = null
    load().then((data) => {
      if (left) return
      last = data.lastSync
      setCloud({ userId, data })
      if (stale(last)) void syncNow()
    }).catch(() => {
      if (left) return
      setSync('failed')
      setError('Your health data could not be loaded.')
    })
    // Coming back to a tab that has been open for a while.
    let tried = Date.now()
    const back = () => {
      if (document.visibilityState !== 'visible' || Date.now() - tried < SYNC_AFTER_MINUTES * 60_000) return
      tried = Date.now()
      void syncNow()
    }
    document.addEventListener('visibilitychange', back)
    // And while it stays open in front of you.
    const timer = setInterval(back, 60_000)
    return () => { left = true; clearInterval(timer); document.removeEventListener('visibilitychange', back) }
  }, [userId, syncNow])

  const value = useMemo<HealthApi>(() => {
    const data = cloud && cloud.userId === userId ? cloud.data : null
    const signedIn = status === 'signed-in'
    // Signed in, made-up numbers only stand in once it's known there are none: not while loading or when that failed.
    const sample = (status === 'signed-out' || data !== null) && !data?.days.size && !data?.activities.size
    return {
      sample,
      loading: status === 'loading' || (signedIn && !data && sync !== 'failed'),
      on: sample ? sampleHealthOn : (d) => data?.days.get(d) ?? NO_HEALTH,
      activitiesOn: (d) => data?.activities.get(d) ?? NO_ACTIVITIES,
      sync: signedIn ? sync : 'off',
      lastSync: data?.lastSync ?? null,
      error,
      syncNow: (days) => void syncNow(days),
    }
  }, [cloud, userId, status, sync, error, syncNow])

  return <HealthContext value={value}>{children}</HealthContext>
}

export function useHealth(): HealthApi {
  const api = use(HealthContext)
  if (!api) throw new Error('useHealth must be used inside HealthProvider')
  return api
}
