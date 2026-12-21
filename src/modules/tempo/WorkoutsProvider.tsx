import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '@/core/auth'
import { useToday, type DateKey } from '@/core/dates'
import { useStore } from '@/core/store'
import type { TempoApi, TempoSession } from './app'
import { sampleOn, sampleStore } from './sample'

const CHECK_EVERY = 60_000

/** A session from Tempo. Miles are only known for samples: Tempo plans runs and rides by time. */
export type Workout = TempoSession & { miles?: number }

export interface WorkoutsApi {
  /** Placeholder workouts, shown while signed out and without a plan in this browser. */
  sample: boolean
  /** "setup" means Tempo has no plan yet. */
  status: 'loading' | 'ready' | 'setup' | 'failed'
  /** Why the plan may be out of date. */
  error: string | null
  /** The day's workouts in order, without skipped ones. */
  on(date: DateKey): Workout[]
  setDone(id: string, done: boolean): void
  /** Tempo itself, once it runs and has a plan. */
  app: TempoApi | null
}

const WorkoutsContext = createContext<WorkoutsApi | null>(null)

/** Workouts for the dashboard, the week view and Insights, straight from the Tempo app running in this page. */
export function WorkoutsProvider({ children }: { children: ReactNode }) {
  const { status: auth } = useAuth()
  const today = useToday()
  const [api, setApi] = useState<TempoApi | null>(null)
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const samples = useStore(sampleStore)
  // Signed out, Tempo is only worth starting if this browser has a plan.
  const wanted = auth === 'signed-in' || (auth === 'signed-out' && localStorage.getItem('tempo.v1') !== null)

  useEffect(() => {
    if (!wanted) return
    let left = false
    import('./app').then(({ startTempo }) => startTempo()).then((tempo) => {
      if (left) return
      let queued = false
      tempo.api.onChange(() => {
        // Several saves in a row are one change here.
        if (queued || left) return
        queued = true
        queueMicrotask(() => { queued = false; setVersion((v) => v + 1) })
      })
      setApi(tempo.api)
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

  const value = useMemo<WorkoutsApi>(() => {
    const none = { sample: false, error: null, on: () => [], setDone: () => {}, app: null }
    if (auth === 'loading' || (wanted && !api && !failed)) return { ...none, status: 'loading' }
    if (failed) return { ...none, status: 'failed' }
    if (api?.isSetUp()) {
      const days = new Map<DateKey, Workout[]>()
      const { status, error } = api.sync
      return {
        sample: false,
        status: 'ready',
        error: status === 'error' ? `Tempo could not sync. Changes are safe in this browser. ${error}` : null,
        on: (date) => days.get(date) ?? days.set(date, api.on(date)).get(date)!,
        setDone: api.setDone,
        app: api,
      }
    }
    if (auth === 'signed-in') {
      const sync = api?.sync
      if (sync?.status === 'error') return { ...none, status: 'failed', error: sync.error }
      if (sync?.status === 'offline') return { ...none, status: 'failed', error: 'You are offline.' }
      return { ...none, status: sync?.status === 'ok' ? 'setup' : 'loading' }
    }
    return { sample: true, status: 'ready', error: null, app: null, on: sampleOn, setDone: (id, done) => sampleStore.set((s) => ({ ...s, [id]: done })) }
    // version and samples stand for the data read through api.on and sampleOn; today for "past" and "upcoming".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, wanted, api, failed, version, samples, today])

  return <WorkoutsContext value={value}>{children}</WorkoutsContext>
}

export function useWorkouts(): WorkoutsApi {
  const api = use(WorkoutsContext)
  if (!api) throw new Error('useWorkouts must be used inside WorkoutsProvider')
  return api
}
