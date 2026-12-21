import { describe, expect, it } from 'vitest'
import { TALLY_FORMAT, type TallyState } from './core'
import { addTask, changeSettings, removeTag, removeTask, renameTask, restoreTask, saveTag, setDone, type TaskRef } from './ops'
import { createSync, type TallyDoc, type Transport } from './sync'
import { tasksOn } from './TasksProvider'

const day = '2026-12-21'
const one: TaskRef = { kind: 'task', id: 'a', date: day }
const rec: TaskRef = { kind: 'rec', id: 'r', date: day }

const notes = { folders: [], items: [{ id: 'n', text: 'Keep me' }], trash: [] }
const sample = () => ({
  version: TALLY_FORMAT,
  tasks: { [day]: [{ id: 'a', text: 'Dentist', done: false, tag: 'urgent', time: '13:00', notes: 'Bring card' }, { id: 'b', text: 'Mail', done: false }] },
  recurring: [{ id: 'r', text: 'Stretch', freq: 'daily', start: '2026-12-01', end: null, done: { '2026-12-20': true, [day]: true }, skip: {}, tag: 'normal' }],
  settings: { tags: [{ id: 'normal', name: 'Normal', color: '#6f9bd1' }], theme: 'dark' },
  meta: { seenAlerts: {} },
  notes,
}) as TallyState

/** Makes any change to the input throw. */
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(Object.freeze(value)).forEach(freeze)
  return value
}

describe('operations', () => {
  const state = freeze(sample())

  it('list repeating tasks first, then the day’s own in stored order', () => {
    expect(tasksOn(state, day).map((t) => [t.title, t.done])).toEqual([['Stretch', true], ['Dentist', false], ['Mail', false]])
  })
  it('tick only the task or day they point at', () => {
    expect(setDone(one, true)(state).tasks[day]).toEqual([{ ...state.tasks[day]![0], done: true }, state.tasks[day]![1]])
    expect(setDone(rec, false)(state).recurring[0]!.done).toEqual({ '2026-12-20': true })
  })
  it('change one setting and keep the rest', () => {
    const next = changeSettings({ theme: 'light' })(state)
    expect(next.settings).toEqual({ ...state.settings, theme: 'light' })
    expect(next.tasks).toBe(state.tasks)
    expect(next.notes).toBe(state.notes)
  })
  it('add or edit a tag in place', () => {
    const urgent = { id: 'urgent', name: 'Urgent', color: '#c00000' }
    const added = saveTag(urgent)(state)
    expect(added.settings.tags!.map((t) => t.id)).toEqual(['normal', 'urgent'])
    expect(saveTag({ ...urgent, name: 'Now' })(added).settings.tags![1]!.name).toBe('Now')
  })
  it('move tasks and notes to Normal when their tag is removed', () => {
    const tagged = freeze({ ...saveTag({ id: 'urgent', name: 'Urgent', color: '#c00000' })(state), notes: { ...notes, items: [{ id: 'n', text: 'Keep me', tag: 'urgent' }] } }) as TallyState
    const next = removeTag('urgent')(tagged)
    expect(next.settings.tags!.map((t) => t.id)).toEqual(['normal'])
    expect(next.tasks[day]).toEqual([{ ...state.tasks[day]![0], tag: 'normal' }, state.tasks[day]![1]])
    expect(next.notes!.items).toEqual([{ id: 'n', text: 'Keep me', tag: 'normal' }])
    expect(removeTag('missing')(state)).toBe(state)
  })
  it('add with Tally’s time detection and default tag, once', () => {
    const add = addTask(day, 'call mom 3pm')
    expect(add(state).tasks[day]!.at(-1)).toMatchObject({ text: 'Call mom', time: '15:00', tag: 'normal', done: false })
    expect(add(add(state)).tasks[day]).toHaveLength(3)
  })
  it('rename a one-off and keep its time, tag and description', () => {
    expect(renameTask(one, 'dentist at 9am')(state).tasks[day]![0]).toEqual({ ...state.tasks[day]![0], text: 'Dentist at 9am' })
  })
  it('rename a repeating task from this day on, keeping history', () => {
    const next = renameTask(rec, 'Yoga')(state)
    expect(next.recurring.map((r) => [r.text, r.start, r.end, r.done])).toEqual([
      ['Stretch', '2026-12-01', '2026-12-20', { '2026-12-20': true }],
      ['Yoga', day, null, { [day]: true }],
    ])
  })
  it('delete, skip and undo both exactly', () => {
    for (const ref of [one, rec]) {
      const removed = removeTask(ref)(state)
      expect(tasksOn(removed, day)).toHaveLength(2)
      expect(tasksOn(removed, '2026-12-22')).toHaveLength(1)
      expect(restoreTask(ref, state)(removed)).toEqual(state)
    }
  })
  it('do nothing when the task is gone', () => {
    const gone = { ...one, id: 'zzz' }
    for (const op of [setDone(gone, true), renameTask(gone, 'x'), removeTask(gone), setDone({ ...rec, id: 'zzz' }, true)]) expect(op(state)).toBe(state)
  })
  it('never touch notes, settings or other data', () => {
    for (const op of [setDone(one, true), setDone(rec, false), addTask(day, 'x'), renameTask(rec, 'x'), removeTask(one)]) {
      const { tasks: _, recurring: __, ...rest } = op(state)
      const { tasks: ___, recurring: ____, ...before } = state
      expect(rest).toEqual(before)
    }
  })
})

