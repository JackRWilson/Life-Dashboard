/**
 * The art drawn on one card, as an SVG sized to that card: what the weather left on it (snow dusting its top and
 * sliding down its sides, icicles, rain beads and drips, a fog haze) and, on a holiday, one decoration picked for
 * that card (lights, a garland, a wreath, holly, baubles, a web with a spider, a pumpkin, bunting, eggs…). Each
 * card has its own seed, so no two look alike, and the same card looks the same each time you come back.
 *
 * The frame: the card's top-left corner is at (ox, oy); oy is the room above the card that nothing clips, so
 * things can sit on top of it; on a card that clips its own overflow, ox = oy = 0 and everything stays inside.
 */
import type { HolidayId } from '@/core/holidays'

/** `hosted`: a card in Tally, Tempo or Plateful, whose content starts right at its top, so nothing may hang into it. */
export interface Frame { w: number; h: number; ox: number; oy: number; r: number; still: boolean; hosted?: boolean }
export type CardWeather = 'snow' | 'rain' | 'fog' | null
type Rnd = () => number

const TAU = Math.PI * 2
const f = (n: number) => Math.round(n * 10) / 10
export const seeded = (seed: number): Rnd => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
export const hash = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0 }
const pick = <T,>(rnd: Rnd, list: readonly T[]) => list[Math.floor(rnd() * list.length)]!
const between = (rnd: Rnd, a: number, b: number) => a + rnd() * (b - a)
const wave = (rnd: Rnd) => {
  const ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU], fr = [0.04 + rnd() * 0.03, 0.11 + rnd() * 0.05, 0.25 + rnd() * 0.12]
  return (s: number) => Math.sin(s * fr[0]! + ph[0]!) * 0.5 + Math.sin(s * fr[1]! + ph[1]!) * 0.32 + Math.sin(s * fr[2]! + ph[2]!) * 0.18
}
const anim = (still: boolean, a: string) => (still ? '' : a)
const twinkle = (still: boolean, rnd: Rnd, lo = 0.2, hi = 1) =>
  anim(still, `<animate attributeName="opacity" values="${hi};${lo};${hi}" dur="${f(between(rnd, 1.6, 4))}s" begin="${f(-rnd() * 4)}s" repeatCount="indefinite"/>`)
const sway = (still: boolean, rnd: Rnd, x: number, y: number, deg = 5) =>
  anim(still, `<animateTransform attributeName="transform" type="rotate" values="${-deg} ${f(x)} ${f(y)};${deg} ${f(x)} ${f(y)};${-deg} ${f(x)} ${f(y)}" dur="${f(between(rnd, 2.8, 5))}s" begin="${f(-rnd() * 5)}s" repeatCount="indefinite"/>`)

// ---------- the card's outline, for things that follow its edge ----------

interface Pt { x: number; y: number; nx: number; ny: number; s: number; side: boolean; d: number }
function outline(c: Frame, left: number, right: number): Pt[] {
  const { ox, oy, w } = c, r = Math.min(c.r, w / 2, 24), step = 2.5, pts: Omit<Pt, 's'>[] = []
  for (let d = left; d > 0; d -= step) pts.push({ x: ox, y: oy + r + d, nx: -1, ny: 0, side: true, d })
  const arc = Math.max(2, Math.ceil((r * Math.PI) / 2 / step))
  for (let i = 0; i <= arc; i++) { const a = Math.PI + (i / arc) * (Math.PI / 2); pts.push({ x: ox + r + Math.cos(a) * r, y: oy + r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), side: false, d: 0 }) }
  for (let x = ox + r + step; x < ox + w - r; x += step) pts.push({ x, y: oy, nx: 0, ny: -1, side: false, d: 0 })
  for (let i = 0; i <= arc; i++) { const a = Math.PI * 1.5 + (i / arc) * (Math.PI / 2); pts.push({ x: ox + w - r + Math.cos(a) * r, y: oy + r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), side: false, d: 0 }) }
  for (let d = step; d <= right; d += step) pts.push({ x: ox + w, y: oy + r + d, nx: 1, ny: 0, side: true, d })
  let s = 0
  return pts.map((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1]!.x, p.y - pts[i - 1]!.y); return { ...p, s } })
}
const poly = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z'

// ---------- weather on the card ----------

function snow(c: Frame, rnd: Rnd, heavy: boolean): string {
  const tight = c.oy < 3, style = rnd(), base = (tight ? 0.7 : 1) * (heavy ? between(rnd, 3, 5) : style < 0.45 ? between(rnd, 1.4, 2.4) : between(rnd, 2.4, 4))
  const left = Math.min(c.h * 0.5, between(rnd, 6, 44)), right = Math.min(c.h * 0.5, between(rnd, 6, 44))
  const pts = outline(c, left, right), nz = wave(rnd), lump = wave(rnd)
  const piles = Array.from({ length: rnd() < 0.55 ? 1 + Math.floor(rnd() * 2) : 0 }, () => ({ x: c.ox + between(rnd, 0.08, 0.92) * c.w, a: between(rnd, 2.5, heavy ? 8 : 6), sg: between(rnd, 8, 24) }))
  const outer: [number, number][] = [], inner: [number, number][] = []
  for (const p of pts) {
    let t: number
    if (p.side) { const sideLen = p.x <= c.ox ? left : right; t = base * 0.8 * Math.pow(1 - p.d / sideLen, 1.4) * (1 + 0.35 * nz(p.s)) }
    else {
      t = base * (1 + 0.5 * nz(p.s)) * (p.ny > -0.97 ? 0.8 : 1)
      for (const pl of piles) t += pl.a * Math.exp(-((p.x - pl.x) ** 2) / (2 * pl.sg ** 2))
    }
    t = Math.max(0.4, t)
    const room = p.side ? c.ox - 0.5 : p.ny < -0.97 ? c.oy - 0.5 : Math.min(c.ox, c.oy) - 0.5
    const out = Math.max(0, Math.min(t, room)), droop = p.side ? 0 : Math.max(0, lump(p.s * 1.7)) * 1.6
    const into = Math.min(tight ? 4 : 7, t - out + 1.2 + droop)
    outer.push([p.x + p.nx * out, p.y + p.ny * out]); inner.push([p.x - p.nx * into, p.y - p.ny * into])
  }
  const shape = poly([...outer, ...inner.reverse()])
  let art = `<defs><linearGradient id="s" gradientUnits="userSpaceOnUse" x1="0" y1="${f(c.oy - 8)}" x2="0" y2="${f(c.oy + 8)}"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f3f7fc"/><stop offset="1" stop-color="#d5e1ef"/></linearGradient>
<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f9ff"/><stop offset="1" stop-color="#b6d3f3" stop-opacity=".35"/></linearGradient></defs>
<path d="${shape}" fill="url(#s)"/><polyline points="${outer.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" fill="none" stroke="#fff" stroke-width=".9" stroke-linejoin="round"/>
<polyline points="${inner.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" fill="none" stroke="#8ea4c0" stroke-opacity=".35" stroke-width=".7"/>`
  // Icicles on some cards, in little clusters; a drop forms on the tip of one now and then.
  if (style > 0.55 || heavy) {
    const tops = pts.filter((p) => !p.side && p.ny < -0.97)
    const count = Math.round((c.w / 70) * between(rnd, 0.5, 1.2))
    for (let i = 0; i < count && tops.length; i++) {
      const p = tops[Math.floor(rnd() * tops.length)]!, idx = pts.indexOf(p), y0 = inner[inner.length - 1 - idx]![1] - 0.5
      for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) {
        const x = p.x + k * between(rnd, 2.5, 4), len = between(rnd, 3, k ? 7 : 13) * (tight ? 0.6 : 1), hw = between(rnd, 1, 2.1)
        art += `<path d="M${f(x - hw)} ${f(y0)} Q${f(x - hw * 0.25)} ${f(y0 + len * 0.6)} ${f(x)} ${f(y0 + len)} Q${f(x + hw * 0.25)} ${f(y0 + len * 0.6)} ${f(x + hw)} ${f(y0)}Z" fill="url(#ice)" stroke="#fff" stroke-opacity=".6" stroke-width=".3"/>`
        if (!k && rnd() < 0.45 && !c.still) {
          const d = f(between(rnd, 5, 10)), b = f(-rnd() * 8), tip = y0 + len
          art += `<circle cx="${f(x)}" cy="${f(tip)}" r=".9" fill="#d8ebff"><animate attributeName="cy" values="${f(tip)};${f(tip)};${f(tip + 16)}" keyTimes="0;.85;1" dur="${d}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.5;.93;1" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></circle>`
        }
      }
    }
  }
  // A few glints in the snow.
  for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) {
    const [x, y] = outer[Math.floor(rnd() * outer.length)]!
    art += `<circle cx="${f(x)}" cy="${f(y + 0.8)}" r="${f(between(rnd, 0.5, 0.9))}" fill="#fff">${twinkle(c.still, rnd, 0, 1)}</circle>`
  }
  return art
}

