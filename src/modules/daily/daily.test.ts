import { expect, it } from 'vitest'
import { addDays, range } from '@/core/dates'
import { ofTheDay, someOfTheDay } from './daily'
import { FACTS } from './facts'
import { WORDS } from './words'

it('every word and fact is complete and listed once', () => {
  for (const w of WORDS) expect(Object.values(w).every(Boolean), w.word).toBe(true)
  for (const f of FACTS) expect(f.topic && f.text, f.text).toBeTruthy()
  expect(new Set(WORDS.map((w) => w.word)).size).toBe(WORDS.length)
  expect(new Set(FACTS.map((f) => f.text)).size).toBe(FACTS.length)
})

it('gives a new one each day, over new year and clock changes, until all have been shown', () => {
  const start = '2026-12-26'
  expect(new Set(range(start, WORDS.length).map((d) => ofTheDay(WORDS, d))).size).toBe(WORDS.length)
  expect(ofTheDay(WORDS, addDays(start, WORDS.length))).toBe(ofTheDay(WORDS, start))
})

it('gives three different facts a day, none again until all have been shown', () => {
  const days = range('2026-12-26', Math.floor(FACTS.length / 3)).map((d) => someOfTheDay(FACTS, d, 3))
  expect(new Set(days.flat()).size).toBe(days.length * 3)
})
