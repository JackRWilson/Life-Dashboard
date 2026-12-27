import { describe, expect, it } from 'vitest'
import { NO_HEALTH, type HealthDay } from '@/modules/health/health'
import type { TempoSession } from './app'
import { matchRecorded, readiness, restingFromGarmin, toEase, toLog } from './coach'

const day = (d: Partial<HealthDay>): HealthDay => ({ ...NO_HEALTH, ...d })
const usual = Array.from({ length: 14 }, () => day({ hrv: 60, restingHr: 50, sleepMinutes: 450, bodyBattery: 75 }))

describe('readiness', () => {
  it('is unknown without data for today', () => {
    expect(readiness([...usual, day({})])).toBeNull()
    expect(readiness([])).toBeNull()
  })
  it('stays as planned on an ordinary day', () => {
    expect(readiness([...usual, day({ hrv: 60, restingHr: 50, sleepMinutes: 450, bodyBattery: 75 })])).toMatchObject({ score: 70, level: 'normal', reasons: [] })
  })
  it('says to ease off when HRV drops, heart rate rises and sleep was short', () => {
    const r = readiness([...usual, day({ hrv: 48, restingHr: 56, sleepMinutes: 330, bodyBattery: 35 })])!
    expect(r.level).toBe('rest')
    expect(r.reasons.map((x) => x.text)).toEqual(['HRV 20% below your usual', 'Resting heart rate 6 bpm above usual', 'Under 6 hours of sleep', 'Body Battery only reached 35'])
  })
  it('is ready after a good night', () => {
    const r = readiness([...usual, day({ hrv: 66, restingHr: 47, sleepScore: 90, bodyBattery: 95 })])!
    expect(r.level).toBe('ready')
    expect(r.reasons.every((x) => x.good)).toBe(true)
  })
})

const session = (s: Partial<TempoSession>): TempoSession =>
  ({ id: 'x', kind: 'run', title: 'Run', done: false, optional: false, minutes: 30, planned: 30, amount: '30 min', steps: [], intensity: 'easy', eased: false, ...s })

it('eases only the harder sessions still to do', () => {
  const list = [session({ id: 'a', intensity: 'hard' }), session({ id: 'b', intensity: 'easy' }), session({ id: 'c', intensity: 'hard', done: true }), session({ id: 'd', intensity: 'moderate', eased: true }), session({ id: 'e', kind: 'mobility', intensity: 'moderate' })]
  expect(toEase(list).map((s) => s.id)).toEqual(['a'])
})

it('pairs Garmin activities with sessions of the same sport', () => {
  const act = (id: string, sport: string) => ({ id, sport, name: null, date: '2026-12-21', minutes: 40, miles: null, avgHr: null, calories: null })
  const pairs = matchRecorded([session({ id: 'r', kind: 'run' }), session({ id: 's', kind: 'swim' })], [act('1', 'run'), act('2', 'run'), act('3', 'hiking')])
  expect(pairs.map((p) => p.session?.id ?? null)).toEqual(['r', null, null])
})

describe('two runs in a day', () => {
  const run = (id: string, minutes: number, avgHr = 140) => ({ id, sport: 'run', name: null, date: '2026-12-21', minutes, miles: null, avgHr, calories: null })
  const long = run('g45', 45, 150), short = run('g18', 18, 135)
  const ids = (sessions: TempoSession[], activities = [long, short]) =>
    toLog([{ sessions, activities }]).map((x) => [x.session.id, x.activity.id, x.replace])

  it('go to the session closest in time, whatever the order', () => {
    const sessions = [session({ id: 'brick', planned: 20 }), session({ id: 'easy', planned: 40 })]
    expect(ids(sessions)).toEqual([['easy', 'g45', false], ['brick', 'g18', false]])
    expect(ids([...sessions].reverse(), [short, long])).toEqual([['brick', 'g18', false], ['easy', 'g45', false]])
  })
  it('are put right when one was logged twice', () => {
    const logged = { done: true, loggedMin: 18, loggedHr: 135 }
    expect(ids([session({ id: 'brick', planned: 20, ...logged }), session({ id: 'easy', planned: 40, ...logged })]))
      .toEqual([['easy', 'g45', true], ['brick', 'g18', false]])
  })
  it('stay with the session they were logged to, and are never logged again', () => {
    const brick = session({ id: 'brick', planned: 20, done: true, recorded: 'g45' })
    expect(ids([brick, session({ id: 'easy', planned: 40, done: true, recorded: 'g18' })])).toEqual([])
    expect(ids([session({ id: 'easy', planned: 40 })], [long])).toEqual([['easy', 'g45', false]])
    expect(toLog([{ sessions: [session({ id: 'easy', planned: 40 })], activities: [long] }, { sessions: [brick], activities: [] }])).toEqual([])
  })
  it('keep a time typed by hand', () => {
    expect(ids([session({ id: 'easy', planned: 40, done: true, loggedMin: 50, loggedHr: null })], [long])).toEqual([['easy', 'g45', false]])
  })
})

it('takes resting heart rate from Garmin’s average', () => {
  expect(restingFromGarmin([day({ restingHr: 50 }), day({ restingHr: 53 }), day({})])).toBe(52)
  expect(restingFromGarmin([day({})])).toBeNull()
})
