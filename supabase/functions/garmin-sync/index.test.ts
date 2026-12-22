import { describe, expect, it } from 'vitest'
import { activityRow, addDays, chunks, createHandler, healthRows, sportOf } from './index.ts'

const OWNER = 'owner-id'
const today = new Date().toISOString().slice(0, 10)

describe('mapping', () => {
  it('joins a day’s sources into one row, and leaves out what was not measured', () => {
    const rows = healthRows(OWNER, {
      days: [{ calendarDate: '2026-12-20', movement: { steps: { value: 8123 } }, heartRate: { restingValue: 51 }, stress: { avgLevel: -1 }, bodyBattery: { maxValue: 92, minValue: 20 } }],
      sleep: [{ calendarDate: '2026-12-20', sleepTimeSeconds: 27000, deepSleepSeconds: 5400, sleepScores: { overall: { value: 81 } } }, { calendarDate: '2026-12-19', sleepTimeSeconds: 0 }],
      hrv: [{ calendarDate: '2026-12-20', lastNightAvg: 63 }],
      weight: [{ calendarDate: '2026-12-18', weight: 78123, timestampGMT: 2 }, { calendarDate: '2026-12-18', weight: 79000, timestampGMT: 1 }],
    })
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ date: '2026-12-20', steps: 8123, resting_hr: 51, stress_avg: null, sleep_minutes: 450, sleep_score: 81, hrv_ms: 63, weight_kg: null })
    expect(rows[1]).toMatchObject({ date: '2026-12-18', weight_kg: 78.12, steps: null })
    expect(Object.keys(rows[0]!)).toEqual(Object.keys(rows[1]!))
  })
  it('files activities under the local day', () => {
    const row = activityRow(OWNER, { activityId: 7, activityType: { typeKey: 'lap_swimming' }, startTimeGMT: '2026-12-21 02:30:00', startTimeLocal: '2026-12-20 19:30:00', duration: 1800.4, distance: 1500, averageHR: 131 })
    expect(row).toMatchObject({ external_id: '7', sport: 'swim', started_at: '2026-12-21T02:30:00Z', local_date: '2026-12-20', duration_s: 1800, distance_m: 1500, avg_hr: 131 })
  })
  it('recognizes sports', () => {
    expect(['treadmill_running', 'indoor_cycling', 'mountain_biking', 'open_water_swimming', 'strength_training', 'hiking'].map(sportOf)).toEqual(['run', 'bike', 'bike', 'swim', 'strength', 'hiking'])
  })
  it('splits long ranges, newest first, without gaps', () => {
    const list = chunks('2026-01-01', '2026-03-10')
    expect(list[0]).toEqual(['2026-02-11', '2026-03-10'])
    expect(list.at(-1)![0]).toBe('2026-01-01')
    list.slice(1).forEach(([, end], i) => expect(addDays(end, 1)).toBe(list[i]![0]))
  })
})

/** A stand-in for Garmin and the database. */
function setup({ user = OWNER, env = {}, runs = [] as unknown[], garmin = 200, cron = '' } = {}) {
  const calls: { url: string; auth: string; body?: string }[] = []
  const fake = (async (input: string, init: RequestInit = {}) => {
    const headers = init.headers as Record<string, string>
    calls.push({ url: input, auth: headers.Authorization!, body: init.body as string })
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status })
    if (input.includes('/auth/v1/user')) return user ? json({ id: user }) : json({}, 401)
    if (input.includes('/rest/v1/sync_runs') && !init.method) return json(runs)
    if (input.includes('/rest/v1/sync_runs') && init.method === 'POST') return json([{ id: 1 }], 201)
    if (input.includes('/rest/v1/')) return new Response(null, { status: 204 })
    if (input.endsWith('/token')) return new Response('eyJtoken')
    return garmin === 200 ? json(input.includes('dailysummaries') ? { data: [{ calendarDate: today, movement: { steps: { value: 5 } } }] } : input.includes('/hrv/') ? { hrvSummaries: [] } : []) : json({}, garmin)
  }) as typeof fetch
  const vars: Record<string, string> = { SUPABASE_URL: 'https://db', SUPABASE_SERVICE_ROLE_KEY: 'service', GARMIN_KEY: 'secret', GARMIN_OWNER: OWNER, ...env }
  const handle = createHandler((n) => vars[n] || undefined, fake)
  const post = async (body = {}) => { const r = await handle(new Request('https://fn', { method: 'POST', headers: cron ? { 'x-cron-token': cron } : { Authorization: 'Bearer user' }, body: JSON.stringify(body) })); return { status: r.status, body: await r.json() } }
  return { calls, post }
}
const toGarmin = (calls: { url: string }[]) => calls.filter((c) => c.url.includes('garmin.com'))

describe('the function', () => {
  it('imports half a year the first time', async () => {
    const { calls, post } = setup()
    expect((await post({ today })).body).toMatchObject({ status: 'succeeded' })
    expect(calls.filter((c) => c.url.includes('dailysummaries'))).toHaveLength(7)
    expect(calls.some((c) => c.url.includes('health_daily') && c.body!.includes('"steps":5'))).toBe(true)
  })
  it('sends the key only to Garmin’s token address', async () => {
    const { calls, post } = setup()
    const answer = await post({ today })
    const withKey = calls.filter((c) => JSON.stringify(c).includes('secret'))
    expect(withKey.map((c) => c.url)).toEqual(['https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token'])
    expect(JSON.stringify(answer)).not.toContain('secret')
  })
  it('refuses everyone but the owner, before contacting Garmin', async () => {
    for (const [options, code] of [[{ user: 'someone-else' }, 403], [{ user: '' }, 401], [{ env: { GARMIN_OWNER: '' } }, 503]] as const) {
      const { calls, post } = setup(options)
      expect((await post()).status).toBe(code)
      expect(toGarmin(calls)).toEqual([])
    }
  })
  it('only fetches recent days after that, and not too often', async () => {
    const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
    const later = setup({ runs: [{ status: 'succeeded', started_at: at(120) }] })
    await later.post({ today })
    expect(later.calls.filter((c) => c.url.includes('dailysummaries'))).toHaveLength(1)
    const soon = setup({ runs: [{ status: 'succeeded', started_at: at(4) }] })
    expect((await soon.post()).body.status).toBe('recent')
    expect(toGarmin(soon.calls)).toEqual([])
  })
  it('syncs for the owner on schedule, with the schedule token only', async () => {
    const token = 'c'.repeat(40)
    const scheduled = setup({ cron: token, env: { CRON_TOKEN: token } })
    expect((await scheduled.post()).body).toMatchObject({ status: 'succeeded' })
    expect(scheduled.calls.some((c) => c.url.includes('/auth/v1/user'))).toBe(false)
    for (const options of [{ cron: 'wrong'.repeat(8), env: { CRON_TOKEN: token } }, { cron: token }]) {
      const { calls, post } = setup(options)
      expect((await post()).status).toBe(401)
      expect(toGarmin(calls)).toEqual([])
    }
  })
  it('records a failure', async () => {
    const { calls, post } = setup({ garmin: 429 })
    expect(await post({ today })).toMatchObject({ status: 502, body: { code: 'busy' } })
    expect(calls.at(-1)!.body).toContain('"failed"')
  })
})
