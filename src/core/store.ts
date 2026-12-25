import { useSyncExternalStore } from 'react'

/**
 * Prefix for everything this app keeps in localStorage. It matters: Tally, Tempo and
 * Plateful are served from the same github.io origin, so they share this storage.
 */
export const PREFIX = 'life.'

export interface Store<T> {
  get(): T
  set(next: T | ((prev: T) => T)): void
  subscribe(fn: () => void): () => void
}

/** Checks for a stored value's shape, so a damaged or outdated one falls back to the default instead of breaking a page. */
export type Check = (value: unknown) => boolean
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export const arrayOf = (item: Check): Check => (v) => Array.isArray(v) && v.every(item)
export const recordOf = (item: Check): Check => (v) => isRecord(v) && Object.values(v).every(item)
export const isString: Check = (v) => typeof v === 'string'
export const isNumber: Check = (v) => typeof v === 'number' && Number.isFinite(v)
export const isBoolean: Check = (v) => typeof v === 'boolean'
export const oneOf = (...values: unknown[]): Check => (v) => values.includes(v)

/**
 * A value kept in localStorage and synced between open tabs. With `valid`, a stored or synced value of the
 * wrong shape is ignored: storage can be edited, damaged or left by an older version.
 */
export function createStore<T>(name: string, initial: () => T, valid?: Check): Store<T> {
  const key = PREFIX + name
  const listeners = new Set<() => void>()
  let value: T | undefined

  const read = (): T => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw)
        if (!valid || valid(parsed)) return parsed as T
      }
    } catch {
      // Storage is blocked or the value is damaged: fall back to the default.
    }
    return initial()
  }
  const emit = () => listeners.forEach((fn) => fn())

  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) {
      value = undefined
      emit()
    }
  })

  return {
    get: () => (value ??= read()),
    set(next) {
      const result = typeof next === 'function' ? (next as (prev: T) => T)(this.get()) : next
      if (valid && !valid(result)) return
      value = result
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // Full or blocked. The app keeps working from memory for this visit.
      }
      emit()
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

export const useStore = <T,>(store: Store<T>): T => useSyncExternalStore(store.subscribe, store.get)

/** Everything this app has stored in the browser, except the sign-in session. */
export function localKeys(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX) && k !== `${PREFIX}auth`)
}
