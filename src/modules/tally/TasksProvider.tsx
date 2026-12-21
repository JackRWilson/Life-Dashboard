import { createContext, use, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { useAuth } from '@/core/auth'
import { toKey, useToday, weekStart, type DateKey } from '@/core/dates'
import { useStore } from '@/core/store'
import { TALLY_SAVED } from '@/core/supabase'
import { cloudTransport } from './cloud'
import { newId, occursOn, tidy, type TallyState } from './core'
import { applyMonthColor } from '@/core/season'
import { THEMES, themeStore, type Theme } from '@/core/theme'
import { addTask, removeTask, renameTask, restoreTask, setDone, type Op, type TaskRef } from './ops'
import { sampleCounts, sampleStore } from './sample'
import { createSync, type Snapshot } from './sync'

const CHECK_EVERY = 30_000

export interface Task extends TaskRef {
  title: string
  /** HH:MM, or null for any time. */
  time: string | null
  tag: { name: string; color: string } | null
  done: boolean
}

export interface TasksApi {
  /** Placeholder tasks, shown while signed out. */
  sample: boolean
  /** "missing" means this account has never used Tally. */
  status: Snapshot['status']
  readOnly: boolean
  error: string | null
  on(date: DateKey): Task[]
  counts(date: DateKey): { done: number; total: number }
  add(date: DateKey, title: string): void
  setDone(task: Task, done: boolean): void
  rename(task: Task, title: string): void
  /** Returns a function that puts the task back. */
  remove(task: Task): () => void
  /** Tally's settings, when signed in. */
  settings: TallyState['settings'] | null
  /** Any change to the shared document, e.g. from Settings. */
  change(op: Op): void
  retry(): void
}

const TasksContext = createContext<TasksApi | null>(null)
const LOADING: Snapshot = { status: 'loading', state: null, readOnly: false, error: null }

/** Tally's order: repeating tasks first, then the day's own tasks as arranged there. */
export function tasksOn(state: TallyState, date: DateKey): Task[] {
  const tag = (id?: string | null) => state.settings.tags?.find((t) => t.id === id) ?? null
  return [
    ...state.recurring.filter((r) => occursOn(r, date)).map((r): Task => ({
      kind: 'rec', id: r.id, date, title: r.text, time: r.time || null, tag: tag(r.tag), done: Boolean(r.done?.[date]),
    })),
    ...(state.tasks[date] ?? []).map((t): Task => ({
      kind: 'task', id: t.id, date, title: t.text, time: t.time || null, tag: tag(t.tag), done: Boolean(t.done),
    })),
  ]
}

const count = (tasks: { done: boolean }[]) => ({ done: tasks.filter((t) => t.done).length, total: tasks.length })

/** Tasks for the dashboard, the Tally page and Insights: yours when signed in, samples otherwise. */
export function TasksProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const userId = user?.id
  const sync = useMemo(() => (userId ? createSync(cloudTransport(userId)) : null), [userId])

  useEffect(() => {
    if (!sync) return
    // Pick up changes made in Tally: now, on coming back to this tab, and every so often.
    const check = () => { if (document.visibilityState === 'visible') void sync.refresh() }
    const warn = (e: BeforeUnloadEvent) => { if (sync.hasUnsaved()) e.preventDefault() }
    check()
    const timer = setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    window.addEventListener(TALLY_SAVED, check)
    window.addEventListener('beforeunload', warn)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      window.removeEventListener(TALLY_SAVED, check)
      window.removeEventListener('beforeunload', warn)
    }
  }, [sync])

  const snapshot = useSyncExternalStore(sync?.subscribe ?? (() => () => {}), sync?.get ?? (() => LOADING))
  const sample = useStore(sampleStore)

  const api = useMemo<TasksApi>(() => {
    if (sync || status === 'loading') {
      const { state } = snapshot
      const on = (date: DateKey) => (state ? tasksOn(state, date) : [])
      return {
        sample: false,
        status: snapshot.status,
        readOnly: snapshot.readOnly,
        error: snapshot.error,
        on,
        counts: (date) => count(on(date)),
        add: (date, title) => sync?.apply(addTask(date, title)),
        setDone: (task, done) => sync?.apply(setDone(task, done)),
        rename: (task, title) => sync?.apply(renameTask(task, title)),
        remove(task) {
          if (!state) return () => {}
          const undo = restoreTask(task, state)
          sync?.apply(removeTask(task))
          return () => sync?.apply(undo)
        },
        settings: state?.settings ?? null,
        change: (op) => sync?.apply(op),
        retry: () => void sync?.refresh(),
      }
    }

    const { weeks, tasks } = sample
    const update = (fn: (all: typeof tasks) => typeof tasks) => sampleStore.set((s) => ({ ...s, tasks: fn(s.tasks) }))
    const on = (date: DateKey) => tasks
      .filter((t) => t.date === date)
      .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
      .map((t): Task => ({ ...t, kind: 'task', tag: null }))
    return {
      sample: true,
      status: 'ready',
      readOnly: false,
      error: null,
      on,
      counts: (date) => (weeks.includes(weekStart(date)) || date > toKey(new Date()) ? count(on(date)) : sampleCounts(date)),
      add: (date, title) => {
        const { text, time } = tidy({}, title)
        update((all) => [...all, { id: newId(), title: text, date, time, done: false }])
      },
      setDone: (task, done) => update((all) => all.map((t) => (t.id === task.id ? { ...t, done } : t))),
      rename: (task, title) => update((all) => all.map((t) => (t.id === task.id ? { ...t, title } : t))),
      remove(task) {
        const before = tasks.find((t) => t.id === task.id)
        update((all) => all.filter((t) => t.id !== task.id))
        return () => { if (before) update((all) => [...all, before]) }
      },
      settings: null,
      change: () => {},
      retry: () => {},
    }
  }, [sync, status, snapshot, sample])

  const { settings } = api
  const today = useToday()
  useEffect(() => applyMonthColor(settings?.monthColors, today), [settings?.monthColors, today])
  // Until a theme is chosen here, the one from Tally counts.
  const theme = settings?.theme
  useEffect(() => {
    if (theme && localStorage.getItem('life.theme') === null && THEMES.some((t) => t.value === theme)) themeStore.set(theme as Theme)
  }, [theme])

  return <TasksContext value={api}>{children}</TasksContext>
}

export function useTasks() {
  const api = use(TasksContext)
  if (!api) throw new Error('useTasks needs TasksProvider')
  return api
}
