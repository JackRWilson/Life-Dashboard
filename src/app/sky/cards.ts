/**
 * Puts the weather and holiday art on every card: Orbit's own and those of the apps it hosts (Tally's days and its
 * phone list, Tempo's panels, Plateful's cards). One stylesheet draws each card's art in ::before (weather) and
 * ::after (holiday), sized to it. The art may reach above a card only as far as nothing would clip it.
 *
 * What a card shows stays put: it's chosen by the card's page, kind and place (never its text, which changes as
 * you tick things off), kept for the day (across reloads too), and only redrawn when the card really changes size.
 * When the look changes, only the layer that changed fades out and the new one fades in.
 */
import type { HolidayId } from '@/core/holidays'
import { bare, hash, holidayArt, seeded, svgUrl, weatherArt, type CardWeather, type Frame } from './cardart'

export interface CardLook { weather: CardWeather; heavy: boolean; holiday: HolidayId | null; still: boolean }

const SELECTOR = [
  '.card', '.home-kpi', '.hero',
  "[data-hosted='tally'] section.day",
  "[data-hosted='mobile'] ul.list",
  "[data-hosted='tempo'] .panel",
].join(', ')
const MAX_UP = 14, SIDE = 8, DEPTH = 72
const FADE_IN = 900, FADE_OUT = 600

interface Blocker { el: Element; r: DOMRect }

/**
 * What can cover the space above a card: the bars that stay put (sticky or fixed, like a top bar or Tally's day
 * names) and the other cards. Worked out from where things are, not by looking at the screen, so it gives the same
 * answer while a page is still sliding in (when the screen shows a picture of it) as after.
 */
function blockersNow(found: Element[]): { bars: Blocker[]; others: Blocker[] } {
  const out: Blocker[] = [], cardSet = new Set(found)
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      const el = n as Element
      if (cardSet.has(el) || el instanceof SVGElement || el.matches('script, style, canvas, template')) return NodeFilter.FILTER_REJECT
      const cs = getComputedStyle(el)
      if (cs.display === 'none') return NodeFilter.FILTER_REJECT
      return (cs.position === 'sticky' || cs.position === 'fixed') && cs.pointerEvents !== 'none' && cs.visibility !== 'hidden' ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    },
  })
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const r = (n as Element).getBoundingClientRect(); if (r.width && r.height) out.push({ el: n as Element, r }) }
  return { bars: out, others: found.map((el) => ({ el, r: el.getBoundingClientRect() })) }
}

/** How much room there is above a card before one of these covers it (starting from `room`). */
function roomAbove(el: Element, rect: DOMRect, blockers: Blocker[], room = Infinity): number {
  for (const { el: b, r } of blockers) {
    if (r.top >= rect.top || r.right <= rect.left + 8 || r.left >= rect.right - 8) continue
    if (b === el || b.contains(el) || el.contains(b)) continue
    room = Math.min(room, Math.max(0, rect.top - r.bottom))
  }
  return room
}

function clipRoom(el: Element, top: number): number {
  for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
    const cs = getComputedStyle(a)
    if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') {
      return top - a.getBoundingClientRect().top - a.clientTop + a.scrollTop
    }
  }
  return top + window.scrollY
}

/** Still sliding or rising into place (it, or what it's in): its art comes in with it rather than fading in. */
function moving(el: Element) {
  for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
    for (const an of a.getAnimations()) {
      if (an.playState === 'running' && Number.isFinite(an.effect?.getTiming().iterations ?? Infinity)) return true
    }
  }
  return false
}

/** The kind of card: its page, the app it's in, and its tag and first class. Its place among its kind is added. */
const isPageSlide = (an: Animation) => (an.effect as KeyframeEffect | null)?.pseudoElement?.startsWith('::view-transition') ?? false

/**
 * Measures the page as it will be once what's rising or sliding in has landed: those animations are wound to
 * their end for the moment, then put back, all before anything is painted. So a card's art is drawn for where it
 * lands, as it appears, and comes in with it.
 */
