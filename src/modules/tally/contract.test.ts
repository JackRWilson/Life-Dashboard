import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addDays, range } from '@/core/dates'
import { occursOn, TALLY_FORMAT, tidy, type TallyRule, type TallyState } from './core'
import { addTask, removeTask, renameTask, setDone } from './ops'

/** Compares the ported rules with Tally's own source, when it is checked out next to this project. */
const dir = '../Tally/assets/'
const found = existsSync(dir + 'core.js')

interface TallyGlobals {
  TallyCore: {
    withAutoTime(settings: object, text: string, time: string | null): { text: string; time: string | null }
    occursOn(rule: TallyRule, date: string): boolean
    repair<T>(state: T): T
  }
  TallySync: { merge3(base: object, theirs: object, mine: object): TallyState }
}

describe.skipIf(!found)('same rules as Tally', () => {
  const tally = window as unknown as TallyGlobals
  if (found) for (const file of ['core.js', 'sync.js']) new Function(readFileSync(dir + file, 'utf8'))()

  it('data format', () => {
    expect(readFileSync(dir + 'app.js', 'utf8')).toContain(`      version: ${TALLY_FORMAT},`)
  })

  it('typed text', () => {
    const times = ['1pm', '1 PM', '1:30 p.m.', '1;30pm', '1.30 .p.m.', 'at 3pm', '@3pm', 'noon', 'midnight', '14:00', '08:30', '3:30', '10a', '10 p', '2-4pm',
      '2pm-4pm', '10:30 to 11:30am', '11-1pm', '10-12pm', '7:30-9', '13pm', '0:15', '25:00', '5a', '2 a', '12am', '12-1pm', '', '9:75', '12:00']
    const words = ['dentist', 'Room', 'iPhone', '(call mom)', 'Read', 'éclair', 'question', '10 people', 'meet,']
    const ends = ['', ' with Sam', ' day', ' of milk', ', bring card', '!']
    for (const time of times) for (const word of words) for (const end of ends) {
      for (const text of [`${word} ${time}${end}`, `${time} ${word}${end}`]) {
        const typed = text.trim()
        expect({ typed, ...tidy({}, typed) }).toEqual({ typed, ...tally.TallyCore.withAutoTime({}, typed, null) })
      }
    }
    expect(tidy({ autoCap: false, autoTime: false }, 'x 1pm')).toEqual(tally.TallyCore.withAutoTime({ autoCap: false, autoTime: false }, 'x 1pm', null))
  })

  it('repeating days, across daylight saving and month ends', () => {
    const base = { id: 'r', text: 'x', start: '2026-01-31' }
    const rules: TallyRule[] = [
      { ...base, freq: 'daily', end: '2026-03-10', skip: { '2026-02-02': true } },
      { ...base, freq: 'weekly', days: [0, 3] },
      { ...base, freq: 'weekly' },
      { ...base, freq: 'interval', every: 3 },
      { ...base, freq: 'interval', every: 0 },
      { ...base, freq: 'monthly' },
    ]
    for (const rule of rules) for (const d of range(addDays(base.start, -5), 420)) {
      expect([d, occursOn(rule, d)]).toEqual([d, tally.TallyCore.occursOn(rule, d)])
    }
  })

  it('results that Tally accepts unchanged and merges with its own edits', () => {
    const day = '2026-12-21'
    const base: TallyState = {
      version: 7, settings: { tags: [] },
      tasks: { [day]: [{ id: 'a', text: 'A', done: false, tag: null, time: null }] },
      recurring: [{ id: 'r', text: 'R', freq: 'daily', start: '2026-12-01', end: null, done: {}, skip: {} }],
      ...{ meta: {}, notes: { folders: [], items: [], trash: [] } },
    }
    const task = { kind: 'task', id: 'a', date: day } as const
    const rec = { kind: 'rec', id: 'r', date: day } as const
    for (const op of [setDone(task, true), setDone(rec, true), addTask(day, 'New'), renameTask(rec, 'R2'), removeTask(rec), removeTask(task)]) {
      const ours = op(base)
      expect(tally.TallyCore.repair(structuredClone(ours))).toEqual(ours)
      // Tally had an unsaved task of its own when our change arrived.
      const mine = addTask('2026-12-25', 'Mine')(base)
      const merged = tally.TallySync.merge3(base, ours, mine)
      expect(merged.tasks['2026-12-25']).toHaveLength(1)
      expect(merged.tasks[day]).toEqual(ours.tasks[day])
      expect(merged.recurring).toEqual(ours.recurring)
    }
  })
})
