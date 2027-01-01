import { expect, test } from 'vitest'
import { moodLinks } from './links'
import { byHour, byWeekday, meanScore, mix, moodOf, newEntry, sampleEntries, sorted } from './model'

const at = (hour: number, score: number) => newEntry(score, '', new Date(2026, 11, 20, hour, 30))

test('averages land on the nearest step of the scale', () => {
  expect(meanScore([])).toBeNull()
  expect(moodOf(meanScore([at(9, 3), at(10, 2), at(11, 2)])!).label).toBe('Good')
  expect(moodOf(-0.4).label).toBe('Neutral')
  expect(moodOf(-2.9).label).toBe('Very bad')
})

test('hours without a check-in stay empty', () => {
  expect(byHour([at(9, 2), at(9, 0), at(11, -1)], [9, 10, 11])).toEqual([1, null, -1])
})

test('entries keep the local day and come newest first', () => {
  const late = at(23, 1)
  expect(late.date).toBe('2026-12-20')
  expect(sorted([at(8, 0), late])[0]).toBe(late)
})

test('samples never lie in the future', () => {
  const now = new Date(2026, 11, 20, 13)
  const list = sampleEntries(now)
  expect(list.length).toBeGreaterThan(500)
  expect(list.every((e) => new Date(e.at) <= now && e.score >= -3 && e.score <= 3)).toBe(true)
})

test('the weekday averages and the mix count every check-in once', () => {
  const sunday = [at(9, 2), at(12, 1)], monday = newEntry(-1, '', new Date(2026, 11, 21, 9))
  expect(byWeekday([...sunday, monday], ['2026-12-28', '2026-12-29', '2026-12-27'])).toEqual([-1, null, 1.5])
  const shares = mix([...sunday, monday, at(15, 1)])
  expect(shares.map((s) => s.count)).toEqual([0, 1, 2, 0, 1, 0, 0])
  expect(shares.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(1)
})

test('mood links compare days a thing was so with days it was not, and need enough of both', () => {
  const days = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  const mood = (d: string) => (d === '9' ? null : Number(d) <= 4 ? 2 : 0)
  const group = 'other' as const
  const { links, waiting } = moodLinks(days, mood, [
    { id: 'half', label: '', group, on: (d) => Number(d) <= 4 },
    { id: 'unknown', label: '', group, on: (d) => (Number(d) <= 4 ? true : null) },
    { id: 'rare', label: '', group, on: (d) => d === '1' },
  ])
  expect(links).toEqual([{ id: 'half', label: '', group, days: 4, average: 2, delta: 2 }])
  // What can't be told yet says how many more days it takes, the nearest first.
  expect(waiting).toEqual([{ id: 'rare', label: '', group, withIt: 2, without: 0 }, { id: 'unknown', label: '', group, withIt: 0, without: 3 }])
})
