/*
 * Saves mood check-ins sent by the Hourly Mood watch app.
 *
 * The watch can't sign in with Google, so it sends a long random token instead. Secrets:
 *   MOOD_TOKEN    the token, also built into the watch app (never in GitHub)
 *   GARMIN_OWNER  the user id the moods belong to
 *
 * The token can only add moods to that one account. Repeats are ignored, so the watch can safely
 * send again when it doesn't hear back.
 */

type Json = Record<string, any>
export interface WatchEntry { at: number; date: string; score: number }

const MAX_ENTRIES = 200
const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The same check-in always gets the same id. */
export async function entryId(owner: string, at: number): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`watch:${owner}:${at}`))).slice(0, 16)
  bytes[6] = (bytes[6]! & 0x0f) | 0x50
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Keeps the entries that make sense, as database rows. Times are seconds since 1970. */
export async function moodRows(owner: string, entries: unknown, now = Date.now()): Promise<Json[]> {
  if (!Array.isArray(entries)) return []
  const rows: Json[] = []
  for (const e of entries.slice(0, MAX_ENTRIES) as Partial<WatchEntry>[]) {
    const { at, date, score } = e ?? {}
    if (typeof at !== 'number' || !Number.isInteger(score) || typeof date !== 'string' || !DAY.test(date)) continue
    const ms = at * 1000
    if (score! < -3 || score! > 3 || ms > now + 5 * 60_000 || ms < now - 400 * 86_400_000) continue
    // The watch's day must be within a day of the moment's UTC day.
    if (Math.abs(Date.parse(date) - Date.parse(new Date(ms).toISOString().slice(0, 10))) > 86_400_000) continue
    rows.push({ id: await entryId(owner, at), user_id: owner, at: new Date(ms).toISOString(), local_date: date, score, note: '' })
  }
  return rows
}

/** Compares without revealing, through timing, how much of the token was right. */
function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

const reply = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export function createHandler(env: (name: string) => string | undefined, fetch: typeof globalThis.fetch = globalThis.fetch) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return reply({ error: 'Use POST.' }, 405)
    const token = env('MOOD_TOKEN'), owner = env('GARMIN_OWNER')
    if (!token || token.length < 32 || !owner) return reply({ error: 'Set MOOD_TOKEN and GARMIN_OWNER first.' }, 503)
    if (!same(request.headers.get('x-mood-token') ?? '', token)) return reply({ error: 'Wrong token.' }, 401)

    const body = (await request.json().catch(() => null)) as { entries?: unknown } | null
    const rows = await moodRows(owner, body?.entries)
    if (rows.length) {
      const key = env('SUPABASE_SERVICE_ROLE_KEY')!
      const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/mood_entries?on_conflict=id`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      })
      if (!response.ok) return reply({ error: `The database refused (${response.status}).` }, 500)
    }
    return reply({ saved: rows.length })
  }
}

const deno = (globalThis as { Deno?: { serve(h: (r: Request) => Promise<Response>): void; env: { get(n: string): string | undefined } } }).Deno
if (deno) deno.serve(createHandler((name) => deno.env.get(name)))
