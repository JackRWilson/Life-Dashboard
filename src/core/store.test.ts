import { beforeEach, describe, expect, it } from 'vitest'
import { arrayOf, createStore, isString } from './store'

describe('a stored value with a shape check', () => {
  beforeEach(() => localStorage.clear())

  it('falls back to the default when storage holds the wrong shape', () => {
    for (const damaged of ['null', '{}', '[1,2]', '"text"', 'not json']) {
      localStorage.setItem('life.test', damaged)
      expect(createStore<string[]>('test', () => ['default'], arrayOf(isString)).get()).toEqual(['default'])
    }
  })
  it('keeps a value of the right shape', () => {
    localStorage.setItem('life.test', '["a","b"]')
    expect(createStore<string[]>('test', () => [], arrayOf(isString)).get()).toEqual(['a', 'b'])
  })
  it('ignores a set of the wrong shape, such as a damaged copy from the account', () => {
    const store = createStore<string[]>('test', () => ['kept'], arrayOf(isString))
    store.set(null as unknown as string[])
    expect(store.get()).toEqual(['kept'])
    expect(localStorage.getItem('life.test')).toBeNull()
  })
})
