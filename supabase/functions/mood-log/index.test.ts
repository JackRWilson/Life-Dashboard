import { describe, expect, it } from 'vitest'
import { createHandler, entryId, moodRows } from './index.ts'

const OWNER = 'owner-id'
const TOKEN = 't'.repeat(40)
const now = Date.parse('2026-12-21T18:00:00Z')
const at = now / 1000 - 3600

describe('mood rows', () => {
  it('keep good entries and give a repeat the same id', async () => {
    const rows = await moodRows(OWNER, [{ at, date: '2026-12-21', score: 2 }, { at, date: '2026-12-21', score: 2 }], now)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual({ id: rows[1]!.id, user_id: OWNER, at: '2026-12-21T17:00:00.000Z', local_date: '2026-12-21', score: 2, note: '' })
    expect(rows[0]!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(await entryId(OWNER, at + 1)).not.toBe(rows[0]!.id)
  })
  it('drop entries that make no sense', async () => {
    const bad = [{ at, date: '2026-12-21', score: 4 }, { at, date: '2026-12-21', score: 1.5 }, { at: now / 1000 + 3600, date: '2026-12-21', score: 0 },
      { at, date: '2026-12-25', score: 0 }, { at, date: 'today', score: 0 }, { at: '1', date: '2026-12-21', score: 0 }, null]
    expect(await moodRows(OWNER, bad, now)).toEqual([])
    expect(await moodRows(OWNER, 'nope', now)).toEqual([])
  })
})

describe('handler', () => {
  const env = (extra: Record<string, string> = {}) => (n: string) => ({ MOOD_TOKEN: TOKEN, GARMIN_OWNER: OWNER, SUPABASE_URL: 'https://db', SUPABASE_SERVICE_ROLE_KEY: 'svc', ...extra })[n]
  const post = (token: string, entries: unknown) => new Request('https://f', { method: 'POST', headers: { 'x-mood-token': token }, body: JSON.stringify({ entries }) })
  const fake = (status = 201) => {
    const calls: { url: string; body: any }[] = []
    const fetch = (async (url: string, init: RequestInit) => { calls.push({ url, body: JSON.parse(init.body as string) }); return new Response(null, { status }) }) as typeof globalThis.fetch
    return { calls, fetch }
  }
  const entry = () => ({ at: Math.round(Date.now() / 1000) - 60, date: new Date(Date.now() - 60_000).toISOString().slice(0, 10), score: -1 })

  it('refuses a wrong or missing token and writes nothing', async () => {
    const db = fake()
    expect((await createHandler(env(), db.fetch)(post('x'.repeat(40), [entry()]))).status).toBe(401)
    expect((await createHandler(env(), db.fetch)(post('', [entry()]))).status).toBe(401)
    expect((await createHandler(env({ MOOD_TOKEN: 'short' }), db.fetch)(post('short', [entry()]))).status).toBe(503)
    expect(db.calls).toEqual([])
  })
  it('saves to the owner, ignoring repeats', async () => {
    const db = fake()
    const res = await createHandler(env(), db.fetch)(post(TOKEN, [entry()]))
    expect(await res.json()).toEqual({ saved: 1 })
    expect(db.calls[0]!.url).toBe('https://db/rest/v1/mood_entries?on_conflict=id')
    expect(db.calls[0]!.body[0]).toMatchObject({ user_id: OWNER, score: -1 })
  })
  it('reports a database refusal so the watch keeps the entry', async () => {
    expect((await createHandler(env(), fake(403).fetch)(post(TOKEN, [entry()]))).status).toBe(500)
  })
})