function landed<T>(measure: () => T): T {
  const wound: [Animation, CSSNumberish | null][] = []
  for (const an of document.getAnimations()) {
    const end = Number(an.effect?.getComputedTiming().endTime)
    if (an.playState !== 'running' || !Number.isFinite(end) || isPageSlide(an)) continue
    wound.push([an, an.currentTime])
    an.currentTime = end
  }
  try { return measure() } finally { for (const [an, t] of wound) an.currentTime = t }
}

const kindOf = (el: Element) => `${location.pathname}|${el.closest('[data-hosted]')?.getAttribute('data-hosted') ?? ''}|${el.tagName}.${el.classList[0] ?? ''}`

/** The decoration each card was given today, kept across reloads until the day changes. */
const PICKS = 'life.cardDecor4'
let picks: { day: string; map: Record<string, number> } | null = null
function pickFor(key: string): number | undefined {
  const day = new Date().toDateString()
  if (picks?.day !== day) {
    try { picks = JSON.parse(localStorage.getItem(PICKS) ?? 'null') } catch { picks = null }
    if (picks?.day !== day) picks = { day, map: {} }
  }
  return picks.map[key]
}
function keepPick(key: string, piece: number) {
  if (!picks) return
  picks.map[key] = piece
  try { localStorage.setItem(PICKS, JSON.stringify(picks)) } catch { /* full or blocked: kept for this visit */ }
}

interface Card {
  id: number
  /** Its kind and place: what its art and decoration are chosen by. */
  key: string
  /** What its art was drawn for: the card's size and room, and each layer's look. */
  drawn?: Frame
  weather?: string
  holiday?: string
  css: string
  /** Until when its rule carries the fade-in; after that the fade is left out, so showing it again doesn't replay it. */
  fadeUntil?: number
}

const cards = new WeakMap<Element, Card>()
const tagged = new Set<Element>()
/** When each card's art for a layer was first shown: it fades in once, never again for the same look. */
const shownAt = new Map<string, number>()
/**
 * The room the bars that stay put left above each card where it first showed. Kept, so the card's art doesn't
 * change as it scrolls under a bar, or as things above it load and move it next to one; covering it is fine.
 */
const barRoom = new Map<string, number>()
let nextId = 1
let look: CardLook | null = null
let pending: CardLook | null = null
let fading = 0, timer = 0
let sheet: HTMLStyleElement | null = null, outSheet: HTMLStyleElement | null = null
let changes: MutationObserver | null = null, sizes: ResizeObserver | null = null, soon = 0

const weatherKey = (l: CardLook | null) => (l?.weather ? `${l.weather}|${l.heavy}` : '')
const holidayKey = (l: CardLook | null) => l?.holiday ?? ''

/** Shows this look on the cards, or none. Only a layer that changes fades out and back in. */
export function setCardLook(next: CardLook | null) {
  if (next && !next.weather && !next.holiday) next = null
  const showing = fading ? pending : look
  if (same(showing, next)) return
  pending = next
  const was = look, still = next?.still ?? was?.still ?? true
  const wOut = !!weatherKey(was) && weatherKey(was) !== weatherKey(next)
  const hOut = !!holidayKey(was) && holidayKey(was) !== holidayKey(next)
  clearTimeout(fading)
  if (still || !(wOut || hOut)) { fading = 0; apply(next); return }
  ensureSheets()
  outSheet!.textContent =
    (wOut ? `[data-wx]::before { animation: wx-out ${FADE_OUT}ms ease-in forwards !important; }` : '') +
    (hOut ? `[data-wx]::after { animation: wx-out ${FADE_OUT}ms ease-in forwards !important; }` : '')
  fading = window.setTimeout(() => { fading = 0; apply(pending) }, FADE_OUT)
}

const same = (a: CardLook | null, b: CardLook | null) =>
  weatherKey(a) === weatherKey(b) && holidayKey(a) === holidayKey(b) && (!a || !b || a.still === b.still)

