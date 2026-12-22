/*
 * Imports one person's Garmin Connect data through Garmin's Personal API.
 *
 * Runs on Supabase, never in the browser. Secrets:
 *   GARMIN_KEY    the Personal API key
 *   GARMIN_OWNER  the user id allowed to use it; everyone else is refused
 *   CRON_TOKEN    optional: a long random token that lets Supabase's schedule sync for the owner
 *                 while Orbit is closed (migration 20261222000001_garmin_schedule.sql)
 *
 * Writes health_daily, activities and sync_runs with the service role. Browsers can only read those.
 * https://developer.garmin.com/gc-developer-program/personal/personal-api/
 */

const GARMIN = 'https://personal.connectapi.garmin.com'
/** Garmin limits a request to about a month. */
const CHUNK_DAYS = 28
const FIRST_IMPORT_DAYS = 182
const MAX_DAYS = 1100
/** Days fetched again each time: a watch can sync late, and today's numbers keep changing. */
const OVERLAP_DAYS = 3
const MIN_MINUTES_BETWEEN = 10

type Json = Record<string, any>

// ---------- mapping, tested in index.test.ts ----------
const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
/** Garmin uses negative numbers for "not measured". */
const measured = (v: unknown) => { const n = int(v); return n === null || n <= 0 ? null : n }
const minutes = (seconds: unknown) => (typeof seconds === 'number' && Number.isFinite(seconds) ? Math.round(seconds / 60) : null)

export interface Fetched { days: Json[]; sleep: Json[]; hrv: Json[]; weight: Json[] }

/** One row per day that has any data. All rows have the same columns, as the database API needs. */
export function healthRows(userId: string, { days, sleep, hrv, weight }: Fetched): Json[] {
  const rows = new Map<string, Json>()
  const row = (date: string) => {
    if (!rows.has(date)) {
      rows.set(date, {
        user_id: userId, date, sleep_minutes: null, sleep_deep_min: null, sleep_light_min: null, sleep_rem_min: null, sleep_awake_min: null,
        sleep_score: null, resting_hr: null, hrv_ms: null, steps: null, stress_avg: null, body_battery_high: null, body_battery_low: null,
        weight_kg: null, body_fat_pct: null,
      })
    }
    return rows.get(date)!
  }
  for (const d of days) {
    if (!d.calendarDate) continue
    Object.assign(row(d.calendarDate), {
      resting_hr: measured(d.heartRate?.restingValue),
      steps: int(d.movement?.steps?.value),
      stress_avg: measured(d.stress?.avgLevel),
      body_battery_high: measured(d.bodyBattery?.maxValue),
      body_battery_low: measured(d.bodyBattery?.minValue),
    })
  }
  for (const s of sleep) {
    if (!s.calendarDate || !s.sleepTimeSeconds) continue
    Object.assign(row(s.calendarDate), {
      sleep_minutes: minutes(s.sleepTimeSeconds),
      sleep_deep_min: minutes(s.deepSleepSeconds),
      sleep_light_min: minutes(s.lightSleepSeconds),
      sleep_rem_min: minutes(s.remSleepSeconds),
      sleep_awake_min: minutes(s.awakeSleepSeconds),
      sleep_score: measured(s.sleepScores?.overall?.value),
    })
  }
  for (const h of hrv) if (h.calendarDate) row(h.calendarDate).hrv_ms = measured(h.lastNightAvg)
  // Several weigh-ins a day: the last one counts. Garmin sends grams.
  for (const w of [...weight].sort((a, b) => (a.timestampGMT ?? 0) - (b.timestampGMT ?? 0))) {
    if (!w.calendarDate || !(w.weight > 0)) continue
    Object.assign(row(w.calendarDate), { weight_kg: Math.round(w.weight / 10) / 100, body_fat_pct: w.bodyFat ?? null })
  }
  return [...rows.values()]
}

export function sportOf(typeKey = ''): string {
  if (/swim/.test(typeKey)) return 'swim'
  if (/cycl|bik|ride/.test(typeKey)) return 'bike'
  if (/run/.test(typeKey)) return 'run'
  if (/strength/.test(typeKey)) return 'strength'
  if (/yoga|pilates|mobility|stretch|flexib/.test(typeKey)) return 'mobility'
  return typeKey || 'other'
}