function rain(c: Frame, rnd: Rnd, heavy: boolean): string {
  let art = ''
  const bead = (x: number, y: number, rx: number) => {
    const ry = rx * between(rnd, 0.75, 0.95)
    return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="#e6f0fb" fill-opacity=".38" stroke="#7d93ae" stroke-opacity=".45" stroke-width=".45"/><ellipse cx="${f(x - rx * 0.3)}" cy="${f(y - ry * 0.35)}" rx="${f(rx * 0.32)}" ry="${f(ry * 0.25)}" fill="#fff" opacity=".85"/>`
  }
  const n = Math.round((c.w / (heavy ? 9 : 15)) * between(rnd, 0.7, 1.2))
  for (let i = 0; i < n; i++) {
    const x = c.ox + c.r + rnd() * (c.w - c.r * 2), rx = between(rnd, 0.9, 2.6) * (rnd() < 0.1 ? 1.6 : 1)
    art += bead(x, c.oy - (c.oy > rx ? rx * 0.55 : -rx * 0.6), rx)
  }
  // Drops clinging to the sides, and a few running down them.
  for (const side of [0, 1]) {
    const x = side ? c.ox + c.w : c.ox
    for (let i = 0; i < Math.round(between(rnd, 1, heavy ? 6 : 3)); i++) art += bead(x + (side ? 0.6 : -0.6) * (c.ox > 2 ? 1 : -1.5), c.oy + c.r + rnd() * Math.min(c.h * 0.6, 60), between(rnd, 0.8, 1.8))
    if (!c.still && rnd() < (heavy ? 0.9 : 0.6)) {
      const len = Math.min(c.h - c.r, between(rnd, 40, 90)), d = f(between(rnd, 5, 11)), b = f(-rnd() * 10)
      art += `<g><ellipse cx="${f(x)}" cy="${f(c.oy + c.r)}" rx="1.4" ry="1.9" fill="#e6f0fb" fill-opacity=".5" stroke="#7d93ae" stroke-opacity=".5" stroke-width=".45"/>
<animateTransform attributeName="transform" type="translate" values="0 0;0 ${f(len * 0.25)};0 ${f(len)}" keyTimes="0;.6;1" dur="${d}s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.85;1" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></g>`
    }
  }
  return art
}

function fog(c: Frame, rnd: Rnd): string {
  const r = Math.min(c.r, 20)
  let art = `<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<path d="M${c.ox} ${c.oy + 22} V${c.oy + r} Q${c.ox} ${c.oy} ${c.ox + r} ${c.oy} H${c.ox + c.w - r} Q${c.ox + c.w} ${c.oy} ${c.ox + c.w} ${c.oy + r} V${c.oy + 22}Z" fill="url(#m)">${anim(c.still, `<animate attributeName="opacity" values="1;.6;1" dur="${f(between(rnd, 7, 12))}s" repeatCount="indefinite"/>`)}</path>`
  for (let i = 0; i < Math.round(c.w / 7); i++) art += `<circle cx="${f(c.ox + rnd() * c.w)}" cy="${f(c.oy + 1 + rnd() ** 2 * 12)}" r="${f(between(rnd, 0.3, 0.9))}" fill="#fff" opacity="${f(between(rnd, 0.3, 0.8))}"/>`
  return art
}

// ---------- holiday pieces ----------

/** Swags of wire (or twine, or garland) across the card's top, with points to hang things from. */
/** On a card whose top-left has its title or date in reach (the apps' cards, or none above it), the right part only. */
const crowded = (c: Frame) => c.hosted || c.oy < 3
function swags(c: Frame, rnd: Rnd, span = 1) {
  if (crowded(c)) span = Math.min(span, 0.55)
  const width = c.w * span - 16, x0 = crowded(c) ? c.ox + c.w - width - 10 : c.ox + (c.w - width) / 2, n = Math.max(1, Math.round(width / between(rnd, 90, 150))), sag = between(rnd, 5, 9), y0 = c.oy + 1.5
  const at = (t: number): [number, number] => { const k = t * n, i = Math.min(n - 1, Math.floor(k)), u = k - i; return [x0 + (width * (i + u)) / n, y0 + 4 * sag * u * (1 - u)] }
  const path = Array.from({ length: n }, (_, i) => `M${f(x0 + (width * i) / n)} ${f(y0)} Q${f(x0 + (width * (i + 0.5)) / n)} ${f(y0 + sag * 2)} ${f(x0 + (width * (i + 1)) / n)} ${f(y0)}`).join('')
  const hooks = Array.from({ length: n + 1 }, (_, i) => [x0 + (width * i) / n, y0] as [number, number])
  return { at, path, hooks, n }
}

const GLOW = (id: string, c: string) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
function lights(c: Frame, rnd: Rnd, palettes: string[][], wire = '#2b2b2b'): string {
  const colors = pick(rnd, palettes), sw = swags(c, rnd), per = Math.round(between(rnd, 4, 6)) * sw.n
  const defs = colors.map((col, i) => GLOW(`l${i}`, col)).join('')
  let art = `<path d="${sw.path}" fill="none" stroke="${wire}" stroke-width=".9"/>`
  for (let i = 0; i < per; i++) {
    const [x, y] = sw.at((i + 0.5) / per), k = i % colors.length, col = colors[k]!, tilt = f(between(rnd, -25, 25))
    art += `<g transform="rotate(${tilt} ${f(x)} ${f(y)})"><circle cx="${f(x)}" cy="${f(y + 4.6)}" r="6" fill="url(#l${k})">${rnd() < 0.6 ? twinkle(c.still, rnd, 0.15, 0.9) : ''}</circle>
<rect x="${f(x - 1.1)}" y="${f(y - 0.3)}" width="2.2" height="2.2" rx=".4" fill="${wire}"/><ellipse cx="${f(x)}" cy="${f(y + 4.4)}" rx="1.9" ry="2.9" fill="${col}"/><ellipse cx="${f(x - 0.6)}" cy="${f(y + 3.5)}" rx=".5" ry=".9" fill="#fff" opacity=".7"/></g>`
  }
  return `<defs>${defs}</defs>${art}`
}

function garland(c: Frame, rnd: Rnd): string {
  const sw = swags(c, rnd, between(rnd, 0.6, 1))
  let art = `<path d="${sw.path}" fill="none" stroke="#1d5c2e" stroke-width="5" stroke-linecap="round"/><path d="${sw.path}" fill="none" stroke="#2f8a45" stroke-width="5.6" stroke-dasharray="1 1.7" stroke-linecap="round"/><path d="${sw.path}" fill="none" stroke="#6cbf74" stroke-width="2.6" stroke-dasharray=".6 2.6" opacity=".7"/>`
  for (const [x, y] of sw.hooks) art += bow(x, y + 1, 0.55, '#c8102e')
  for (let i = 0; i < sw.n * 2; i++) {
    const [x, y] = sw.at((i + 0.5) / (sw.n * 2)), col = pick(rnd, ['#d81b36', '#f2c14e', '#e9e9ef', '#2a6fd6'])
    art += `<g><circle cx="${f(x)}" cy="${f(y + 5)}" r="2.2" fill="${col}"/><circle cx="${f(x - 0.7)}" cy="${f(y + 4.3)}" r=".6" fill="#fff" opacity=".8"/>${sway(c.still, rnd, x, y)}</g>`
  }
  return art
}

function tinsel(c: Frame, rnd: Rnd): string {
  const sw = swags(c, rnd, between(rnd, 0.7, 1)), [base, light, dark] = pick(rnd, [['#e6c35c', '#fff3c4', '#a8801f'], ['#cfd5e0', '#ffffff', '#8a93a6'], ['#d81b36', '#ff9aa8', '#8e0b1f'], ['#2f8a45', '#a8e6b4', '#1d5c2e']])
  // A fluffy strand: short shiny threads sticking out all round the swag, dark ones underneath, bright ones on top.
  const steps = Math.round((c.w * 1.1) / 1.4)
  const layer = (col: string, len: number, width: number, n: number) => {
    let d = ''
    for (let i = 0; i < n; i++) {
      const [x, y] = sw.at((i + rnd()) / n), a = rnd() * TAU, l = len * between(rnd, 0.5, 1)
      d += `M${f(x)} ${f(y + 1)}l${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`
    }
    return `<path d="${d}" stroke="${col}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`
  }
  let art = layer(dark, 4.4, 0.9, steps) + layer(base, 4, 0.8, steps) + layer(light, 3, 0.6, Math.round(steps * 0.6))
  for (let i = 0; i < sw.n * 5; i++) {
    const [x, y] = sw.at((i + rnd()) / (sw.n * 5))
    art += `<circle cx="${f(x + between(rnd, -2, 2))}" cy="${f(y + 1 + between(rnd, -2, 2))}" r="${f(between(rnd, 0.5, 0.9))}" fill="#fff">${twinkle(c.still, rnd, 0, 1)}</circle>`
  }
  return art
}

function bow(x: number, y: number, s: number, col: string): string {
  const d = (k: number) => f(k * s)
  return `<g fill="${col}" stroke="rgb(0 0 0 / .2)" stroke-width=".4"><path d="M${f(x)} ${f(y)} C${f(x - 10 * s)} ${f(y - 8 * s)} ${f(x - 13 * s)} ${f(y + 4 * s)} ${f(x)} ${f(y)}Z"/><path d="M${f(x)} ${f(y)} C${f(x + 10 * s)} ${f(y - 8 * s)} ${f(x + 13 * s)} ${f(y + 4 * s)} ${f(x)} ${f(y)}Z"/>
<path d="M${f(x - 1 * s)} ${f(y)} L${f(x - 6 * s)} ${f(y + 11 * s)} L${f(x - 3 * s)} ${f(y + 10 * s)}Z"/><path d="M${f(x + 1 * s)} ${f(y)} L${f(x + 6 * s)} ${f(y + 11 * s)} L${f(x + 3 * s)} ${f(y + 10 * s)}Z"/><circle cx="${f(x)}" cy="${f(y)}" r="${d(2.2)}"/></g>`
}

function wreath(c: Frame, rnd: Rnd): string {
  const R = Math.min(crowded(c) ? 10 : 14, c.w * 0.07 + 6), cx = c.ox + c.w * (crowded(c) && c.w > 40 ? between(rnd, 0.68, 0.8) : between(rnd, 0.42, 0.62)), cy = Math.max(R + 1, c.oy + R * 0.35)
  let art = `<line x1="${f(cx)}" y1="${f(c.oy - Math.min(c.oy, 4))}" x2="${f(cx)}" y2="${f(cy - R)}" stroke="#b0122a" stroke-width="1.4"/>`
  art += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.72)}" fill="none" stroke="#1d5c2e" stroke-width="${f(R * 0.55)}"/>`
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, rr = R * between(rnd, 0.6, 0.85), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr
    art += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(R * 0.22)}" ry="${f(R * 0.09)}" transform="rotate(${f((a * 180) / Math.PI + 70 + between(rnd, -30, 30))} ${f(x)} ${f(y)})" fill="${pick(rnd, ['#2f8a45', '#3d9d52', '#24703a', '#4aa85c'])}"/>`
  }
  for (let i = 0; i < 7; i++) { const a = rnd() * TAU, rr = R * 0.72; art += `<circle cx="${f(cx + Math.cos(a) * rr)}" cy="${f(cy + Math.sin(a) * rr)}" r="${f(R * 0.09)}" fill="#d81b36"/>` }
  art += bow(cx, cy + R * 0.7, R / 16, '#c8102e')
  return `<g>${art}${sway(c.still, rnd, cx, c.oy, 2)}</g>`
}

