import { useEffect } from 'react'
import { useAuth } from './auth'
import { weekStartStore } from './dates'
import { createStore, isNumber, PREFIX, recordOf, type Store } from './store'
import { getSupabase } from './supabase'
import { extrasStore, themeStore } from './theme'

/**
 * Orbit's own settings follow you to every device: they are kept in your account as well as in this
 * browser, in app_data's "orbit" row (migration 0006). Each setting keeps the time it last changed,
 * and the newer copy wins, setting by setting.
 */
export interface Synced { values: Record<string, unknown>; at: Record<string, number> }

/** Stored when changed here, so an older copy in the account never undoes it. */
const changedAt = createStore<Record<string, number>>('settings.changedAt', () => ({}), recordOf(isNumber))
const stores = new Map<string, Store<unknown>>()

/** Registers a store whose value should follow the account. Modules call this when they create one. */
export function syncSetting<T>(name: string, store: Store<T>): Store<T> {
  stores.set(name, store as Store<unknown>)
  return store
}
syncSetting('theme', themeStore)
syncSetting('weekStart', weekStartStore)
syncSetting('themeExtras', extrasStore)

/** Merges two copies: for each setting, the one changed last. */
export function merge(a: Synced, b: Synced): Synced {
  const out: Synced = { values: { ...a.values }, at: { ...a.at } }
  for (const [k, t] of Object.entries(b.at)) {
    if (t > (out.at[k] ?? 0)) { out.values[k] = b.values[k]; out.at[k] = t }
  }
  return out
}

function local(): Synced {
  const at = changedAt.get()
  const out: Synced = { values: {}, at: {} }
  for (const [k, store] of stores) if (at[k]) { out.values[k] = store.get(); out.at[k] = at[k] }
  return out
}

let applying = false
function apply(copy: Synced) {
  const at = { ...changedAt.get() }
  applying = true
  try {
    for (const [k, store] of stores) {
      const t = copy.at[k]
      if (t !== undefined && t > (at[k] ?? 0)) { store.set(copy.values[k]); at[k] = t }
    }
  } finally { applying = false }
  changedAt.set(at)
}

/** Keeps the account's copy and this browser's in step while signed in. Mounted once, in the shell. */
export function useSettingsSync() {
  const { status } = useAuth()
  useEffect(() => {
    // Settings chosen before syncing existed go to the account, but lose to any copy changed since.
    const at = changedAt.get()
    const missing = [...stores.keys()].filter((k) => !at[k] && localStorage.getItem(PREFIX + k) !== null)
    if (missing.length) changedAt.set({ ...at, ...Object.fromEntries(missing.map((k) => [k, 1])) })
    // Changes made here, signed in or not, are stamped so they win over older copies.
    const offs = [...stores].map(([k, store]) => store.subscribe(() => {
      if (!applying) changedAt.set((at) => ({ ...at, [k]: Date.now() }))
    }))
    return () => offs.forEach((off) => off())
  }, [])

  useEffect(() => {
    if (status !== 'signed-in') return
    let left = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let warned = false
    const table = async () => (await getSupabase()).from('app_data')

    const fetchRow = async () => {
      const { data, error } = await (await table()).select('data,version').eq('app', 'orbit').maybeSingle()
      if (error) throw error
      return data as { data: Synced; version: number } | null
    }
    const sync = async () => {
      try {
        const row = await fetchRow()
        if (left) return
        const remote = row?.data ?? { values: {}, at: {} }
        apply(remote)
        const merged = merge(remote, local())
        if (JSON.stringify(merged) === JSON.stringify(remote)) return
        const t = await table()
        const { error } = row
          ? await t.update({ data: merged, version: row.version + 1, updated_at: new Date().toISOString() }).eq('app', 'orbit')
          : await t.insert({ app: 'orbit', data: merged, version: 1 })
        if (error) throw error
      } catch (e) {
        // Most likely migration 0006 hasn't been run yet. Settings still work in this browser.
        if (!warned) console.warn('Orbit settings were not saved to your account.', e)
        warned = true
      }
    }
    void sync()
    const later = () => { clearTimeout(timer); timer = setTimeout(() => void sync(), 1500) }
    const offs = [...stores.values()].map((store) => store.subscribe(() => { if (!applying) later() }))
    const back = () => { if (document.visibilityState === 'visible') void sync() }
    document.addEventListener('visibilitychange', back)
    return () => {
      left = true
      clearTimeout(timer)
      offs.forEach((off) => off())
      document.removeEventListener('visibilitychange', back)
    }
  }, [status])
}