export function activityRow(userId: string, a: Json): Json {
  return {
    user_id: userId,
    source: 'garmin',
    external_id: String(a.activityId),
    sport: sportOf(a.activityType?.typeKey),
    name: a.activityName ?? null,
    started_at: `${String(a.startTimeGMT).replace(' ', 'T')}Z`,
    local_date: String(a.startTimeLocal).slice(0, 10),
    duration_s: int(a.duration) ?? 0,
    distance_m: a.distance > 0 ? Math.round(a.distance) : null,
    avg_hr: measured(a.averageHR),
    max_hr: measured(a.maxHR),
    calories: measured(a.calories),
    metrics: Object.fromEntries(Object.entries({
      type: a.activityType?.typeKey, moving_s: int(a.movingDuration), elevation_m: int(a.elevationGain), avg_power: measured(a.avgPower),
      swolf: measured(a.averageSwolf), training_load: int(a.activityTrainingLoad), aerobic_effect: a.aerobicTrainingEffect,
    }).filter(([, v]) => v !== null && v !== undefined)),
  }
}

export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
/** Newest first, so a run that is cut short still brought in what matters most. */
export function chunks(from: string, to: string, size = CHUNK_DAYS): [string, string][] {
  const out: [string, string][] = []
  for (let end = to; end >= from; end = addDays(end, -size)) {
    const start = addDays(end, 1 - size)
    out.push([start < from ? from : start, end])
  }
  return out
}

// ---------- the function ----------
class Problem extends Error {
  status: number
  code: string
  constructor(message: string, status: number, code: string) {
    super(message)
    this.status = status
    this.code = code
  }
}
/** Compares without revealing, through timing, how much of the token was right. */
function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const reply = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