function holly(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), x = right ? c.ox + c.w - 10 : c.ox + 10, y = Math.max(c.oy + 2, 7), s = between(rnd, 0.8, 1.1)
  const leaf = (a: number) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${a}) scale(${f(s)})" d="M0 0 C3 -2 4 -5 6 -4 C6 -7 9 -8 10 -6 C11 -9 14 -8 14 -6 C16 -7 18 -5 17 -3 C16 -1 12 1 9 1 C6 2 2 2 0 0Z" fill="#1f6d33" stroke="#123f1e" stroke-width=".5"/>`
  return `<g>${leaf(right ? 200 : -20)}${leaf(right ? 150 : 30)}${leaf(right ? 250 : -70)}${[[-1.5, -1.5], [1.5, -1], [0, 1.5]].map(([dx, dy]) => `<circle cx="${f(x + dx! * s)}" cy="${f(y + dy! * s)}" r="${f(2 * s)}" fill="#d81b36"/><circle cx="${f(x + dx! * s - 0.6)}" cy="${f(y + dy! * s - 0.6)}" r=".5" fill="#fff" opacity=".8"/>`).join('')}</g>`
}

function baubles(c: Frame, rnd: Rnd, colors: string[]): string {
  let art = ''
  const n = c.w < 220 || crowded(c) ? 2 : 2 + Math.floor(rnd() * 3)
  for (let i = 0; i < n; i++) {
    const x = c.ox + c.w * (crowded(c) ? between(rnd, 0.66, 0.82) : between(rnd, 0.3, 0.75)) + (i - n / 2) * 14, len = between(rnd, 3, 12), r = between(rnd, 3.5, 5.2), col = pick(rnd, colors), y = c.oy + len
    art += `<g><line x1="${f(x)}" y1="${c.oy}" x2="${f(x)}" y2="${f(y)}" stroke="#b38f3a" stroke-width=".5"/><rect x="${f(x - 1.3)}" y="${f(y - 0.5)}" width="2.6" height="2" rx=".4" fill="#c9a227"/>
<circle cx="${f(x)}" cy="${f(y + 1.5 + r)}" r="${f(r)}" fill="${col}"/><circle cx="${f(x)}" cy="${f(y + 1.5 + r)}" r="${f(r)}" fill="url(#shine)"/>${sway(c.still, rnd, x, c.oy, 7)}</g>`
  }
  return `<defs><radialGradient id="shine" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>${art}`
}

