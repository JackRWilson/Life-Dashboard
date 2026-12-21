import { expect, test } from 'vitest'
import { byHour, meanScore, moodOf, newEntry, sampleEntries, sorted } from './model'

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