export function createHandler(env: (name: string) => string | undefined, fetch: typeof globalThis.fetch = globalThis.fetch) {
  async function database(path: string, init: RequestInit & { prefer?: string } = {}): Promise<any> {
    const key = env('SUPABASE_SERVICE_ROLE_KEY')!
    const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, {
      ...init, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: init.prefer ?? 'return=minimal' },
    })
    if (!response.ok) throw new Problem(`The database refused (${response.status}).`, 500, 'database')
    const text = await response.text()
    return text ? JSON.parse(text) : null
  }
  const upsert = async (table: string, conflict: string, rows: Json[]) => {
    if (rows.length) await database(`${table}?on_conflict=${conflict}`, { method: 'POST', body: JSON.stringify(rows), prefer: 'resolution=merge-duplicates,return=minimal' })
    return rows.length
  }

  /** Only the owner may sync. The token is checked with the sign-in service, not just decoded. */
  async function owner(request: Request): Promise<string> {
    // The schedule has no sign-in, only its own token, and syncs for the owner.
    const scheduled = request.headers.get('x-cron-token')
    if (scheduled !== null) {
      const token = env('CRON_TOKEN')?.trim(), allowed = env('GARMIN_OWNER')?.trim()
      if (!token || token.length < 32 || !same(scheduled, token)) throw new Problem('Wrong schedule token.', 401, 'signed-out')
      if (!allowed || !env('GARMIN_KEY')) throw new Problem('The Garmin secrets are not set yet.', 503, 'setup')
      return allowed
    }
    const authorization = request.headers.get('Authorization') ?? ''
    const response = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: authorization, apikey: env('SUPABASE_ANON_KEY') ?? env('SUPABASE_SERVICE_ROLE_KEY')! } })
    if (!response.ok) throw new Problem('Sign in first.', 401, 'signed-out')
    const { id } = await response.json() as { id: string }
    const allowed = env('GARMIN_OWNER')?.trim()
    if (!allowed || !env('GARMIN_KEY')) throw new Problem('The Garmin secrets are not set yet.', 503, 'setup')
    if (id !== allowed) throw new Problem('This Garmin connection belongs to another account.', 403, 'not-owner')
    return id
  }

  async function garmin(path: string, token: string): Promise<any> {
    const response = await fetch(GARMIN + path, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    if (response.status === 429) throw new Problem('Garmin asked to slow down. The rest will be imported next time.', 502, 'busy')
    if (response.status === 204 || response.status === 404) return null
    if (!response.ok) throw new Problem(`Garmin answered ${response.status}.`, 502, 'garmin')
    const text = await response.text()
    return text ? JSON.parse(text) : null
  }
  async function signIn(): Promise<string> {
    const response = await fetch(`${GARMIN}/personalapitoken-service/personal-api/personal-api-key/token`, { method: 'POST', headers: { Authorization: `ApiKey ${env('GARMIN_KEY')!.trim()}` } })
    if (!response.ok) throw new Problem('Garmin did not accept the key. It may have expired: create a new one in Garmin Connect.', 502, 'key')
    return (await response.text()).trim()
  }

  async function importRange(user: string, from: string, to: string, token: string): Promise<number> {
    const q = `startDate=${from}&endDate=${to}`
    const [days, sleep, hrv, weight] = await Promise.all([
      garmin(`/usersummary-service/v2/dailysummaries?${q}`, token),
      garmin(`/sleep-service/sleep/dailySleepSummariesByDate?${q}`, token),
      garmin(`/hrv-service/hrv/daily/${from}/${to}`, token),
      garmin(`/weight-service/weight/all/${from}/${to}`, token),
    ])
    const rows = healthRows(user, { days: days?.data ?? [], sleep: sleep ?? [], hrv: hrv?.hrvSummaries ?? [], weight: Array.isArray(weight) ? weight : [] })
    let count = await upsert('health_daily', 'user_id,date', rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })))
    for (let start = 0; ; start += 100) {
      const list = (await garmin(`/activitylist-service/activities/search/activities?start=${start}&limit=100&${q}`, token)) as Json[] | null
      // A multisport session is listed as a whole and as its parts. The parts are what was trained.
      const found = (list ?? []).filter((a) => a.activityId && a.startTimeLocal && !a.isParent)
      count += await upsert('activities', 'user_id,source,external_id', found.map((a) => activityRow(user, a)))
      if (!list || list.length < 100) return count
    }
  }

  return async function handle(request: Request): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })
    if (request.method !== 'POST') return reply({ error: 'Use POST.' }, 405)
    let run: number | undefined
    const finish = (status: string, records: number, message: string | null) =>
      database(`sync_runs?id=eq.${run}`, { method: 'PATCH', body: JSON.stringify({ status, records, message, finished_at: new Date().toISOString() }) })
    let records = 0
    try {
      const user = await owner(request)
      const body = (await request.json().catch(() => ({}))) as { today?: unknown; days?: unknown }
      const utc = new Date().toISOString().slice(0, 10)
      // The browser says what day it is where the user is, at most a day from UTC.
      const near = typeof body.today === 'string' && [-1, 0, 1].some((n) => addDays(utc, n) === body.today)
      const today = near ? (body.today as string) : utc
      const wanted = typeof body.days === 'number' && body.days > 0 ? Math.min(Math.round(body.days), MAX_DAYS) : null

      const recent = (await database(`sync_runs?user_id=eq.${user}&provider=eq.garmin&status=in.(succeeded,running)&order=started_at.desc&limit=10&select=status,started_at`)) as { status: string; started_at: string }[]
      const age = (r?: { started_at: string }) => (r ? (Date.now() - Date.parse(r.started_at)) / 60_000 : Infinity)
      if (age(recent.find((r) => r.status === 'running')) < 3) return reply({ status: 'running' })
      const last = recent.find((r) => r.status === 'succeeded')
      if (!wanted && age(last) < MIN_MINUTES_BETWEEN) return reply({ status: 'recent' })

      ;[{ id: run }] = (await database('sync_runs', { method: 'POST', body: JSON.stringify({ user_id: user, provider: 'garmin', status: 'running' }), prefer: 'return=representation' })) as [{ id: number }]
      const from = wanted ? addDays(today, 1 - wanted) : last ? addDays(last.started_at.slice(0, 10), -OVERLAP_DAYS) : addDays(today, 1 - FIRST_IMPORT_DAYS)
      const token = await signIn()
      for (const [start, end] of chunks(from, today)) records += await importRange(user, start, end, token)
      await finish('succeeded', records, null)
      return reply({ status: 'succeeded', records })
    } catch (e) {
      const problem = e instanceof Problem ? e : new Problem('Something went wrong during the import.', 500, 'unknown')
      if (!(e instanceof Problem)) console.error(e)
      if (run) await finish('failed', records, problem.message).catch(() => {})
      return reply({ error: problem.message, code: problem.code }, problem.status)
    }
  }
}

const deno = (globalThis as { Deno?: { serve(h: (r: Request) => Promise<Response>): void; env: { get(n: string): string | undefined } } }).Deno
if (deno) deno.serve(createHandler((name) => deno.env.get(name)))
