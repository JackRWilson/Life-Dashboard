import { average, type HealthDay } from '@/modules/health'
import type { Activity } from '@/modules/health/health'
import type { TempoSession } from './app'

/**
 * Training advice from Garmin: how ready the body is today, compared with its own last two weeks.
 * The thresholds follow common practice: HRV well below its baseline, a raised resting heart rate,
 * short sleep or a low Body Battery each point to an easier day.
 */
export type Level = 'ready' | 'normal' | 'easy' | 'rest'
export interface Readiness {
  /** 0 to 100. */
  score: number
  level: Level
  /** What moved the score, most important first. */
  reasons: { text: string; good: boolean }[]
}

export const LEVEL_TEXT: Record<Level, { title: string; advice: string }> = {
  ready: { title: 'Ready to train', advice: 'A good day for the hard sessions.' },
  normal: { title: 'Train as planned', advice: 'Nothing stands out. Keep the easy parts easy.' },
  easy: { title: 'Take it easier', advice: 'Your body shows some strain. Ease today’s harder sessions.' },
  rest: { title: 'Rest or go very easy', advice: 'Several signs of fatigue. Ease or skip today’s hard work.' },
}

/** `days`: the last two weeks or so, oldest first, today last. Null when Garmin has nothing for today. */
export function readiness(days: HealthDay[]): Readiness | null {
  const today = days.at(-1)
  if (!today) return null
  const before = days.slice(0, -1)
  const usual = (key: keyof HealthDay) => average(before.map((d) => d[key]))
  const reasons: (Readiness['reasons'][number] & { weight: number })[] = []
  const add = (weight: number, text: string) => reasons.push({ weight, text, good: weight > 0 })

  const { hrv, restingHr, sleepScore, sleepMinutes, bodyBattery } = today
  if (hrv === null && restingHr === null && sleepMinutes === null && sleepScore === null && bodyBattery === null) return null

  const hrvBase = usual('hrv')
  if (hrv !== null && hrvBase) {
    const change = Math.round((hrv / hrvBase - 1) * 100)
    if (change <= -15) add(-20, `HRV ${-change}% below your usual`)
    else if (change <= -7) add(-10, `HRV ${-change}% below your usual`)
    else if (change >= 5) add(8, `HRV ${change}% above your usual`)
  }
  const rhrBase = usual('restingHr')
  if (restingHr !== null && rhrBase) {
    const change = Math.round(restingHr - rhrBase)
    if (change >= 5) add(-15, `Resting heart rate ${change} bpm above usual`)
    else if (change >= 3) add(-8, `Resting heart rate ${change} bpm above usual`)
    else if (change <= -2) add(5, `Resting heart rate ${-change} bpm below usual`)
  }
  if (sleepScore !== null) {
    if (sleepScore < 60) add(-15, `Poor sleep (score ${sleepScore})`)
    else if (sleepScore < 70) add(-7, `Fair sleep (score ${sleepScore})`)
    else if (sleepScore >= 85) add(5, `Great sleep (score ${sleepScore})`)
  } else if (sleepMinutes !== null) {
    if (sleepMinutes < 360) add(-15, 'Under 6 hours of sleep')
    else if (sleepMinutes < 420) add(-7, 'Under 7 hours of sleep')
    else if (sleepMinutes >= 480) add(5, '8 hours of sleep or more')
  }
  if (bodyBattery !== null) {
    if (bodyBattery < 40) add(-15, `Body Battery only reached ${bodyBattery}`)
    else if (bodyBattery < 60) add(-7, `Body Battery reached ${bodyBattery}`)
    else if (bodyBattery >= 80) add(7, `Body Battery charged to ${bodyBattery}`)
  }

  const score = Math.max(0, Math.min(100, 70 + reasons.reduce((a, r) => a + r.weight, 0)))
  const level: Level = score >= 75 ? 'ready' : score >= 55 ? 'normal' : score >= 35 ? 'easy' : 'rest'
  reasons.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
  return { score, level, reasons: reasons.map(({ text, good }) => ({ text, good })) }
}

/** Sessions worth easing on a low day: the hard and moderate ones not done or eased yet. */
export const toEase = (sessions: TempoSession[]) =>
  sessions.filter((s) => !s.done && !s.eased && s.kind !== 'mobility' && (s.intensity === 'hard' || s.intensity === 'moderate'))

/** Pairs each Garmin activity with the planned session of the same sport that day, if there is one. */
export function matchRecorded(sessions: TempoSession[], activities: Activity[]) {
  const free = [...sessions]
  return activities.map((activity) => {
    const i = free.findIndex((s) => s.kind === activity.sport)
    const session = i < 0 ? null : free.splice(i, 1)[0]
    return { activity, session }
  })
}

/** What Tempo's heart-rate zones should use as resting heart rate: Garmin's two-week average. */
export function restingFromGarmin(days: HealthDay[]): number | null {
  const value = average(days.map((d) => d.restingHr))
  return value === null ? null : Math.round(value)
}
