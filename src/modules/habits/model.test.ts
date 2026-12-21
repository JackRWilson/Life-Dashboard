import { describe, expect, it } from 'vitest'
import { EVERY_DAY, keptRate, nextValue, statusOn, streak, withValue, type Habit } from './model'

// 2026-12-21 is a Monday.
const today = '2026-12-21'
const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'h', name: 'Read', kind: 'build', days: EVERY_DAY, target: 1, unit: '', startedOn: '2026-12-01', ...over,
})
const logs = (days: Record<string, number>) => ({ h: days })

describe('statusOn', () => {
  it('leaves today open, and marks past gaps as missed', () => {
    expect(statusOn(habit(), {}, today, today)).toBe('pending')
    expect(statusOn(habit(), {}, '2026-12-20', today)).toBe('missed')
  })
  it('ignores days before the start, in the future and off schedule', () => {
    expect(statusOn(habit(), {}, '2026-11-30', today)).toBe('off')
    expect(statusOn(habit(), {}, '2026-12-22', today)).toBe('off')
    expect(statusOn(habit({ days: [1] }), {}, '2026-12-20', today)).toBe('off')
  })
  it('needs the full target', () => {
    expect(statusOn(habit({ target: 8 }), logs({ '2026-12-20': 7 }), '2026-12-20', today)).toBe('missed')
    expect(statusOn(habit({ target: 8 }), logs({ '2026-12-20': 8 }), '2026-12-20', today)).toBe('done')
  })
  it('allows a habit to break up to its limit', () => {
    const h = habit({ kind: 'break', target: 1 })
    expect(statusOn(h, logs({ '2026-12-20': 1 }), '2026-12-20', today)).toBe('clean')
    expect(statusOn(h, logs({ [today]: 2 }), today, today)).toBe('slipped')
  })
})

describe('streak', () => {
  it('is not broken by today being open or by days off', () => {
    const h = habit({ days: [1, 3, 5] })
    expect(streak(h, logs({ '2026-12-18': 1, '2026-12-16': 1 }), today)).toBe(2)
  })
  it('counts clean days since the last slip', () => {
    expect(streak(habit({ kind: 'break', target: 0 }), logs({ '2026-12-17': 1 }), today)).toBe(3)
    expect(streak(habit({ kind: 'break', target: 0 }), logs({ [today]: 1 }), today)).toBe(0)
  })
})

it('keptRate skips undecided days', () => {
  const dates = ['2026-12-19', '2026-12-20', today]
  expect(keptRate([habit()], logs({ '2026-12-19': 1 }), dates, today)).toBe(0.5)
  expect(keptRate([habit()], {}, [today], today)).toBeNull()
})

it('nextValue counts up, then clears', () => {
  expect([0, 1, 2].map((v) => nextValue(habit({ target: 2 }), v))).toEqual([1, 2, 0])
  expect([0, 1].map((v) => nextValue(habit({ kind: 'break', target: 0 }), v))).toEqual([1, 0])
})

it('withValue drops zeroes', () => {
  expect(withValue({ habits: [], logs: logs({ [today]: 1 }) }, 'h', today, 0).logs).toEqual({ h: {} })
})