function pennants(c: Frame, rnd: Rnd, colors: string[], twine = '#a7865f'): string {
  const sw = swags(c, rnd), per = Math.round(between(rnd, 3, 5)) * sw.n
  let art = `<path d="${sw.path}" fill="none" stroke="${twine}" stroke-width=".8"/>`
  const off = Math.floor(rnd() * colors.length)
  for (let i = 0; i < per; i++) {
    const t = (i + 0.5) / per, dt = 0.32 / per, [x1, y1] = sw.at(t - dt), [x2, y2] = sw.at(t + dt), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, col = colors[(i + off) % colors.length]!
    art += `<g><path d="M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} L${f(mx)} ${f(my + between(rnd, 8, 10))}Z" fill="${col}" stroke="rgb(0 0 0 / .14)" stroke-width=".5"/><path d="M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} L${f(mx + 1)} ${f(my + 2.5)}Z" fill="#fff" opacity=".2"/>${sway(c.still, rnd, mx, my, 4)}</g>`
  }
  return art
}

function strung(c: Frame, rnd: Rnd, item: (x: number, y: number, i: number) => string, twine = '#a7865f', per = 4): string {
  const sw = swags(c, rnd), n = per * sw.n
  let art = `<path d="${sw.path}" fill="none" stroke="${twine}" stroke-width=".8"/>`
  for (let i = 0; i < n; i++) { const [x, y] = sw.at((i + 0.5) / n); art += `<g>${item(x, y, i)}${sway(c.still, rnd, x, y, 6)}</g>` }
  return art
}

const heartD = (x: number, y: number, s: number) =>
  `M${f(x)} ${f(y + s * 0.3)} C${f(x)} ${f(y)} ${f(x - s * 0.5)} ${f(y)} ${f(x - s * 0.5)} ${f(y + s * 0.3)} C${f(x - s * 0.5)} ${f(y + s * 0.6)} ${f(x)} ${f(y + s * 0.75)} ${f(x)} ${f(y + s)} C${f(x)} ${f(y + s * 0.75)} ${f(x + s * 0.5)} ${f(y + s * 0.6)} ${f(x + s * 0.5)} ${f(y + s * 0.3)} C${f(x + s * 0.5)} ${f(y)} ${f(x)} ${f(y)} ${f(x)} ${f(y + s * 0.3)}Z`
const leafD = (x: number, y: number, s: number) =>
  'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? s * 0.27 : s * 0.55; return `${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}` }).join('L') + 'Z'
const starD = (x: number, y: number, r: number) =>
  'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? r * 0.42 : r; return `${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr)}` }).join('L') + 'Z'
const AUTUMN = ['#b83a1b', '#d8571f', '#e8892a', '#c9a227', '#8f2d14', '#a35a1a']

/** A spot along the top for something to sit on: middle-ish, where a card's header is usually empty. */
/** Which top corner a piece goes in: always the right, as a card's title, date or icon is at its top left. */
const onRight = (_c: Frame, rnd: Rnd) => (rnd(), true)
const seat = (c: Frame, rnd: Rnd) => c.ox + c.w * between(rnd, 0.4, 0.66)
/** Where the base of a thing sitting on the card goes: on the edge if there's room above, else just inside. */
const base = (c: Frame, height: number) => (c.oy >= height * 0.7 ? c.oy + 1 : height * 0.7 + 1)

function pumpkin(c: Frame, rnd: Rnd, lantern: boolean): string {
  const s = between(rnd, 0.85, 1.15), x = seat(c, rnd), y = base(c, 14 * s), w = 9 * s, h = 6.5 * s
  let art = ''
  for (const [dx, sc] of [[-0.55, 0.62], [0.55, 0.62], [-0.25, 0.8], [0.25, 0.8], [0, 0.6]] as const) art += `<ellipse cx="${f(x + dx * w)}" cy="${f(y - h)}" rx="${f(w * sc * 0.62)}" ry="${f(h)}" fill="${lantern ? '#f07b14' : pick(rnd, ['#e8892a', '#d9741d', '#efa04a'])}" stroke="#a24d0b" stroke-width=".5"/>`
  art += `<path d="M${f(x)} ${f(y - h * 1.9)} q${f(1 * s)} ${f(-3 * s)} ${f(3 * s)} ${f(-3.4 * s)}" stroke="#4a6b2a" stroke-width="${f(1.6 * s)}" fill="none" stroke-linecap="round"/>`
  if (lantern) art += `<g fill="#ffd34d">${anim(c.still, `<animate attributeName="opacity" values="1;.55;.9;.6;1" dur="${f(between(rnd, 1.5, 2.6))}s" repeatCount="indefinite"/>`)}<path d="M${f(x - 4 * s)} ${f(y - h * 1.2)} l${f(1.6 * s)} ${f(-2.2 * s)} l${f(1.6 * s)} ${f(2.2 * s)}Z"/><path d="M${f(x + 0.8 * s)} ${f(y - h * 1.2)} l${f(1.6 * s)} ${f(-2.2 * s)} l${f(1.6 * s)} ${f(2.2 * s)}Z"/><path d="M${f(x - 4.5 * s)} ${f(y - h * 0.7)} q${f(4.5 * s)} ${f(3.5 * s)} ${f(9 * s)} 0 l${f(-1.5 * s)} ${f(1 * s)} l${f(-1.5 * s)} ${f(-0.8 * s)} l${f(-1.5 * s)} ${f(1 * s)} l${f(-1.5 * s)} ${f(-0.8 * s)} l${f(-1.5 * s)} ${f(1 * s)}Z"/></g>`
  return art
}

function web(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), R = Math.min(34, c.w * 0.22), x0 = right ? c.ox + c.w : c.ox, y0 = c.oy, dir = right ? -1 : 1
  const spokes = 5, angle = (i: number) => (i / (spokes - 1)) * (Math.PI / 2)
  let art = `<g fill="none" stroke="#d9d9df" stroke-opacity=".7" stroke-width=".45">`
  for (let i = 0; i < spokes; i++) art += `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x0 + dir * Math.cos(angle(i)) * R)}" y2="${f(y0 + Math.sin(angle(i)) * R)}"/>`
  for (let k = 1; k <= 4; k++) {
    const rr = (R * k) / 4.4
    let d = ''
    for (let i = 0; i < spokes; i++) {
      const p = [x0 + dir * Math.cos(angle(i)) * rr, y0 + Math.sin(angle(i)) * rr]
      if (!i) d += `M${f(p[0]!)} ${f(p[1]!)}`
      else { const m = angle(i - 0.5), q = rr * 0.82; d += ` Q${f(x0 + dir * Math.cos(m) * q)} ${f(y0 + Math.sin(m) * q)} ${f(p[0]!)} ${f(p[1]!)}` }
    }
    art += `<path d="${d}"/>`
  }
  art += '</g>'
  const sx = x0 + dir * R * 0.55, sy = y0 + R * 0.4
  art += `<g><line x1="${f(sx)}" y1="${f(sy)}" x2="${f(sx)}" y2="${f(sy + 10)}" stroke="#ccc" stroke-width=".4"/><g fill="#141414" stroke="#141414" stroke-width=".5"><ellipse cx="${f(sx)}" cy="${f(sy + 11)}" rx="1.7" ry="2.1"/><circle cx="${f(sx)}" cy="${f(sy + 13.5)}" r="1.2"/>
${[-1, 1].map((d) => [0, 1, 2].map((k) => `<path d="M${f(sx)} ${f(sy + 11 + k * 0.8)} q${d * 2} ${-1.5 + k} ${d * 3.4} ${0.6 + k * 1.2}" fill="none"/>`).join('')).join('')}</g>
${anim(c.still, `<animateTransform attributeName="transform" type="translate" values="0 0;0 5;0 1;0 0" dur="${f(between(rnd, 4, 7))}s" repeatCount="indefinite"/>`)}</g>`
  return art
}

