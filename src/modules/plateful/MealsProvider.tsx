import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '@/core/auth'
import type { DateKey } from '@/core/dates'
import type { PlannedMeal, PlatefulApi } from './app'
import { sampleOn } from './sample'

const CHECK_EVERY = 60_000

export interface MealsApi {
  /** Placeholder meals, shown while signed out and without meals in this browser. */
  sample: boolean
  /** "empty" means this account has no meals yet. */
  status: 'loading' | 'ready' | 'empty' | 'failed'
  /** Why the plan may be out of date. */
  error: string | null
  on(date: DateKey): PlannedMeal[]
  /** Whether days are split into breakfast, lunch, dinner and snack. */
  split: boolean
  photo: PlatefulApi['photo']
  toBuy: PlatefulApi['toBuy']
}

const noPhoto = () => Promise.resolve(null)

const MealsContext = createContext<MealsApi | null>(null)

/** Meal plans for the dashboard, the week view and Insights, straight from the Plateful app running in this page. */
export function MealsProvider({ children }: { children: ReactNode }) {
  const { status: auth } = useAuth()
  const [api, setApi] = useState<PlatefulApi | null>(null)
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const [here, setHere] = useState<boolean | null>(null)

  // Signed out, Plateful is only worth starting if this browser has its data.
  useEffect(() => {
    indexedDB.databases().then((all) => setHere(all.some((d) => d.name === 'plateful')), () => setHere(false))
  }, [])
  const wanted = auth === 'signed-in' || (auth === 'signed-out' && here === true)

  useEffect(() => {
    if (!wanted) return
    let left = false
    import('./app').then(({ startPlateful }) => startPlateful()).then((plateful) => {
      if (left) return
      plateful.api.onChange(() => { if (!left) setVersion((v) => v + 1) })
      setApi(plateful.api)
    }).catch((e: unknown) => {
      console.error(e)
      setFailed(true)
    })
    return () => { left = true }
  }, [wanted])

  useEffect(() => {
    if (!api) return
    const check = () => { if (document.visibilityState === 'visible') api.check() }
    const timer = setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
    }
  }, [api])

  const value = useMemo<MealsApi>(() => {
    const none = { sample: false, error: null, on: () => [], split: false, photo: noPhoto, toBuy: () => 0 }
    if (failed) return { ...none, status: 'failed' }
    if (auth === 'loading' || here === null || (wanted && !api?.isLoaded())) return { ...none, status: 'loading' }
    const sync = api?.sync()
    const error = sync?.status === 'error' ? `Plateful could not sync. Changes are safe in this browser. ${sync.error}` : null
    // A new function each time something changes, so photos that arrive after their meals are looked for again.
    if (api?.hasMeals()) return { sample: false, status: 'ready', error, on: api.on, split: api.mealSlots(), photo: (id) => api.photo(id), toBuy: api.toBuy }
    if (auth !== 'signed-in') return { ...none, sample: true, status: 'ready', error: null, on: sampleOn }
    if (error) return { ...none, status: 'failed', error: sync!.error }
    if (sync?.status === 'offline') return { ...none, status: 'failed', error: 'You are offline.' }
    return { ...none, status: sync?.status === 'ok' ? 'empty' : 'loading' }
    // version stands for the data read through api.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, here, wanted, api, failed, version])

  return <MealsContext value={value}>{children}</MealsContext>
}

export function useMeals(): MealsApi {
  const api = use(MealsContext)
  if (!api) throw new Error('useMeals must be used inside MealsProvider')
  return api
}