function ensureSheets() {
  if (sheet) return
  const keys = document.createElement('style')
  keys.textContent = '@keyframes wx-in { from { opacity: 0; } } @keyframes wx-out { to { opacity: 0; } }'
  sheet = document.createElement('style'); outSheet = document.createElement('style')
  document.head.append(keys, sheet, outSheet)
}

function apply(next: CardLook | null) {
  const was = look
  look = next
  if (outSheet) outSheet.textContent = ''
  for (const k of [...shownAt.keys()]) {
    if (k.startsWith('w|') && weatherKey(was) !== weatherKey(next)) shownAt.delete(k)
    if (k.startsWith('h|') && holidayKey(was) !== holidayKey(next)) shownAt.delete(k)
  }
  if (!next) { stop(); return }
  ensureSheets()
  if (!changes) {
    changes = new MutationObserver(schedule)
    changes.observe(document.body, { childList: true, subtree: true })
    sizes = new ResizeObserver(schedule)
    window.addEventListener('resize', schedule)
    // Cards slide in when a page opens: drawn once they've landed.
    document.addEventListener('animationend', schedule, true)
    document.addEventListener('transitionend', schedule, true)
  }
  scan()
}

function stop() {
  clearTimeout(timer); timer = 0; cancelAnimationFrame(soon); soon = 0
  changes?.disconnect(); sizes?.disconnect(); changes = sizes = null
  window.removeEventListener('resize', schedule)
  document.removeEventListener('animationend', schedule, true)
  document.removeEventListener('transitionend', schedule, true)
  if (sheet) sheet.textContent = ''
  for (const el of tagged) { el.removeAttribute('data-wx'); el.removeAttribute('data-wx-lift'); const c = cards.get(el); if (c) { c.css = ''; c.drawn = undefined } }
  tagged.clear()
}

const cardsNow = () => [...document.querySelectorAll(SELECTOR)].filter((el) => !el.parentElement?.closest(SELECTOR))

/** Looked at again shortly; a card that has just appeared gets its art before the next frame, so it comes in with it. */
function schedule() {
  if (!look) return
  if (!timer) timer = window.setTimeout(scan, 160)
  if (!soon) soon = requestAnimationFrame(() => { soon = 0; if (look && cardsNow().some((el) => !cards.has(el))) scan() })
}

/** Redrawn only when the card has really changed: a few pixels' growth just stretches the art a little. */
function changed(a: Frame | undefined, b: Frame) {
  if (!a) return true
  if (a.ox !== b.ox || a.oy !== b.oy || a.r !== b.r || a.still !== b.still || a.hosted !== b.hosted) return true
  return Math.abs(a.w - b.w) > Math.max(6, a.w * 0.04) || Math.abs(Math.min(a.h, DEPTH) - Math.min(b.h, DEPTH)) > 6
}

