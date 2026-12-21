import { fromKey, type DateKey } from '@/core/dates'
import { noise } from '@/core/random'

/** Placeholder daily health data, shaped like the health_daily table Garmin will fill. */
export interface HealthDay {
  sleepMinutes: number
  sleepScore: number
  restingHr: number
  hrv: number
  steps: number
  stress: number
  bodyBattery: number
  weightLb: number
}

export function healthOn(date: DateKey): HealthDay {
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
