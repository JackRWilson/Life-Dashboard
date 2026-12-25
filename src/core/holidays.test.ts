import { describe, expect, it } from 'vitest'
import { easter, holidayOn, thanksgiving } from './holidays'

describe('holidays', () => {
  it('finds Easter and Thanksgiving', () => {
    expect(easter(2026)).toEqual([3, 5])
    expect(easter(2027)).toEqual([2, 28])
    expect(thanksgiving(2026)).toBe(26)
  })
  it('names the day', () => {
    expect(holidayOn(new Date(2026, 11, 24))?.id).toBe('christmas')
    expect(holidayOn(new Date(2026, 11, 31))?.id).toBe('newyear')
    expect(holidayOn(new Date(2026, 9, 31))?.id).toBe('halloween')
    expect(holidayOn(new Date(2026, 10, 25))?.id).toBe('thanksgiving')
    expect(holidayOn(new Date(2026, 3, 2))?.id).toBe('easter')
    expect(holidayOn(new Date(2026, 5, 10))).toBeNull()
  })
  it('puts your own dates first', () => {
    expect(holidayOn(new Date(2026, 11, 25), [{ name: 'Sam’s birthday', day: '12-25' }])).toEqual({ id: 'own', name: 'Sam’s birthday' })
  })
})
