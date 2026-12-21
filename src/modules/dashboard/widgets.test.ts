import { expect, it } from 'vitest'
import { reorder } from './widgets'

it('reorder moves an item into the place of another, in both directions', () => {
  expect(reorder(['a', 'b', 'c'], 'a', 'c')).toEqual(['b', 'c', 'a'])
  expect(reorder(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b'])
  expect(reorder(['a', 'b', 'c'], 'b', 'b')).toEqual(['a', 'b', 'c'])
  expect(reorder(['a', 'b', 'c'], 'b', 'gone')).toEqual(['a', 'b', 'c'])
})