function bats(c: Frame, rnd: Rnd): string {
  let art = ''
  for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
    const x = c.ox + c.w * between(rnd, 0.35, 0.8), y = c.oy + 1, s = between(rnd, 0.8, 1.1)
    art += `<g fill="#1a1420"><line x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + 1.5)}" stroke="#1a1420" stroke-width=".6"/><path d="M${f(x)} ${f(y + 1.5)} c${f(-3 * s)} ${f(1 * s)} ${f(-3.5 * s)} ${f(6 * s)} ${f(-1.5 * s)} ${f(9 * s)} l${f(1.5 * s)} ${f(1.2 * s)} l${f(1.5 * s)} ${f(-1.2 * s)} c${f(2 * s)} ${f(-3 * s)} ${f(1.5 * s)} ${f(-8 * s)} ${f(-1.5 * s)} ${f(-9 * s)}Z"/>
<circle cx="${f(x - 0.7 * s)}" cy="${f(y + 9 * s)}" r=".35" fill="#ffcf4d"/><circle cx="${f(x + 0.7 * s)}" cy="${f(y + 9 * s)}" r=".35" fill="#ffcf4d"/>${sway(c.still, rnd, x, y, 8)}</g>`
  }
  return art
}

function leafPile(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), x0 = right ? c.ox + c.w - 14 : c.ox + 14, y = base(c, 8)
  let art = ''
  for (let i = 0; i < 5 + Math.floor(rnd() * 3); i++) {
    const x = x0 + between(rnd, -12, 12), yy = y - between(rnd, 1, 5), col = pick(rnd, AUTUMN)
    art += `<g transform="rotate(${f(between(rnd, -60, 60))} ${f(x)} ${f(yy)})"><path d="${leafD(x, yy, between(rnd, 8, 11))}" fill="${col}" stroke="rgb(0 0 0 / .2)" stroke-width=".4"/><line x1="${f(x)}" y1="${f(yy - 3)}" x2="${f(x)}" y2="${f(yy + 6)}" stroke="rgb(0 0 0 / .3)" stroke-width=".5"/></g>`
  }
  return art
}

function confettiTop(c: Frame, rnd: Rnd, colors: string[]): string {
  let art = ''
  for (let i = 0; i < Math.round(c.w / 9); i++) {
    const x = c.ox + c.r + rnd() * (c.w - c.r * 2), y = c.oy - (c.oy > 2 ? 1 : -1.5), col = pick(rnd, colors)
    art += rnd() < 0.5 ? `<rect x="${f(x)}" y="${f(y - 1)}" width="${f(between(rnd, 2, 3.5))}" height="1.4" fill="${col}" transform="rotate(${f(between(rnd, -50, 50))} ${f(x)} ${f(y)})"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(rnd, 0.7, 1.2))}" fill="${col}"/>`
  }
  return art
}

function streamers(c: Frame, rnd: Rnd, colors: string[]): string {
  const right = onRight(c, rnd), x0 = right ? c.ox + c.w - 4 : c.ox + 4
  let art = ''
  for (let i = 0; i < 3; i++) {
    const col = colors[i % colors.length]!, len = Math.min(c.h * 0.6, between(rnd, 24, 46)), amp = between(rnd, 2, 3.5), ph = rnd() * TAU
    let d = `M${f(x0 + (right ? -i * 4 : i * 4))} ${c.oy}`
    for (let y = 2; y <= len; y += 2) d += ` L${f(x0 + (right ? -i * 4 : i * 4) + Math.sin(y * 0.35 + ph) * amp)} ${f(c.oy + y)}`
    art += `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round">${anim(c.still, `<animate attributeName="stroke-width" values="1.6;1.1;1.6" dur="${f(between(rnd, 2, 4))}s" repeatCount="indefinite"/>`)}</path>`
  }
  return art
}

function fan(c: Frame, rnd: Rnd): string {
  const R = Math.min(20, c.w * 0.1 + 6), cx = seat(c, rnd), cy = c.oy
  let art = ''
  const n = 12
  for (let i = 0; i < n; i++) {
    const a1 = (i / n) * Math.PI, a2 = ((i + 1) / n) * Math.PI
    art += `<path d="M${f(cx)} ${f(cy)} L${f(cx + Math.cos(a1) * R)} ${f(cy + Math.sin(a1) * R)} Q${f(cx + Math.cos((a1 + a2) / 2) * R * 1.08)} ${f(cy + Math.sin((a1 + a2) / 2) * R * 1.08)} ${f(cx + Math.cos(a2) * R)} ${f(cy + Math.sin(a2) * R)}Z" fill="${i % 2 ? '#f5f5f5' : '#c8102e'}" stroke="rgb(0 0 0 / .12)" stroke-width=".4"/>`
  }
  art += `<path d="M${f(cx - R * 0.42)} ${f(cy)} A${f(R * 0.42)} ${f(R * 0.42)} 0 0 0 ${f(cx + R * 0.42)} ${f(cy)}Z" fill="#1f3c88"/>`
  for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI; art += `<path d="${starD(cx + Math.cos(a) * R * 0.27, cy + Math.sin(a) * R * 0.27, 1.3)}" fill="#fff"/>` }
  return art
}

function eggs(c: Frame, rnd: Rnd): string {
  const x0 = seat(c, rnd), y = base(c, 11)
  let art = ''
  for (let i = 0; i < 3; i++) {
    const x = x0 + (i - 1) * 8, col = pick(rnd, ['#ffc8dd', '#bde0fe', '#fff1a8', '#c8f7c5', '#e2c6ff']), band = pick(rnd, ['#ff8fab', '#6fa8dc', '#f6c344', '#76c893', '#b388eb']), tilt = f(between(rnd, -18, 18))
    art += `<g transform="rotate(${tilt} ${f(x)} ${f(y)})"><ellipse cx="${f(x)}" cy="${f(y - 5.4)}" rx="4" ry="5.4" fill="${col}" stroke="rgb(0 0 0 / .15)" stroke-width=".4"/><path d="M${f(x - 3.9)} ${f(y - 5.6)} q2 -1.5 3.9 0 q2 1.5 3.9 0" stroke="${band}" stroke-width="1.1" fill="none"/><circle cx="${f(x - 1.4)}" cy="${f(y - 8)}" r=".7" fill="${band}"/><circle cx="${f(x + 1.5)}" cy="${f(y - 3)}" r=".6" fill="${band}"/></g>`
  }
  art += Array.from({ length: 9 }, (_, i) => { const x = x0 - 13 + i * 3.2; return `<path d="M${f(x)} ${f(y)} q${f(between(rnd, -1, 1))} -3 ${f(between(rnd, -1.5, 1.5))} ${f(-between(rnd, 3, 5))}" stroke="#5aa35a" stroke-width=".8" fill="none"/>` }).join('')
  return art
}

