import { describe, expect, it } from 'vitest'
import { ticks } from '@/ui/charts'
import { correlation } from './stats'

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
