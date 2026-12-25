/**
 * Puts the weather and holiday art on every card: Orbit's own and those of the apps it hosts (Tally's days,
 * Tempo's panels, Plateful's cards). Cards are found as pages change; each gets a number, and one stylesheet
 * draws its art in ::before (weather) and ::after (holiday), sized to it. The art may reach above a card only
 * as far as nothing would clip it, so it's never cut off at the top of a scrolling page.
 */
import type { HolidayId } from '@/core/holidays'
import { hash, holidayArt, seeded, svgUrl, weatherArt, type CardWeather, type Frame } from './cardart'

export interface CardLook { weather: CardWeather; heavy: boolean; holiday: HolidayId | null; still: boolean }

const SELECTOR = [
  '.card', '.home-kpi', '.hero',
  "[data-hosted='tally'] section.day",
  "[data-hosted='tempo'] .panel",
].join(', ')
const MAX_UP = 14, SIDE = 8, DEPTH = 72

/**
 * How much room there is above an element before something clips or covers it: its scroll container (or the
 * page), and anything drawn just above it that isn't one of its own containers, like a sticky top bar.
 */
function roomAbove(el: Element, rect: DOMRect): number {
  let room = clipRoom(el, rect.top)
  for (const x of [rect.left + 24, rect.left + rect.width / 2, rect.right - 24]) {
    for (let up = 1; up <= Math.min(room, MAX_UP); up += 2) {
      const y = rect.top - up
      if (y < 0 || y > window.innerHeight) break
      const hit = document.elementFromPoint(x, y)
      if (hit && !hit.contains(el)) { room = Math.min(room, up - 1); break }
    }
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

export function decorateCards(look: CardLook) {
  const sheet = document.createElement('style')
  sheet.id = 'orbit-card-weather'
  document.head.append(sheet)
  const ids = new WeakMap<Element, number>()
  const rules = new Map<number, { key: string; css: string; piece: number }>()
  /** Cards that were static before we made them relative, so the art sits on them. */
  const lifted = new WeakSet<Element>()
  const tagged = new Set<Element>()
  let next = 1, timer = 0
  const sizes = new ResizeObserver(() => schedule())

  function scan() {
    timer = 0
    const found = [...document.querySelectorAll(SELECTOR)].filter((el) => !el.parentElement?.closest(SELECTOR))
    const seen = new Set<number>()
    let before = -1
    found.forEach((el, index) => {
      const rect = el.getBoundingClientRect()
      if (rect.width < 60 || rect.height < 30) return
      let id = ids.get(el)
      if (!id) { id = next++; ids.set(el, id); el.setAttribute('data-wx', String(id)); tagged.add(el); sizes.observe(el) }
      seen.add(id)
      const cs = getComputedStyle(el)
      const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible'
      const up = clips ? 0 : Math.max(0, Math.min(MAX_UP, Math.floor(roomAbove(el, rect))))
      const frame: Frame = { w: Math.round(rect.width), h: Math.round(rect.height), ox: clips ? 0 : SIDE, oy: up, r: parseFloat(cs.borderTopLeftRadius) || 0, still: look.still, hosted: !!el.closest('[data-hosted]') }
      const seed = hash(`${location.pathname}|${index}|${el.className}`)
      const key = `${frame.w}|${Math.min(frame.h, DEPTH)}|${frame.oy}|${frame.ox}|${frame.r}|${seed}|${look.weather}|${look.heavy}|${look.holiday}|${look.still}`
      const known = rules.get(id)
      if (known?.key === `${key}|${before}`) { before = known.piece; return }
      const height = frame.oy + Math.min(frame.h, DEPTH)
      const weather = svgUrl(frame, height, weatherArt(frame, seeded(seed), look.weather, look.heavy))
      const deco = look.holiday ? holidayArt(frame, seeded(seed ^ 0x9e3779b9), look.holiday, before) : { art: '', piece: -1 }
      const holiday = svgUrl(frame, height, deco.art)
      const sel = `[data-wx="${id}"]`, box = `content: ''; position: absolute; pointer-events: none; left: ${-frame.ox}px; top: ${-frame.oy}px; width: ${frame.w + frame.ox * 2}px; height: ${height}px; background-repeat: no-repeat;`
      if (cs.position === 'static') lifted.add(el)
      let css = lifted.has(el) ? `${sel} { position: relative; }\n` : ''
      if (weather) css += `${sel}::before { ${box} z-index: 5; background-image: ${weather}; filter: drop-shadow(0 1px 1px rgb(40 60 90 / 0.2)); }\n`
      if (holiday) css += `${sel}::after { ${box} z-index: 6; background-image: ${holiday}; filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.2)); }\n`
      rules.set(id, { key: `${key}|${before}`, css, piece: deco.piece })
      before = deco.piece
    })
    for (const id of rules.keys()) if (!seen.has(id)) rules.delete(id)
    for (const el of tagged) if (!el.isConnected) { tagged.delete(el); sizes.unobserve(el) }
    const text = [...rules.values()].map((r) => r.css).join('')
    if (sheet.textContent !== text) sheet.textContent = text
  }

  function schedule() { if (!timer) timer = window.setTimeout(scan, 160) }
  const changes = new MutationObserver(schedule)
  changes.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', schedule)
  scan()

  return () => {
    clearTimeout(timer); changes.disconnect(); sizes.disconnect(); window.removeEventListener('resize', schedule)
    sheet.remove()
    for (const el of tagged) el.removeAttribute('data-wx')
  }
}