function ears(c: Frame, rnd: Rnd): string {
  const x = c.ox + c.w * between(rnd, 0.6, 0.85), y = c.oy + 0.5, h = Math.min(16, Math.max(9, c.oy + 4))
  const ear = (dx: number, tilt: number) => `<g transform="rotate(${tilt} ${f(x + dx)} ${f(y)})"><ellipse cx="${f(x + dx)}" cy="${f(y - h / 2)}" rx="2.8" ry="${f(h / 2)}" fill="#ececf0" stroke="#b9b9c4" stroke-width=".5"/><ellipse cx="${f(x + dx)}" cy="${f(y - h / 2 + 0.5)}" rx="1.3" ry="${f(h / 2 - 2)}" fill="#f6b8c8"/></g>`
  return `<g>${ear(-3, -12)}${ear(3, 14)}${anim(c.still, `<animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 2;0 0" keyTimes="0;.8;.9;1" dur="${f(between(rnd, 5, 9))}s" repeatCount="indefinite"/>`)}</g>`
}

function balloons(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), x0 = right ? c.ox + c.w - 8 : c.ox + 8, y0 = c.oy + 6
  const up = Math.max(0, c.oy - 4)
  let art = ''
  for (let i = 0; i < 3; i++) {
    const bx = x0 + (right ? -1 : 1) * (6 + i * 7), by = Math.max(7, y0 - 6 - up * between(rnd, 0.4, 0.9) - i * 2), col = pick(rnd, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5'])
    art += `<g><path d="M${f(x0)} ${f(y0)} Q${f((x0 + bx) / 2 + 2)} ${f((y0 + by) / 2)} ${f(bx)} ${f(by + 5.5)}" stroke="#888" stroke-width=".4" fill="none"/><ellipse cx="${f(bx)}" cy="${f(by)}" rx="4" ry="5" fill="${col}"/><ellipse cx="${f(bx - 1.3)}" cy="${f(by - 1.8)}" rx="1" ry="1.6" fill="#fff" opacity=".55"/>${sway(c.still, rnd, x0, y0, 4)}</g>`
  }
  return art
}

function rose(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), x = right ? c.ox + c.w - 9 : c.ox + 9, y = Math.max(c.oy + 2, 6)
  return `<g><path d="M${f(x)} ${f(y)} q${right ? -9 : 9} 2 ${right ? -14 : 14} 7" stroke="#2f7a3a" stroke-width="1" fill="none"/><path d="${leafD(x + (right ? -9 : 9), y + 4, 7)}" fill="#2f8a45"/>
<circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#c9184a"/><path d="M${f(x - 3)} ${f(y)} a3 3 0 1 1 3 3 a2 2 0 1 1 -2 -2 a1 1 0 1 1 1 1" fill="none" stroke="#8a0f30" stroke-width=".7"/><circle cx="${f(x - 1.5)}" cy="${f(y - 2)}" r="1.4" fill="#ff5c7a" opacity=".5"/></g>`
}

function coins(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), x0 = right ? c.ox + c.w - 14 : c.ox + 14, y = base(c, 8)
  let art = ''
  for (let i = 0; i < 7; i++) {
    const x = x0 + between(rnd, -9, 9), yy = y - between(rnd, 0, 4) - (i > 4 ? 3 : 0)
    art += `<ellipse cx="${f(x)}" cy="${f(yy)}" rx="3.2" ry="1.4" fill="#e3b341" stroke="#a8801f" stroke-width=".5"/><ellipse cx="${f(x - 0.8)}" cy="${f(yy - 0.3)}" rx="1" ry=".4" fill="#fff6c7">${twinkle(c.still, rnd, 0, 1)}</ellipse>`
  }
  return art
}

const shamrockAt = (x: number, y: number, s: number) =>
  [0, 120, 240].map((a) => `<path transform="rotate(${a} ${f(x)} ${f(y)})" d="${heartD(x, y - s, s)}" fill="#2e8b3e"/>`).join('') + `<path d="M${f(x)} ${f(y)} q1 2 .5 4" stroke="#2e8b3e" stroke-width=".8" fill="none"/>`
const blossom = (x: number, y: number, col: string) =>
  [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${f(x)}" cy="${f(y - 2.2)}" rx="1.5" ry="2.2" fill="${col}" transform="rotate(${a} ${f(x)} ${f(y)})"/>`).join('') + `<circle cx="${f(x)}" cy="${f(y)}" r="1.1" fill="#f6c344"/>`

function presents(c: Frame, rnd: Rnd, colors: [string, string][]): string {
  const right = onRight(c, rnd), x0 = c.oy < 3 ? c.ox + c.w - 30 : right ? c.ox + c.w * between(rnd, 0.62, 0.78) : seat(c, rnd), y = base(c, 14)
  let art = '', x = x0
  for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
    const [box, ribbon] = pick(rnd, colors), bw = between(rnd, 10, 15), bh = between(rnd, 8, 13)
    art += `<g><rect x="${f(x)}" y="${f(y - bh)}" width="${f(bw)}" height="${f(bh)}" rx=".6" fill="${box}" stroke="rgb(0 0 0 / .18)" stroke-width=".4"/><rect x="${f(x)}" y="${f(y - bh)}" width="${f(bw)}" height="${f(bh * 0.3)}" fill="#fff" opacity=".15"/>
<rect x="${f(x + bw / 2 - 0.9)}" y="${f(y - bh)}" width="1.8" height="${f(bh)}" fill="${ribbon}"/>${bow(x + bw / 2, y - bh, 0.32, ribbon)}</g>`
    x += bw + between(rnd, 0.5, 2)
  }
  return art
}

function flag(c: Frame, rnd: Rnd): string {
  const right = onRight(c, rnd), px = right ? c.ox + c.w - 12 : c.ox + 12, top = Math.max(2, c.oy - 12), y0 = top + 1, fw = 16, fh = 10, dir = right ? -1 : 1
  let art = `<line x1="${f(px)}" y1="${f(top)}" x2="${f(px)}" y2="${f(Math.max(c.oy + 6, top + 18))}" stroke="#8a7a5a" stroke-width="1"/><circle cx="${f(px)}" cy="${f(top)}" r="1" fill="#d4af37"/><g>`
  const wave = (x: number, y: number) => `${f(px + dir * x)} ${f(y + Math.sin((x / fw) * Math.PI * 1.5) * 1.2)}`
  for (let i = 0; i < 7; i++) {
    const y = y0 + (i * fh) / 7, h = fh / 7
    art += `<path d="M${wave(0, y)} L${wave(fw / 2, y)} L${wave(fw, y)} L${wave(fw, y + h)} L${wave(fw / 2, y + h)} L${wave(0, y + h)}Z" fill="${i % 2 ? '#f5f5f5' : '#c8102e'}"/>`
  }
  art += `<path d="M${wave(0, y0)} L${wave(fw * 0.42, y0)} L${wave(fw * 0.42, y0 + fh * 0.55)} L${wave(0, y0 + fh * 0.55)}Z" fill="#1f3c88"/>`
  art += anim(c.still, `<animateTransform attributeName="transform" type="skewY" values="0;${dir * 4};0" dur="${f(between(rnd, 2.5, 4))}s" repeatCount="indefinite"/>`)
  return art + '</g>'
}

/** Where a corner piece hangs from: a top corner, just inside the card if there's no room above it. */
const corner = (c: Frame, rnd: Rnd, inset = 13) => { const right = onRight(c, rnd); return { right, x: right ? c.ox + c.w - inset : c.ox + inset, y: Math.max(c.oy + 1, 2) } }