function scan() {
  clearTimeout(timer); timer = 0
  if (!look || !sheet) return
  const found = cardsNow()
  // Places already held by cards on screen; a new card takes the first free place of its kind.
  const taken = new Set<string>()
  for (const el of found) { const c = cards.get(el); if (c) taken.add(c.key) }
  for (const el of found) {
    if (cards.has(el)) continue
    const kind = kindOf(el)
    let nth = 1
    while (taken.has(`${kind}|${nth}`)) nth++
    cards.set(el, { id: nextId++, key: `${kind}|${nth}`, css: '' })
    taken.add(`${kind}|${nth}`)
  }
  const sliding = document.getAnimations().some(isPageSlide)
  const entering = new Set(found.filter((el) => sliding || moving(el)))
  const still = look.still
  const measured = landed(() => { const blockers = blockersNow(found); return found.map((el) => {
    const rect = el.getBoundingClientRect()
    if (rect.width < 60 || rect.height < 30) return null
    const cs = getComputedStyle(el)
    const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible'
    const key = cards.get(el)!.key
    if (!clips && !barRoom.has(key)) barRoom.set(key, roomAbove(el, rect, blockers.bars))
    const room = clips ? 0 : Math.min(roomAbove(el, rect, blockers.others, clipRoom(el, rect.top)), barRoom.get(key)!)
    const up = Math.max(0, Math.min(MAX_UP, Math.floor(room)))
    const frame: Frame = { w: Math.round(rect.width), h: Math.round(rect.height), ox: clips ? 0 : SIDE, oy: up, r: parseFloat(cs.borderTopLeftRadius) || 0, still, hosted: !!el.closest('[data-hosted]') }
    return { frame, lift: cs.position === 'static' }
  }) })
  const now = Date.now(), wKey = weatherKey(look), hKey = holidayKey(look)
  // The pieces on the last few cards that have one, so neighbours differ.
  const recent: number[] = []
  const near = (piece: number) => { if (look!.holiday && piece === bare(look!.holiday)) return; recent.push(piece); if (recent.length > 3) recent.shift() }
  let css = ''
  found.forEach((el, i) => {
    const m = measured[i], card = cards.get(el)!
    if (!m) return
    if (el.getAttribute('data-wx') !== String(card.id)) el.setAttribute('data-wx', String(card.id))
    tagged.add(el)
    sizes?.observe(el)
    const pick = hKey ? pickFor(`${hKey}|${card.key}`) : undefined
    const { frame } = m
    if (!changed(card.drawn, frame) && card.weather === wKey && card.holiday === hKey && card.css) {
      if (card.fadeUntil && now > card.fadeUntil) { card.css = card.css.replace(/ animation: wx-in [^;]*;/g, ''); card.fadeUntil = 0 }
      css += card.css
      if (pick !== undefined) near(pick)
      return
    }
    if (changed(card.drawn, frame)) card.drawn = frame
    const f = card.drawn!
    const seed = hash(card.key), height = f.oy + Math.min(f.h, DEPTH)
    const weather = svgUrl(f, height, weatherArt(f, seeded(seed), look!.weather, look!.heavy))
    let holiday = ''
    if (look!.holiday) {
      const deco = holidayArt(f, seeded(seed ^ 0x9e3779b9), look!.holiday, [...recent], pick)
      if (pick === undefined) keepPick(`${hKey}|${card.key}`, deco.piece)
      near(pick ?? deco.piece)
      holiday = svgUrl(f, height, deco.art)
    }
    card.weather = wKey; card.holiday = hKey
    const sel = `[data-wx="${card.id}"]`
    const box = `content: ''; position: absolute; pointer-events: none; left: ${-f.ox}px; right: ${-f.ox}px; top: ${-f.oy}px; height: ${height}px; background-size: 100% 100%; background-repeat: no-repeat;`
    // Fades in when the look changes; a card that's coming in (a new page, a card added) brings its art with it.
    const fade = (layer: string) => {
      const k = `${layer}|${card.key}`, at = shownAt.get(k) ?? (entering.has(el) ? 0 : now)
      shownAt.set(k, at)
      if (still || now - at >= FADE_IN + 200) return ''
      card.fadeUntil = Math.max(card.fadeUntil ?? 0, at + FADE_IN + 200)
      return ` animation: wx-in ${FADE_IN}ms ease-out both;`
    }
    let rule = m.lift || el.hasAttribute('data-wx-lift') ? `${sel} { position: relative; }\n` : ''
    if (rule) el.setAttribute('data-wx-lift', '')
    if (weather) rule += `${sel}::before { ${box} z-index: 2; background-image: ${weather}; filter: drop-shadow(0 1px 1px rgb(40 60 90 / 0.2));${fade('w')} }\n`
    if (holiday) rule += `${sel}::after { ${box} z-index: 3; background-image: ${holiday}; filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.2));${fade('h')} }\n`
    card.css = rule
    css += rule
  })
  for (const el of tagged) if (!el.isConnected) { tagged.delete(el); sizes?.unobserve(el) }
  if (sheet.textContent !== css) sheet.textContent = css
}
