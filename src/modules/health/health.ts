import { fromKey, type DateKey } from '@/core/dates'
import { noise } from '@/core/random'

/** One day from Garmin. Null means the watch did not measure it. */
export interface HealthDay {
  sleepMinutes: number | null
  sleepScore: number | null
  restingHr: number | null
  hrv: number | null
  steps: number | null
  stress: number | null
  bodyBattery: number | null
  weightLb: number | null
}

export const NO_HEALTH: HealthDay = {
  sleepMinutes: null, sleepScore: null, restingHr: null, hrv: null, steps: null, stress: null, bodyBattery: null, weightLb: null,
}

/** A recorded swim, ride, run or gym session. */
export interface Activity {
  id: string
  sport: string
  name: string | null
  date: DateKey
  minutes: number
  miles: number | null
  avgHr: number | null
  calories: number | null
  /** What else Garmin reported, when it did: when it started (ISO), and the details below. */
  startedAt?: string | null
  maxHr?: number | null
  movingMinutes?: number | null
  elevationM?: number | null
  avgPower?: number | null
  trainingLoad?: number | null
  aerobicEffect?: number | null
  swolf?: number | null
}

export interface HealthRow {
  date: DateKey
  sleep_minutes: number | null
  sleep_score: number | null
  resting_hr: number | null
  hrv_ms: number | null
  steps: number | null
  stress_avg: number | null
  body_battery_high: number | null
  weight_kg: number | string | null
}

export interface ActivityRow {
  external_id: string
  sport: string
  name: string | null
  local_date: DateKey
  duration_s: number
  distance_m: number | string | null
  avg_hr: number | null
  calories: number | null
  started_at?: string | null
  max_hr?: number | null
  metrics?: { moving_s?: number; elevation_m?: number; avg_power?: number; training_load?: number; aerobic_effect?: number; swolf?: number } | null
}

export const healthFromRow = (r: HealthRow): HealthDay => ({
  sleepMinutes: r.sleep_minutes,
  sleepScore: r.sleep_score,
  restingHr: r.resting_hr,
  hrv: r.hrv_ms,
  steps: r.steps,
  stress: r.stress_avg,
  bodyBattery: r.body_battery_high,
  weightLb: r.weight_kg === null ? null : Math.round(Number(r.weight_kg) * 22.0462) / 10,
})

export const activityFromRow = (r: ActivityRow): Activity => ({
  id: r.external_id,
  sport: r.sport,
  name: r.name,
  date: r.local_date,
  minutes: Math.round(r.duration_s / 60),
  miles: r.distance_m === null ? null : Number(r.distance_m) / 1609.344,
  avgHr: r.avg_hr,
  calories: r.calories,
  startedAt: r.started_at ?? null,
  maxHr: r.max_hr ?? null,
  movingMinutes: r.metrics?.moving_s ? Math.round(r.metrics.moving_s / 60) : null,
  elevationM: r.metrics?.elevation_m ?? null,
  avgPower: r.metrics?.avg_power ?? null,
  trainingLoad: r.metrics?.training_load ?? null,
  aerobicEffect: typeof r.metrics?.aerobic_effect === 'number' ? r.metrics.aerobic_effect : null,
  swolf: r.metrics?.swolf ?? null,
})

/** Mean of the values that exist. */
export function average(values: (number | null)[]): number | null {
  const known = values.filter((v) => v !== null)
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null
}

/** Placeholder data, until Garmin is connected. */
export function sampleHealthOn(date: DateKey): HealthDay {
  const day = Math.round(fromKey(date).getTime() / 86_400_000)
  const sleep = noise(date + 'sleep')
  const wave = Math.sin(day / 17)
  return {
    sleepMinutes: Math.round(438 + 62 * sleep + 8 * wave),
    sleepScore: Math.round(78 + 13 * sleep + 5 * noise(date + 'score')),
    restingHr: Math.round(52 - 2.5 * sleep - 1.5 * wave + 1.5 * noise(date + 'rhr')),
    hrv: Math.round(61 + 9 * sleep + 5 * wave + 6 * noise(date + 'hrv')),
    steps: Math.round(9200 + 3800 * noise(date + 'steps')),
    stress: Math.round(31 - 6 * sleep + 7 * noise(date + 'stress')),
    bodyBattery: Math.round(Math.min(100, 80 + 17 * sleep + 5 * noise(date + 'battery'))),
    weightLb: Math.round((172 + 1.8 * Math.sin(day / 40) + 0.7 * noise(date + 'weight')) * 10) / 10,
  }
}