function candyCane(c: Frame, rnd: Rnd): string {
  const { right, x, y } = corner(c, rnd, 15), s = between(rnd, 0.9, 1.15), dir = right ? 1 : -1, tilt = f(dir * between(rnd, 8, 24))
  const d = `M${f(x)} ${f(y + 21 * s)} L${f(x)} ${f(y + 6 * s)} A${f(4 * s)} ${f(4 * s)} 0 0 ${right ? 0 : 1} ${f(x - dir * 8 * s)} ${f(y + 6 * s)} L${f(x - dir * 8 * s)} ${f(y + 8.5 * s)}`
  return `<g transform="rotate(${tilt} ${f(x)} ${f(y + 8)})"><path d="${d}" fill="none" stroke="#f4f1ec" stroke-width="${f(3.4 * s)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#d0142c" stroke-width="${f(3.4 * s)}" stroke-dasharray="${f(2 * s)} ${f(2.4 * s)}"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".7" opacity=".6" transform="translate(-.8 0)"/>${bow(x, y + 12 * s, 0.35, '#1f6d33')}</g>`
}

function bells(c: Frame, rnd: Rnd): string {
  const { x, y } = corner(c, rnd, 14), s = between(rnd, 0.9, 1.1)
  const bell = (bx: number, tilt: number) => { const by = y + 5 * s; return `<g transform="rotate(${tilt} ${f(bx)} ${f(y + 2)})"><path d="M${f(bx - 1 * s)} ${f(by)} C${f(bx - 4.5 * s)} ${f(by)} ${f(bx - 4 * s)} ${f(by + 6 * s)} ${f(bx - 6 * s)} ${f(by + 8.5 * s)} L${f(bx + 6 * s)} ${f(by + 8.5 * s)} C${f(bx + 4 * s)} ${f(by + 6 * s)} ${f(bx + 4.5 * s)} ${f(by)} ${f(bx + 1 * s)} ${f(by)}Z" fill="#e3b341" stroke="#a8801f" stroke-width=".5"/><path d="M${f(bx - 2.2 * s)} ${f(by + 1.5 * s)} q-1 3 -2.4 5.5" stroke="#fff6c7" stroke-width=".9" fill="none" opacity=".8"/><circle cx="${f(bx)}" cy="${f(by + 9.4 * s)}" r="${f(1.4 * s)}" fill="#a8801f"/></g>` }
  return `<g>${bell(x - 4 * s, 14)}${bell(x + 4 * s, -12)}${bow(x, y + 3, 0.5, '#c8102e')}${sway(c.still, rnd, x, y, 6)}</g>`
}

function poinsettia(c: Frame, rnd: Rnd): string {
  const { x, y: top } = corner(c, rnd, 13), y = top + 8, R = between(rnd, 7, 9), turn = rnd() * 60
  let art = ''
  for (let i = 0; i < 5; i++) { const a = turn + i * 72 + 36; art += `<ellipse cx="${f(x)}" cy="${f(y - R * 0.55)}" rx="${f(R * 0.22)}" ry="${f(R * 0.55)}" fill="#2f7a3a" transform="rotate(${f(a)} ${f(x)} ${f(y)})"/>` }
  for (let i = 0; i < 7; i++) { const a = turn + (i * 360) / 7; art += `<ellipse cx="${f(x)}" cy="${f(y - R * 0.42)}" rx="${f(R * 0.2)}" ry="${f(R * 0.46)}" fill="${i % 2 ? '#c8102e' : '#e0233f'}" stroke="#8e0b1f" stroke-width=".3" transform="rotate(${f(a)} ${f(x)} ${f(y)})"/>` }
  for (let i = 0; i < 5; i++) { const a = rnd() * TAU; art += `<circle cx="${f(x + Math.cos(a) * 1.2)}" cy="${f(y + Math.sin(a) * 1.2)}" r=".8" fill="#f2c14e"/>` }
  return art
}

function starOrnament(c: Frame, rnd: Rnd, colors: string[]): string {
  const { x, y } = corner(c, rnd, 12), len = between(rnd, 3, 8), r = between(rnd, 5, 6.5), col = pick(rnd, colors)
  return `<g><line x1="${f(x)}" y1="${f(y - 1)}" x2="${f(x)}" y2="${f(y + len)}" stroke="#b38f3a" stroke-width=".5"/><path d="${starD(x, y + len + r, r)}" fill="${col}" stroke="rgb(0 0 0 / .2)" stroke-width=".4"/><path d="${starD(x - r * 0.2, y + len + r * 0.8, r * 0.35)}" fill="#fff" opacity=".55">${twinkle(c.still, rnd, 0.1, 0.8)}</path>${sway(c.still, rnd, x, y, 8)}</g>`
}

function stocking(c: Frame, rnd: Rnd): string {
  const { right, x, y } = corner(c, rnd, 14), col = pick(rnd, ['#c8102e', '#1f6d33', '#c8102e']), flip = right ? -1 : 1
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${flip} 1)"><g><line x1="0" y1="-1" x2="0" y2="2" stroke="#8a7a5a" stroke-width=".6"/><path d="M-4 5 L-4 13 Q-4 18 1 18 L6 18 Q9.5 18 9.5 15 Q9.5 12.5 6 12.5 L3.5 12.5 L3.5 5Z" fill="${col}" stroke="rgb(0 0 0 / .2)" stroke-width=".4"/><rect x="-5" y="1.5" width="9.5" height="4.5" rx="1.8" fill="#f4f1ec"/>${col === '#1f6d33' ? '' : '<path d="M5.5 18 Q9.5 18 9.5 15 L7.5 14.5Z" fill="#f4f1ec" opacity=".9"/>'}${sway(c.still, rnd, 0, 0, 5)}</g></g>`
}

function smallWreath(c: Frame, rnd: Rnd): string {
  const { x } = corner(c, rnd, 14)
  return wreath({ ...c, ox: x - 8, w: 16 }, rnd)
}

function hearts(c: Frame, rnd: Rnd): string {
  const { x, y } = corner(c, rnd, 14)
  return [0, 1, 2].map((i) => `<path d="${heartD(x + (i - 1) * 6, y + 2 + (i % 2) * 4, between(rnd, 6, 8))}" fill="${['#e63950', '#ff8fa3', '#c9184a'][i]}" transform="rotate(${f(between(rnd, -20, 20))} ${f(x)} ${f(y + 5)})"/>`).join('')
}

function shamrock(c: Frame, rnd: Rnd): string {
  const { x, y } = corner(c, rnd, 13)
  return `<g transform="rotate(${f(between(rnd, -25, 25))} ${f(x)} ${f(y + 6)})">${shamrockAt(x, y + 7, between(rnd, 3.4, 4.2))}</g>`
}

/**
 * [draw, weight, narrowest card it suits, where it goes]: 'hang' pieces (strings of lights, tinsel, garlands,
 * baubles) hang along the card's top, along its right part where a title or date is at the left; 'sit' pieces sit on
 * its top edge (only with room above); 'corner' ones keep to a corner; 'any' sit just inside the top without room.
 */
