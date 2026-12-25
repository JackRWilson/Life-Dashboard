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

/**
 * Which card this is, in words that stay the same while the app runs: its page, its kind and its title (not its
 * place in the list, which shifts as cards come and go). Cards alike in all of that are told apart by order.
 */
function identity(el: Element) {
  const head = el.querySelector('h1, h2, h3, h4, header, time, b, strong')
  // Numbers left out: a count going up (1/4 → 2/4) is still the same card.
  const label = (head?.textContent ?? el.textContent ?? '').replace(/\d+/g, '#').trim().slice(0, 40)
  return `${location.pathname}|${el.className}|${label}`
}

// Shared by every run (the layers change, so a new run starts): which cards are tagged, and the decoration each
// card was given today, so it keeps it until the page is reloaded or the day changes.
const ids = new WeakMap<Element, number>()
const tagged = new Set<Element>()
const chosen = new Map<string, number>()
let nextId = 1, running = 0, readyAt = 0
const FADE_IN = 900, FADE_OUT = 600

const keyframes = () => {
  if (document.getElementById('orbit-card-weather-keys')) return
  const st = document.createElement('style')
  st.id = 'orbit-card-weather-keys'
  st.textContent = '@keyframes wx-in { from { opacity: 0; } } @keyframes wx-out { to { opacity: 0; } }'
  document.head.append(st)
}

export function decorateCards(look: CardLook) {
  keyframes()
  running++
  const sheet = document.createElement('style')
  sheet.className = 'orbit-card-weather'
  document.head.append(sheet)
  const rules = new Map<number, { key: string; css: string }>()
  /** Cards that were static before we made them relative, so the art sits on them. */
  const lifted = new WeakSet<Element>()
  let timer = 0, stopped = false
  const sizes = new ResizeObserver(() => schedule())
  const fade = look.still ? '' : ` animation: wx-in ${FADE_IN}ms ease-out both;`

  function scan() {
    timer = 0
    if (stopped) return
    const found = [...document.querySelectorAll(SELECTOR)].filter((el) => !el.parentElement?.closest(SELECTOR))
    const seen = new Set<number>(), count = new Map<string, number>(), day = new Date().toDateString()
    let before = -1
    for (const el of found) {
      const rect = el.getBoundingClientRect()
      if (rect.width < 60 || rect.height < 30) continue
      let id = ids.get(el)
      if (!id) { id = nextId++; ids.set(el, id) }
      if (el.getAttribute('data-wx') !== String(id)) el.setAttribute('data-wx', String(id))
      tagged.add(el)
      sizes.observe(el)
      seen.add(id)
      const who = identity(el), nth = (count.get(who) ?? 0) + 1
      count.set(who, nth)
      const seed = hash(`${who}|${nth}`), pickKey = `${day}|${look.holiday}|${who}|${nth}`
      const cs = getComputedStyle(el)
      const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible'
      const up = clips ? 0 : Math.max(0, Math.min(MAX_UP, Math.floor(roomAbove(el, rect))))
      const frame: Frame = { w: Math.round(rect.width), h: Math.round(rect.height), ox: clips ? 0 : SIDE, oy: up, r: parseFloat(cs.borderTopLeftRadius) || 0, still: look.still, hosted: !!el.closest('[data-hosted]') }
      const key = `${frame.w}|${Math.min(frame.h, DEPTH)}|${frame.oy}|${frame.ox}|${frame.r}|${seed}|${chosen.get(pickKey)}`
      if (rules.get(id)?.key === key) { before = chosen.get(pickKey) ?? -1; continue }
      const height = frame.oy + Math.min(frame.h, DEPTH)
      const weather = svgUrl(frame, height, weatherArt(frame, seeded(seed), look.weather, look.heavy))
      const deco = look.holiday ? holidayArt(frame, seeded(seed ^ 0x9e3779b9), look.holiday, before, chosen.get(pickKey)) : { art: '', piece: -1 }
      if (look.holiday) chosen.set(pickKey, deco.piece)
      const holiday = svgUrl(frame, height, deco.art)
      const sel = `[data-wx="${id}"]`, box = `content: ''; position: absolute; pointer-events: none; left: ${-frame.ox}px; top: ${-frame.oy}px; width: ${frame.w + frame.ox * 2}px; height: ${height}px; background-repeat: no-repeat;${fade}`
      if (cs.position === 'static') lifted.add(el)
      let css = lifted.has(el) ? `${sel} { position: relative; }\n` : ''
      if (weather) css += `${sel}::before { ${box} z-index: 5; background-image: ${weather}; filter: drop-shadow(0 1px 1px rgb(40 60 90 / 0.2)); }\n`
      if (holiday) css += `${sel}::after { ${box} z-index: 6; background-image: ${holiday}; filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.2)); }\n`
      rules.set(id, { key: `${frame.w}|${Math.min(frame.h, DEPTH)}|${frame.oy}|${frame.ox}|${frame.r}|${seed}|${chosen.get(pickKey)}`, css })
      before = deco.piece
    }
    for (const id of rules.keys()) if (!seen.has(id)) rules.delete(id)
    for (const el of tagged) if (!el.isConnected) { tagged.delete(el); sizes.unobserve(el) }
    const text = [...rules.values()].map((r) => r.css).join('')
    if (sheet.textContent !== text) sheet.textContent = text
  }

  function schedule() { if (!timer && !stopped) timer = window.setTimeout(scan, Math.max(160, readyAt - Date.now())) }
  const changes = new MutationObserver(schedule)
  changes.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', schedule)
  // Cards slide in when a page opens: measure them again once they've landed.
  document.addEventListener('animationend', schedule, true)
  if (Date.now() < readyAt) schedule(); else scan()

  return () => {
    stopped = true; running--
    clearTimeout(timer); changes.disconnect(); sizes.disconnect()
    window.removeEventListener('resize', schedule); document.removeEventListener('animationend', schedule, true)
    // The old look fades out before the new one fades in.
    const out = look.still ? 0 : FADE_OUT
    if (out) sheet.textContent += `[data-wx]::before, [data-wx]::after { animation: wx-out ${out}ms ease-in forwards !important; }`
    readyAt = Date.now() + out
    setTimeout(() => {
      sheet.remove()
      if (!running) for (const el of tagged) el.removeAttribute('data-wx')
    }, out)
  }
}
