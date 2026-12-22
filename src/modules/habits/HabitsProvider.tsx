import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '@/core/auth'
import type { DateKey } from '@/core/dates'
import { arrayOf, createStore, isNumber, isRecord, isString, recordOf, useStore } from '@/core/store'
import { getSupabase } from '@/core/supabase'
import { withHabit, withoutHabit, withValue, type Habit, type HabitsData } from './model'
import * as repo from './repo'
import { sampleHabits } from './sample'

type LocalHabits = HabitsData & { sample: boolean }
const isHabit = (h: unknown) => isRecord(h) && isString(h.id) && isString(h.name) && (h.kind === 'build' || h.kind === 'break') && arrayOf(isNumber)(h.days)
const localStore = createStore<LocalHabits>('habits', () => ({ ...sampleHabits(), sample: true }),
  (v) => isRecord(v) && arrayOf(isHabit)(v.habits) && recordOf(recordOf(isNumber))(v.logs))
const EMPTY: HabitsData = { habits: [], logs: {} }

interface HabitsApi extends HabitsData {
  loading: boolean
  /** Still showing the built-in sample habits. */
  sample: boolean
  /** Where changes are saved. */
  source: 'device' | 'cloud'
  error: string | null
  /** Habits made on this device that could be copied into the account. */
  importable: number
  setValue(id: string, date: DateKey, value: number): void
  save(habit: Habit): void
  remove(id: string): void
  clearSample(): void
  importLocal(): void
  retry(): void
}

const HabitsContext = createContext<HabitsApi | null>(null)

/** One source of habit data for the dashboard, the Habits app and Insights. */
export function HabitsProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const local = useStore(localStore)
  const userId = user?.id
  const [cloud, setCloud] = useState<{ userId: string; data: HabitsData } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const queue = useRef(Promise.resolve())

  const retry = useCallback(() => {
    setError(null)
    setReload((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!userId) return setCloud(null)
    let cancelled = false
    // Wait for pending writes, so a reload can't bring back older values.
    queue.current
      .then(getSupabase)
      .then(repo.loadHabits)
      .then((data) => { if (!cancelled) setCloud({ userId, data }) })
      .catch(() => { if (!cancelled) setError('Your habits could not be loaded.') })
    return () => { cancelled = true }
  }, [userId, reload])

  const api = useMemo<HabitsApi>(() => {
    const signedIn = status === 'signed-in'
    const ready = cloud !== null && cloud.userId === userId
    const data = signedIn ? (ready ? cloud.data : EMPTY) : local

    /** Shows the change at once, then saves it. Writes run in order, so fast taps can't race. */
    const change = (
      apply: (d: HabitsData) => HabitsData,
      write: (sb: Awaited<ReturnType<typeof getSupabase>>) => Promise<void>,
    ) => {
      if (!signedIn) return localStore.set((prev) => ({ ...prev, ...apply(prev) }))
      if (!ready) return
      setCloud((prev) => prev && { ...prev, data: apply(prev.data) })
      queue.current = queue.current
        .then(getSupabase)
        .then(write)
        .catch(() => {
          setError('Your last change was not saved. Showing the saved version.')
          setReload((n) => n + 1)
        })
    }

    return {
      habits: data.habits,
      logs: data.logs,
      loading: status === 'loading' || (signedIn && !ready && !error),
      sample: !signedIn && local.sample,
      source: signedIn ? 'cloud' : 'device',
      error,
      importable: ready && !cloud.data.habits.length && !local.sample ? local.habits.length : 0,
      setValue: (id, date, value) =>
        change((d) => withValue(d, id, date, value), (sb) => repo.saveValue(sb, id, date, value)),
      save: (habit) => change((d) => withHabit(d, habit), (sb) => repo.saveHabit(sb, habit)),
      remove: (id) => change((d) => withoutHabit(d, id), (sb) => repo.deleteHabit(sb, id)),
      clearSample: () => localStore.set((prev) => (prev.sample ? { ...EMPTY, sample: false } : prev)),
      importLocal: () => change(() => ({ habits: local.habits, logs: local.logs }), (sb) => repo.importHabits(sb, local)),
      retry,
    }
  }, [status, userId, cloud, local, error, retry])

  return <HabitsContext value={api}>{children}</HabitsContext>
}

export function useHabits() {
  const api = use(HabitsContext)
  if (!api) throw new Error('useHabits needs HabitsProvider')
  return api
}
