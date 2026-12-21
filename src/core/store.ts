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

/** A value kept in localStorage and synced between open tabs. */
export function createStore<T>(name: string, initial: () => T): Store<T> {
  const key = PREFIX + name
  const listeners = new Set<() => void>()
  let value: T | undefined

  const read = (): T => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) return JSON.parse(raw) as T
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
      value = typeof next === 'function' ? (next as (prev: T) => T)(this.get()) : next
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
