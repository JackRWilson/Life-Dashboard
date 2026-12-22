import { expect, it } from 'vitest'
import { merge } from './settingsSync'

it('keeps, for each setting, the copy changed last', () => {
  const a = { values: { theme: 'dark', weather: 'Denver' }, at: { theme: 5, weather: 1 } }
  const b = { values: { theme: 'light', weather: 'Boulder', newsTopic: 'tech' }, at: { theme: 3, weather: 9, newsTopic: 2 } }
  expect(merge(a, b)).toEqual({ values: { theme: 'dark', weather: 'Boulder', newsTopic: 'tech' }, at: { theme: 5, weather: 9, newsTopic: 2 } })
})
