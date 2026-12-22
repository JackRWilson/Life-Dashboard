import { describe as group, expect, it } from 'vitest'
import { age } from '@/modules/news/news'
import { describe, forecastUrl, toForecast } from './weather'

group('weather', () => {
  it('names WMO codes', () => {
    expect([0, 2, 3, 45, 53, 63, 81, 66, 73, 95].map((c) => describe(c).label))
      .toEqual(['Clear', 'Partly cloudy', 'Cloudy', 'Fog', 'Drizzle', 'Rain', 'Showers', 'Freezing rain', 'Snow', 'Thunderstorms'])
    expect(describe(0, false).icon).not.toBe(describe(0, true).icon)
  })
  it('asks for a rounded position in the chosen units', () => {
    const url = new URL(forecastUrl({ name: 'X', region: '', lat: 40.712776, lon: -74.005974 }, 'c'))
    expect(url.searchParams.get('latitude')).toBe('40.71')
    expect(url.searchParams.get('longitude')).toBe('-74.01')
    expect(url.searchParams.get('temperature_unit')).toBe('celsius')
  })
  it('turns the answer into days', () => {
    const f = toForecast({
      current: { temperature_2m: 41.6, apparent_temperature: 36.2, weather_code: 3, is_day: 0 },
      daily: { time: ['2026-12-21', '2026-12-22'], weather_code: [3, 61], temperature_2m_max: [45.5, 44], temperature_2m_min: [33.4, 35], precipitation_probability_max: [5, null] },
    })
    expect(f.now).toEqual({ temp: 42, feels: 36, code: 3, day: false })
    expect(f.days[1]).toEqual({ date: '2026-12-22', code: 61, high: 44, low: 35, rain: 0 })
  })
})

group('news age', () => {
  const now = Date.parse('2026-12-21T12:00:00Z')
  it('reads like a person would say it', () => {
    expect(age('2026-12-21T11:59:30Z', now)).toBe('just now')
    expect(age('2026-12-21T11:45:00Z', now)).toBe('15 min ago')
    expect(age('2026-12-21T09:00:00Z', now)).toBe('3 h ago')
    expect(age('2026-12-20T10:00:00Z', now)).toBe('yesterday')
    expect(age('2026-12-17T12:00:00Z', now)).toBe('4 days ago')
    expect(age(null, now)).toBe('')
  })
})

group('news stories', () => {
  it('keep only well-formed stories with web links', async () => {
    const { isStory } = await import('@/modules/news/news')
    const good = { title: 't', link: 'https://a.com/x', source: 's', published: null, summary: '', image: null }
    expect(isStory(good)).toBe(true)
    expect(isStory({ ...good, link: 'javascript:alert(1)' })).toBe(false)
    expect(isStory({ ...good, image: 'http://a.com/i.jpg' })).toBe(false)
    expect(isStory([])).toBe(false)
    expect(isStory(null)).toBe(false)
  })
})
