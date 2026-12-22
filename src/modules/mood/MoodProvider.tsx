import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/core/auth'
import { addDays, toKey, type DateKey } from '@/core/dates'
import { arrayOf, createStore, isNumber, isRecord, isString, useStore } from '@/core/store'
import { getSupabase } from '@/core/supabase'
import { sampleEntries, sorted, type MoodEntry } from './model'

const PAGE = 1000 // PostgREST returns at most this many rows per request
const DAYS_KEPT = 200

/** Null until something is logged in this browser: the samples are made fresh each day. */
const isEntry = (e: unknown) => isRecord(e) && isString(e.id) && isString(e.at) && isString(e.date) && isNumber(e.score)
const localStore = createStore<MoodEntry[] | null>('mood', () => null, (v) => v === null || arrayOf(isEntry)(v))

export interface MoodApi {
  sample: boolean
  loading: boolean
  error: string | null
  /** Newest first. */
  entries: MoodEntry[]
  on(date: DateKey): MoodEntry[]
  add(entry: MoodEntry): void
  remove(id: string): void
  /** Check-ins made here before signing in, that the account does not have yet. */
  importable: number
  importLocal(): void
}

interface Row { id: string; at: string; local_date: DateKey; score: number; note: string }
const toRow = (e: MoodEntry): Row => ({ id: e.id, at: e.at, local_date: e.date, score: e.score, note: e.note })

async function load(): Promise<MoodEntry[]> {
  const sb = await getSupabase()
  const since = addDays(toKey(new Date()), -DAYS_KEPT)
  const out: MoodEntry[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from('mood_entries').select('id,at,local_date,score,note')
      .gte('local_date', since).order('at', { ascending: false }).order('id').range(from, from + PAGE - 1)
    if (error) throw error
    out.push(...(data as Row[]).map((r) => ({ id: r.id, at: new Date(r.at).toISOString(), date: r.local_date, score: r.score, note: r.note })))
    if (data.length < PAGE) return sorted(out)
  }
}

const missingTable = (e: unknown) => ['PGRST205', '42P01'].includes((e as { code?: string }).code ?? '')

const MoodContext = createContext<MoodApi | null>(null)

export function MoodProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const userId = user?.id
  const local = useStore(localStore)
  const [cloud, setCloud] = useState<{ userId: string; entries: MoodEntry[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const queue = useRef(Promise.resolve())

  const reload = useCallback((id: string) => queue.current.then(load).then((entries) => setCloud({ userId: id, entries })), [])

  useEffect(() => {
    if (!userId) return setCloud(null)
    let left = false
    let read = 0
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - read < 60_000) return
      read = Date.now()
      // Waits for pending writes, so older values can't come back.
      queue.current.then(load)
        .then((entries) => { if (!left) { setCloud({ userId, entries }); setError(null) } })
        .catch((e: unknown) => {
          if (!left) setError(missingTable(e) ? 'Mood needs its database table. Run the newest file in supabase/migrations.' : 'Your moods could not be loaded.')
        })
    }
    refresh()
    // Moods logged on another device show up when you come back.
    document.addEventListener('visibilitychange', refresh)
    // And every hour while Orbit stays open: just after the watch asks (at :59), so its answer shows up.
    let timer: ReturnType<typeof setTimeout>
    const hourly = () => {
      const next = new Date()
      next.setMinutes(1, 30, 0)
      if (next.getTime() <= Date.now()) next.setHours(next.getHours() + 1)
      timer = setTimeout(() => { refresh(); hourly() }, next.getTime() - Date.now())
    }
    hourly()
    // In between, every few minutes, so a late answer from the watch (sent once the phone is back) shows up too.
    const often = setInterval(refresh, 5 * 60_000)
    return () => { left = true; clearTimeout(timer); clearInterval(often); document.removeEventListener('visibilitychange', refresh) }
  }, [userId])

  const value = useMemo<MoodApi>(() => {
    const signedIn = status === 'signed-in'
    const ready = cloud !== null && cloud.userId === userId
    const sample = !signedIn && local === null
    const entries = signedIn ? (ready ? cloud.entries : []) : local ?? sampleEntries()
    const days = new Map<DateKey, MoodEntry[]>()
    for (const e of entries) days.set(e.date, [...(days.get(e.date) ?? []), e])

    const change = (apply: (list: MoodEntry[]) => MoodEntry[], write: (sb: SupabaseClient) => PromiseLike<{ error: unknown }>) => {
      if (!signedIn) return localStore.set((prev) => apply(prev ?? []))
      if (!ready) return
      setError(null)
      setCloud((prev) => prev && { ...prev, entries: apply(prev.entries) })
      queue.current = queue.current.then(getSupabase).then(write).then(({ error }) => { if (error) throw error as Error }).catch(() => {
        setError('Your last change was not saved. Showing the saved version.')
        void reload(userId!).catch(() => {})
      })
    }
    const missing = ready ? (local ?? []).filter((e) => !cloud.entries.some((c) => c.id === e.id)) : []
    return {
      sample,
      loading: status === 'loading' || (signedIn && !ready && !error),
      error,
      entries,
      on: (date) => days.get(date) ?? [],
      add: (entry) => change((list) => sorted([...list, entry]), (sb) => sb.from('mood_entries').insert(toRow(entry))),
      remove: (id) => {
        change((list) => list.filter((e) => e.id !== id), (sb) => sb.from('mood_entries').delete().eq('id', id))
        // Otherwise a deleted check-in would be offered for import again.
        if (signedIn && local) localStore.set(local.filter((e) => e.id !== id))
      },
      importable: missing.length,
      importLocal: () => change((list) => sorted([...list, ...missing]), (sb) => sb.from('mood_entries').upsert(missing.map(toRow))),
    }
  }, [status, userId, cloud, local, error, reload])

  return <MoodContext value={value}>{children}</MoodContext>
}

export function useMood(): MoodApi {
  const api = use(MoodContext)
  if (!api) throw new Error('useMood must be used inside MoodProvider')
  return api
}