type Piece = [(c: Frame, rnd: Rnd) => string, number, number?, ('hang' | 'sit' | 'corner' | 'any')?]
const XMAS_LIGHTS = [['#ff4040', '#ffc83d', '#4fa8ff', '#4fdc72', '#ff7ad1'], ['#ffe6a8'], ['#ff4040', '#f5f5f5'], ['#9fd3ff', '#f5f5f5']]
const NONE: Piece = [() => '', 0, 0, 'corner']
const PIECES: Record<HolidayId, Piece[]> = {
  christmas: [[(c, r) => presents(c, r, [['#c8102e', '#f2c14e'], ['#1f6d33', '#e9e9ef'], ['#2a6fd6', '#e9e9ef'], ['#f2c14e', '#c8102e']]), 4, 0, 'any'], [(c, r) => lights(c, r, XMAS_LIGHTS), 6, 120], [garland, 3, 120], [wreath, 2], [holly, 1, 0, 'corner'], [(c, r) => baubles(c, r, ['#d81b36', '#2a6fd6', '#f2c14e', '#e9e9ef', '#2f8a45']), 3],
    [candyCane, 1, 0, 'corner'], [bells, 1, 0, 'corner'], [poinsettia, 1, 0, 'corner'], [(c, r) => starOrnament(c, r, ['#f2c14e', '#e3b341', '#d81b36']), 1, 0, 'corner'], [stocking, 1, 0, 'corner'], [smallWreath, 1, 0, 'corner'], [tinsel, 5, 120], NONE],
  halloween: [[(c, r) => lights(c, r, [['#ff8a1f', '#a35cff', '#7dff6a'], ['#ff8a1f']], '#111'), 2, 120], [web, 3, 0, 'corner'], [(c, r) => pumpkin(c, r, true), 3, 0, 'any'], [(c, r) => starOrnament(c, r, ['#ff8a1f', '#a35cff']), 1, 0, 'corner'], [bats, 2], NONE],
  thanksgiving: [[(c, r) => strung(c, r, (x, y, i) => `<path d="${leafD(x, y + 5, 9)}" fill="${AUTUMN[i % AUTUMN.length]}" transform="rotate(${(i * 37) % 60 - 30} ${f(x)} ${f(y + 5)})"/>`, '#a7865f', 5), 3, 120], [leafPile, 3, 0, 'corner'], [(c, r) => pumpkin(c, r, false), 2, 0, 'any'], NONE],
  newyear: [[(c, r) => strung(c, r, (x, y, i) => `<path d="${starD(x, y + 4, 3)}" fill="${i % 2 ? '#e8e8ef' : '#e6c35c'}"/>`, '#c9a227', 4), 2, 120], [(c, r) => baubles(c, r, ['#e6c35c', '#d9d9e0', '#c9a227', '#20232a']), 3], [(c, r) => streamers(c, r, ['#e6c35c', '#d9d9e0', '#b88cff']), 2, 0, 'corner'], [(c, r) => confettiTop(c, r, ['#e6c35c', '#d9d9e0', '#ff6bd6', '#7af0ff']), 3, 0, 'corner'], NONE],
  valentine: [[(c, r) => strung(c, r, (x, y, i) => `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + 2)}" stroke="#a7865f" stroke-width=".5"/><path d="${heartD(x, y + 2, 7)}" fill="${['#e63950', '#ff8fa3', '#c9184a'][i % 3]}"/>`), 3, 120], [(c, r) => bow(seat(c, r), c.oy + 3, 0.8, '#e63950'), 2], [rose, 3, 0, 'corner'], [hearts, 2, 0, 'corner'], NONE],
  stpatrick: [[(c, r) => pennants(c, r, ['#1f8a3b', '#f4f1e6', '#e8a33a']), 3, 120], [(c, r) => strung(c, r, (x, y) => shamrockAt(x, y + 5, 3.2)), 2, 120], [coins, 3, 0, 'corner'], [shamrock, 2, 0, 'corner'], NONE],
  easter: [[(c, r) => pennants(c, r, ['#ffc8dd', '#bde0fe', '#fff1a8', '#c8f7c5', '#e2c6ff']), 3, 120], [eggs, 3, 0, 'any'], [(c, r) => strung(c, r, (x, y, i) => blossom(x, y + 3, ['#ffc8dd', '#fff', '#e2c6ff'][i % 3]!), '#7fb36a', 5), 2, 120], [ears, 2, 0, 'sit'], NONE],
  july4: [[flag, 3, 0, 'corner'], [(c, r) => starOrnament(c, r, ['#c8102e', '#f5f5f5', '#1f3c88']), 2, 0, 'corner'], [fan, 3], [(c, r) => pennants(c, r, ['#c8102e', '#f5f5f5', '#1f3c88']), 3, 120], [(c, r) => strung(c, r, (x, y, i) => `<path d="${starD(x, y + 4, 3.2)}" fill="${['#c8102e', '#f5f5f5', '#1f3c88'][i % 3]}" stroke="rgb(0 0 0 / .15)" stroke-width=".3"/>`), 2, 120], NONE],
  own: [[(c, r) => presents(c, r, [['#ef476f', '#ffd166'], ['#118ab2', '#ffd166'], ['#9b5de5', '#06d6a0']]), 2, 0, 'any'], [(c, r) => pennants(c, r, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5']), 3, 120], [balloons, 3, 0, 'sit'], [(c, r) => confettiTop(c, r, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5']), 2, 0, 'corner'], [(c, r) => bow(seat(c, r), c.oy + 3, 0.8, pick(r, ['#ef476f', '#118ab2', '#9b5de5'])), 2], NONE],
}

/** The share of cards left without a holiday piece, so the pieces are sparse. */
const BARE = 0.55
/** The number a card with no piece is given. */
export const bare = (id: HolidayId) => PIECES[id].length - 1

/**
 * One piece for this card: `keep`, the one it was given earlier, if there is one; otherwise one that isn't in
 * `avoid` (the pieces on the cards just before it). Its art and its number.
 */
export function holidayArt(c: Frame, rnd: Rnd, id: HolidayId, avoid: number[] = [], keep?: number): { art: string; piece: number } {
  const tight = c.oy < 3, all = PIECES[id]
  // Strings hang along the top (along its right part on a crowded card, see swags); things sitting on top need room.
  const fits = ([, , min, where = 'hang']: Piece) => (where === 'hang' ? !min || c.w >= min : where === 'sit' ? !tight : true)
  let roll = rnd()
  if (keep !== undefined && all[keep] && fits(all[keep])) return { art: all[keep][0](c, rnd), piece: keep }
  // Most cards go without: a few pieces here and there, not one on every card.
  if (keep === undefined && roll < BARE) return { art: '', piece: all.length - 1 }
  roll = keep === undefined ? (roll - BARE) / (1 - BARE) : roll
  // A card's own piece that doesn't fit where it is now: the same roll picks from what does, so it's always the same one.
  if (keep !== undefined) avoid = []
  let list = all.map((p, i) => [p, i] as const).filter(([p, i]) => (!avoid.includes(i) || i === all.length - 1) && fits(p))
  // Only nothing left besides what the neighbours have: then anything that fits.
  if (list.length < 2) list = all.map((p, i) => [p, i] as const).filter(([p]) => fits(p))
  let total = list.reduce((s, [p]) => s + p[1], 0) * roll
  for (const [[draw, weight], i] of list) { total -= weight; if (total <= 0) return { art: draw(c, rnd), piece: i } }
  return { art: '', piece: -1 }
}

export function weatherArt(c: Frame, rnd: Rnd, kind: CardWeather, heavy: boolean): string {
  if (kind === 'snow') return snow(c, rnd, heavy)
  if (kind === 'rain') return rain(c, rnd, heavy)
  if (kind === 'fog') return fog(c, rnd)
  return ''
}

export const svgUrl = (c: Frame, height: number, inner: string) =>
  inner ? `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${f(c.w + c.ox * 2)}" height="${f(height)}" viewBox="0 0 ${f(c.w + c.ox * 2)} ${f(height)}" preserveAspectRatio="none">${inner}</svg>`)}")` : ''
