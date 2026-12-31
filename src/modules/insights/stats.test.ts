import { describe, expect, it } from 'vitest'
import { ticks } from '@/ui/charts'
import { bestAndToughest, correlation, type DayFigures } from './stats'

describe('correlation', () => {
  it('matches known values', () => {
    expect(correlation([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }])).toBeCloseTo(1)
    expect(correlation([{ x: 1, y: 3 }, { x: 2, y: 2 }, { x: 3, y: 1 }])).toBeCloseTo(-1)
  })
  it('is null without enough variation', () => {
    expect(correlation([{ x: 1, y: 1 }, { x: 2, y: 2 }])).toBeNull()
    expect(correlation([{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }])).toBeNull()
  })
})

it('ticks are round, cover the range and survive a flat series', () => {
  expect(ticks(0, 100)).toEqual([0, 25, 50, 75, 100])
  expect(ticks(0.1, 0.3).at(-1)).toBeGreaterThanOrEqual(0.3)
  expect(new Set(ticks(5, 5)).size).toBeGreaterThan(1)
})

describe('bestAndToughest', () => {
  const none = { done: 0, total: 0 }
  const pick = (days: Record<string, DayFigures>) => bestAndToughest(Object.keys(days), (d) => days[d]!)
  it('goes by mood, whatever was ticked off that day', () => {
    // A slightly bad day with everything done is still tougher than a neutral day with nothing done.
    expect(pick({
      '21': { mood: 2, habits: 0.2, tasks: none },
      '30': { mood: -0.8, habits: 1, tasks: { done: 5, total: 5 } },
      '29': { mood: 0, habits: 0, tasks: { done: 0, total: 5 } },
    })).toEqual({ best: '21', toughest: '30', byMood: true })
  })
  it('settles equal moods by habits and tasks, and leaves out days without a mood', () => {
    expect(pick({
      '1': { mood: 1, habits: 0.5, tasks: none }, '2': { mood: 1, habits: 1, tasks: none },
      '3': { mood: 1, habits: 0.1, tasks: none }, '4': { mood: null, habits: 0, tasks: none },
    })).toEqual({ best: '2', toughest: '3', byMood: true })
  })
  it('uses habits and tasks without moods, and says nothing about too few days', () => {
    expect(pick({
      '1': { mood: null, habits: 0.5, tasks: none }, '2': { mood: null, habits: 1, tasks: { done: 1, total: 1 } }, '3': { mood: null, habits: null, tasks: { done: 0, total: 2 } },
    })).toEqual({ best: '2', toughest: '3', byMood: false })
    expect(pick({ '1': { mood: 1, habits: 1, tasks: none }, '2': { mood: 2, habits: null, tasks: none } })).toBeNull()
  })
})
