import { expect, test } from 'vitest'
import { activityFromRow, average, healthFromRow } from './health'

test('averages skip days without a measurement', () => {
  expect(average([null, 10, 20, null])).toBe(15)
  expect(average([null])).toBeNull()
})

test('rows become pounds and miles, and gaps stay gaps', () => {
  const row = { date: '2026-12-01', sleep_minutes: null, sleep_score: null, resting_hr: 50, hrv_ms: null, steps: 0, stress_avg: null, body_battery_high: null, weight_kg: '80.00' }
  expect(healthFromRow(row)).toMatchObject({ weightLb: 176.4, sleepMinutes: null, steps: 0 })
  expect(healthFromRow({ ...row, weight_kg: null }).weightLb).toBeNull()
  const activity = { external_id: '1', sport: 'run', name: null, local_date: '2026-12-01', duration_s: 1790, distance_m: 5000, avg_hr: 150, calories: 300 }
  expect(activityFromRow(activity)).toMatchObject({ minutes: 30, miles: expect.closeTo(3.107, 3) as number })
  expect(activityFromRow({ ...activity, distance_m: null }).miles).toBeNull()
})
