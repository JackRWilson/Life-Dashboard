/*
 * Headlines for the dashboard's News widget, read from a fixed list of public RSS and Atom feeds.
 *
 * Browsers can't read most feeds directly (no CORS), so this function does it. It only fetches the
 * feeds below, never an address it is given, and only for signed-in users.
 */

export const TOPICS = {
  world: [{ source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' }, { source: 'NPR', url: 'https://feeds.npr.org/1001/rss.xml' }],
  technology: [{ source: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index' }, { source: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' }],
  space: [{ source: 'Space.com', url: 'https://www.space.com/feeds/all' }, { source: 'NASA', url: 'https://www.nasa.gov/news-release/feed/' }],
  sports: [{ source: 'ESPN', url: 'https://www.espn.com/espn/rss/news' }, { source: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml' }],
} as const
export type Topic = keyof typeof TOPICS

export interface Story { title: string; link: string; source: string; published: string | null; summary: string; image: string | null }

const PER_TOPIC = 24
const SUMMARY_CHARS = 600
const CACHE_MS = 10 * 60_000

// ---------- parsing, tested in index.test.ts ----------
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' }
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '' }
  return ENTITIES[e.toLowerCase()] ?? m
})
const uncdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
/** Feed text as plain text: no markup, entities decoded, spaces collapsed. */
export const plain = (s: string) => decode(decode(uncdata(s)).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

const tag = (block: string, names: string[]) => {
  for (const name of names) {
    const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
    if (m && m[1]!.trim()) return m[1]!
  }
  return ''
}
const attr = (el: string, name: string) => el.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1]
/** Only web addresses: never javascript: or data: links. */
export const safeUrl = (s: string | undefined, httpsOnly = false) => {
  if (!s) return null
  try { const u = new URL(decode(uncdata(s)).trim()); return u.protocol === 'https:' || (!httpsOnly && u.protocol === 'http:') ? u.href : null } catch { return null }
}

function linkOf(block: string): string | null {
  for (const el of block.match(/<link\b[^>]*\/?>/gi) ?? []) {
    const href = attr(el, 'href'), rel = attr(el, 'rel')
    if (href && (!rel || rel === 'alternate')) return safeUrl(href)
  }
  return safeUrl(tag(block, ['link'])) ?? safeUrl(tag(block, ['guid']))
}

function imageOf(block: string): string | null {
  for (const el of block.match(/<(media:thumbnail|media:content|enclosure)\b[^>]*>/gi) ?? []) {
    const type = attr(el, 'type') ?? attr(el, 'medium') ?? 'image'
    if (/image/i.test(type)) { const url = safeUrl(attr(el, 'url'), true); if (url) return url }
  }
  const img = decode(uncdata(block)).match(/<img\b[^>]*>/i)?.[0]
  return img ? safeUrl(attr(img, 'src'), true) : null
}

/** BBC feeds link 240 px thumbnails; the same picture comes in 800 px. */
export const larger = (url: string | null) => url?.replace(/^(https:\/\/ichef\.bbci\.co\.uk\/ace\/standard\/)240\//, '$1800/') ?? null

function shorten(text: string): string {
  if (text.length <= SUMMARY_CHARS) return text
  const cut = text.slice(0, SUMMARY_CHARS)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), SUMMARY_CHARS - 40)).replace(/[\s,;:.]+$/, '')}…`
}

export function parseFeed(xml: string, source: string): Story[] {
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? []
  const stories: Story[] = []
  for (const block of blocks) {
    const title = plain(tag(block, ['title']))
    const link = linkOf(block)
    if (!title || !link) continue
    const when = Date.parse(plain(tag(block, ['pubDate', 'published', 'updated', 'dc:date'])))
    stories.push({
      title, link, source,
      published: Number.isFinite(when) ? new Date(when).toISOString() : null,
      summary: shorten(plain(tag(block, ['description', 'summary', 'content']))),
      image: larger(imageOf(block)),
    })
  }
  return stories
}

/** Newest first, each story once, at most PER_TOPIC. */
export function merge(lists: Story[][]): Story[] {
  const seen = new Set<string>()
  return lists.flat()
    .sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
    .filter((s) => { const key = s.link.split(/[?#]/)[0]!; if (seen.has(key)) return false; seen.add(key); return true })
    .slice(0, PER_TOPIC)
}

// ---------- the function ----------
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' }

export function createHandler(fetch: typeof globalThis.fetch = globalThis.fetch, now = () => Date.now()) {
  const cache = new Map<Topic, { at: number; body: string }>()
  const read = async ({ source, url }: { source: string; url: string }) => {
    const response = await fetch(url, { headers: { 'User-Agent': 'LifeDashboard/1.0 (personal RSS reader)' }, signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`${source}: ${response.status}`)
    return parseFeed(await response.text(), source)
  }
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS })
    const topic = new URL(request.url).searchParams.get('topic') ?? 'world'
    if (!Object.hasOwn(TOPICS, topic)) return new Response(JSON.stringify({ error: 'Unknown topic.' }), { status: 400, headers: CORS })
    let hit = cache.get(topic as Topic)
    if (!hit || now() - hit.at > CACHE_MS) {
      const feeds = TOPICS[topic as Topic]
      const results = await Promise.allSettled(feeds.map(read))
      const failed = feeds.filter((_, i) => results[i]!.status === 'rejected').map((f) => f.source)
      const stories = merge(results.map((r) => (r.status === 'fulfilled' ? r.value : [])))
      hit = { at: now(), body: JSON.stringify({ topic, stories, failed }) }
      if (failed.length < feeds.length) cache.set(topic as Topic, hit)
    }
    return new Response(hit.body, { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=600' } })
  }
}

const deno = (globalThis as { Deno?: { serve(h: (r: Request) => Promise<Response>): void } }).Deno
if (deno) deno.serve(createHandler())
