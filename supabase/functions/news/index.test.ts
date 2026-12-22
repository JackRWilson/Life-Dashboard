import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createHandler, larger, merge, parseFeed, plain, safeUrl, TOPICS } from './index.ts'

const rss = `<rss><channel><title>Feed</title>
<item><title><![CDATA[Chips &amp; rules]]></title><link>https://example.com/a?at_medium=RSS</link>
<description><![CDATA[<p>First <b>line</b>&#8217;s text.</p><script>alert(1)</script>]]></description>
<pubDate>Mon, 21 Dec 2026 20:37:01 GMT</pubDate><media:thumbnail width="240" url="https://img.example.com/a.jpg"/></item>
<item><title>No link</title></item>
<item><title>Bad link</title><link>javascript:alert(1)</link></item>
<item><title>Old</title><link><![CDATA[https://example.com/b]]></link><pubDate>Sun, 20 Dec 2026 10:00:00 GMT</pubDate>
<enclosure url="http://img.example.com/b.jpg" type="image/jpeg"/></item>
</channel></rss>`
const atom = `<feed><entry><title type="html"><![CDATA[Atom story]]></title>
<link rel="replies" href="https://example.com/c#comments"/><link rel="alternate" type="text/html" href="https://example.com/c"/>
<published>2026-12-21T18:05:26-05:00</published><summary type="html"><![CDATA[${'word '.repeat(200)}]]></summary>
<content type="html"><![CDATA[<figure><img src="https://img.example.com/c.jpg"></figure>]]></content></entry></feed>`

describe('feeds', () => {
  it('read RSS: plain text, safe links, dates and pictures', () => {
    const [a, b, ...rest] = parseFeed(rss, 'Example')
    expect(rest).toEqual([])
    expect(a).toEqual({ title: 'Chips & rules', link: 'https://example.com/a?at_medium=RSS', source: 'Example', published: '2026-12-21T20:37:01.000Z', summary: 'First line ’s text.', image: 'https://img.example.com/a.jpg' })
    expect(b).toMatchObject({ link: 'https://example.com/b', image: null, summary: '' })
  })
  it('read Atom: the article link, a shortened summary and the picture in its content', () => {
    const [c] = parseFeed(atom, 'Atom')
    expect(c!.link).toBe('https://example.com/c')
    expect(c!.published).toBe('2026-12-21T23:05:26.000Z')
    expect(c!.summary.length).toBeLessThanOrEqual(601)
    expect(c!.summary.endsWith('word…')).toBe(true)
    expect(c!.image).toBe('https://img.example.com/c.jpg')
  })
  it('only allow web addresses', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('data:text/html,x')).toBeNull()
    expect(larger('https://ichef.bbci.co.uk/ace/standard/240/a/b.jpg')).toBe('https://ichef.bbci.co.uk/ace/standard/800/a/b.jpg')
    expect(larger('https://x.com/240/b.jpg')).toBe('https://x.com/240/b.jpg')
    expect(safeUrl('http://x.com/i.jpg', true)).toBeNull()
    expect(plain('a &lt;b&gt;bold&lt;/b&gt; &amp;amp; c')).toBe('a bold & c')
  })
  it('merge newest first without repeats', () => {
    const s = (link: string, published: string | null) => ({ title: link, link, source: 'x', published, summary: '', image: null })
    expect(merge([[s('https://a/1', '2026-12-20T00:00:00Z'), s('https://a/2?x', '2026-12-21T00:00:00Z')], [s('https://a/2', '2026-12-19T00:00:00Z'), s('https://a/3', null)]]).map((x) => x.link))
      .toEqual(['https://a/2?x', 'https://a/1', 'https://a/3'])
  })
  it('read the real feeds saved from each source', () => {
    const dir = process.env.FEEDS_DIR
    if (!dir) return
    for (const [name, source] of [['bbcworld', 'BBC News'], ['npr', 'NPR'], ['ars', 'Ars Technica'], ['verge', 'The Verge'], ['spacecom', 'Space.com'], ['nasa', 'NASA'], ['espn', 'ESPN'], ['bbcsport', 'BBC Sport']] as const) {
      const stories = parseFeed(readFileSync(`${dir}/${name}.xml`, 'utf8'), source)
      console.log(name, stories.length, 'stories,', stories.filter((s) => s.image).length, 'pictures,', stories.filter((s) => s.summary).length, 'summaries,', stories.filter((s) => s.published).length, 'dates')
      expect(stories.length).toBeGreaterThan(5)
      expect(stories.every((s) => s.title && s.link.startsWith('http') && !/[<>]/.test(s.title + s.summary))).toBe(true)
    }
  })
})

describe('handler', () => {
  it('only reads its own feeds, keeps going when one fails, and caches', async () => {
    const asked: string[] = []
    const fetch = (async (url: string) => { asked.push(url); return url.includes('npr') ? new Response('', { status: 500 }) : new Response(rss) }) as typeof globalThis.fetch
    const handle = createHandler(fetch)
    const body = await (await handle(new Request('https://f/news?topic=world'))).json()
    expect(asked).toEqual(TOPICS.world.map((f) => f.url))
    expect(body.failed).toEqual(['NPR'])
    expect(body.stories.map((s: { source: string }) => s.source)).toEqual(['BBC News', 'BBC News'])
    await handle(new Request('https://f/news?topic=world'))
    expect(asked).toHaveLength(2)
    expect((await handle(new Request('https://f/news?topic=https://evil.example'))).status).toBe(400)
    expect((await handle(new Request('https://f/news?topic=constructor'))).status).toBe(400)
  })
})