function fakeCloud(state: TallyState | null = sample()) {
  let doc: TallyDoc | null = state && { version: 5, state }
  const cloud = {
    beforeSave: () => {},
    failSaves: false,
    saves: 0,
    get doc() { return doc },
    /** What Tally does on another device. */
    edit(op: (s: TallyState) => TallyState) { doc = { version: doc!.version + 1, state: op(doc!.state) } },
    transport: {
      version: async () => doc?.version ?? 0,
      load: async () => structuredClone(doc),
      async save(next, version) {
        cloud.beforeSave()
        if (cloud.failSaves) throw new Error('offline')
        if (doc?.version !== version) return false
        doc = structuredClone({ version: version + 1, state: next })
        cloud.saves++
        return true
      },
    } satisfies Transport,
  }
  return cloud
}

describe('sync', () => {
  it('shows a change at once, then saves it', async () => {
    const cloud = fakeCloud()
    const sync = createSync(cloud.transport)
    await sync.refresh()
    sync.apply(setDone(one, true))
    expect(sync.get().state!.tasks[day]![0]!.done).toBe(true)
    expect(cloud.saves).toBe(0)
    await sync.refresh()
    expect(cloud.doc!.state.tasks[day]![0]!.done).toBe(true)
    expect(sync.hasUnsaved()).toBe(false)
  })
  it('keeps both sides when Tally saves first', async () => {
    const cloud = fakeCloud()
    const sync = createSync(cloud.transport)
    await sync.refresh()
    let first = true
    cloud.beforeSave = () => {
      if (first) cloud.edit((s) => ({ ...addTask(day, 'From phone')(s), notes: { ...notes, items: [{ id: 'n', text: 'Edited' }] } }) as TallyState)
      first = false
    }
    sync.apply(setDone(one, true))
    await sync.refresh()
    const { state } = cloud.doc!
    expect(state.tasks[day]!.map((t) => [t.text, t.done])).toEqual([['Dentist', true], ['Mail', false], ['From phone', false]])
    expect(state).toHaveProperty('notes.items.0.text', 'Edited')
  })
  it('does not bring back a task deleted in Tally', async () => {
    const cloud = fakeCloud()
    const sync = createSync(cloud.transport)
    await sync.refresh()
    cloud.edit(removeTask(one))
    sync.apply(setDone(one, true))
    await sync.refresh()
    expect(cloud.doc!.state.tasks[day]!.map((t) => t.id)).toEqual(['b'])
  })
  it('saves fast clicks in order', async () => {
    const cloud = fakeCloud()
    const sync = createSync(cloud.transport)
    await sync.refresh()
    for (const done of [true, false, true]) sync.apply(setDone(one, done))
    sync.apply(removeTask({ ...one, id: 'b' }))
    await sync.refresh()
    expect(cloud.doc!.state.tasks[day]).toMatchObject([{ id: 'a', done: true }])
  })
  it('shows the saved data and a message when a save fails', async () => {
    const cloud = fakeCloud()
    const sync = createSync(cloud.transport)
    await sync.refresh()
    cloud.failSaves = true
    sync.apply(setDone(one, true))
    await new Promise((r) => setTimeout(r, 10))
    expect(sync.get().state!.tasks[day]![0]!.done).toBe(false)
    expect(sync.get().error).toContain('may not have been saved')
  })
  it('never edits an unknown format or creates a document', async () => {
    const newer = fakeCloud({ ...sample(), version: TALLY_FORMAT + 1 })
    const none = fakeCloud(null)
    for (const cloud of [newer, none]) {
      const sync = createSync(cloud.transport)
      await sync.refresh()
      sync.apply(addTask(day, 'x'))
      await sync.refresh()
      expect(cloud.saves).toBe(0)
    }
    const sync = createSync(none.transport)
    await sync.refresh()
    expect(sync.get().status).toBe('missing')
  })
})
