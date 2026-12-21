import type { DateKey } from '@/core/dates'
import { newId, splitRule, tidy, type TallyRule, type TallySettings, type TallyState, type TallyTask } from './core'

/**
 * One change to a Tally document. It must not modify its input, must give the same result
 * when repeated on a newer copy, and returns the same object if there is nothing to do
 * (for example because the task was deleted in Tally meanwhile).
 */
export type Op = (state: TallyState) => TallyState

/** Points at a one-off task, or at one day of a repeating one. */
export interface TaskRef {
  kind: 'task' | 'rec'
  id: string
  date: DateKey
}

function withDay(state: TallyState, date: DateKey, list: TallyTask[]): TallyState {
  const tasks = { ...state.tasks }
  // Tally leaves out empty days.
  if (list.length) tasks[date] = list
  else delete tasks[date]
  return { ...state, tasks }
}

const dayOf = (state: TallyState, date: DateKey) => state.tasks[date] ?? []

function changeTask(state: TallyState, { date, id }: TaskRef, change: (t: TallyTask) => TallyTask) {
  const list = dayOf(state, date)
  return list.some((t) => t.id === id) ? withDay(state, date, list.map((t) => (t.id === id ? change(t) : t))) : state
}

function changeRule(state: TallyState, id: string, change: (r: TallyRule) => TallyRule | TallyRule[]) {
  return state.recurring.some((r) => r.id === id)
    ? { ...state, recurring: state.recurring.flatMap((r) => (r.id === id ? change(r) : r)) }
    : state
}

function setDay(days: Record<DateKey, boolean> | undefined, date: DateKey, on: boolean) {
  const { [date]: _, ...rest } = days ?? {}
  return on ? { ...rest, [date]: true } : rest
}

export const setDone = (ref: TaskRef, done: boolean): Op => (state) =>
  ref.kind === 'rec'
    ? changeRule(state, ref.id, (r) => ({ ...r, done: setDay(r.done, ref.date, done) }))
    : changeTask(state, ref, (t) => ({ ...t, done }))

export function addTask(date: DateKey, text: string): Op {
  const id = newId() // chosen once, so a retry can't add a second task
  return (state) => {
    const list = dayOf(state, date)
    if (list.some((t) => t.id === id)) return state
    const tag = state.settings.tags?.some((t) => t.id === 'normal') ? 'normal' : null
    const typed = tidy(state.settings, text)
    return withDay(state, date, [...list, { id, text: typed.text, done: false, tag, time: typed.time }])
  }
}

/** A repeating task is renamed from this day on; earlier days keep the old name. */
export function renameTask(ref: TaskRef, text: string): Op {
  const id = newId()
  return (state) => {
    const rename = <T extends TallyTask | TallyRule>(t: T): T => ({ ...t, ...tidy(state.settings, text, t.time || null) })
    if (ref.kind === 'task') return changeTask(state, ref, rename)
    return changeRule(state, ref.id, (r) => {
      if (r.start >= ref.date) return rename(r)
      const [before, after] = splitRule(r, ref.date, id)
      return [before, rename(after)]
    })
  }
}

/** Deletes a one-off task, or skips this day of a repeating one. */
export const removeTask = (ref: TaskRef): Op => (state) => {
  if (ref.kind === 'rec') {
    return changeRule(state, ref.id, (r) => ({ ...r, done: setDay(r.done, ref.date, false), skip: setDay(r.skip, ref.date, true) }))
  }
  const list = dayOf(state, ref.date)
  return list.some((t) => t.id === ref.id) ? withDay(state, ref.date, list.filter((t) => t.id !== ref.id)) : state
}

/** Undoes removeTask, given the document as it was before. */
export function restoreTask(ref: TaskRef, before: TallyState): Op {
  if (ref.kind === 'rec') {
    const wasDone = Boolean(before.recurring.find((r) => r.id === ref.id)?.done?.[ref.date])
    return (state) => changeRule(state, ref.id, (r) => ({ ...r, done: setDay(r.done, ref.date, wasDone), skip: setDay(r.skip, ref.date, false) }))
  }
  const at = dayOf(before, ref.date).findIndex((t) => t.id === ref.id)
  const task = dayOf(before, ref.date)[at]
  return (state) => {
    const list = dayOf(state, ref.date)
    if (!task || list.some((t) => t.id === ref.id)) return state
    return withDay(state, ref.date, list.toSpliced(at, 0, task))
  }
}

export const changeSettings = (patch: Partial<TallySettings>): Op => (state) => ({ ...state, settings: { ...state.settings, ...patch } })

/** Changes a tag, or adds it if it is new. */
export const saveTag = (tag: { id: string; name: string; color: string }): Op => (state) => {
  const tags = state.settings.tags ?? []
  return changeSettings({ tags: tags.some((t) => t.id === tag.id) ? tags.map((t) => (t.id === tag.id ? tag : t)) : [...tags, tag] })(state)
}

/** As in Tally: what had the tag becomes Normal. Notes always need a tag, so theirs falls back to the first one. */
export const removeTag = (id: string): Op => (state) => {
  const tags = (state.settings.tags ?? []).filter((t) => t.id !== id)
  if (tags.length === state.settings.tags?.length) return state
  const normal = tags.some((t) => t.id === 'normal') ? 'normal' : null
  const retag = <T extends { tag?: string | null }>(x: T, to: string | null): T => (x.tag === id ? { ...x, tag: to } : x)
  const items = state.notes?.items
  return {
    ...state,
    settings: { ...state.settings, tags },
    tasks: Object.fromEntries(Object.entries(state.tasks).map(([day, list]) => [day, list.map((t) => retag(t, normal))])),
    recurring: state.recurring.map((r) => retag(r, normal)),
    ...(items && { notes: { ...state.notes, items: items.map((n) => retag(n, normal ?? tags[0]?.id ?? null)) } }),
  }
}
