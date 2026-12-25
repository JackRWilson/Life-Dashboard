/**
 * The live sky behind Orbit's pages, drawn on one canvas: a sun that crosses the sky from sunrise to sunset, a
 * moon in its real phase, stars (and now and then a shooting one), clouds that drift with the wind, rain with
 * splashes, snow with depth, fog banks, lightning, birds on fine days, a snowy ground in the cold, and each
 * holiday's own scene (fireworks, falling leaves, petals, hearts, bats, balloons, confetti).
 */
import type { HolidayId } from '@/core/holidays'
import type { Phase } from '@/core/theme'

export type Sky = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'storm' | 'snow'

export interface SceneState {
  sky: Sky | null
  phase: Phase | null
  heavy: boolean
  /** How far through the day (sunrise 0 → sunset 1) or the night (sunset 0 → sunrise 1); null if unknown. */
  arc: number | null
  /** 0 new → 0.5 full → 1 new. */
  moon: number
  /** Wind, roughly 0 (still) to 1 (a gale), signed so it can blow either way. */
  wind: number
  ground: boolean
  holiday: HolidayId | null
  dark: boolean
  still: boolean
}

type Rnd = () => number
const seeded = (seed: number): Rnd => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
const TAU = Math.PI * 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t


function sprite(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h))
  draw(c.getContext('2d')!); return c
}

/** A soft round dot, used for snow, stars' glow and bokeh. It fades to the same colour, never to black. */
const dot = (rgb: string) => sprite(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, `rgb(${rgb} / 1)`); r.addColorStop(0.35, `rgb(${rgb} / 0.9)`); r.addColorStop(0.7, `rgb(${rgb} / 0.25)`); r.addColorStop(1, `rgb(${rgb} / 0)`)
  g.fillStyle = r; g.fillRect(0, 0, 64, 64)
})

const rgbOf = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${n >> 16} ${(n >> 8) & 255} ${n & 255}` }
export interface Tone { lit: string; shade: string; flat: boolean; wisp?: boolean }

/** A cloud sprite: drawn small and shown larger, which softens every edge the way real cloud looks. */
interface CloudImg { img: HTMLCanvasElement; w: number; h: number }
const SOFT = 0.38

/**
 * A cloud: many small puffs along a flat base, with towers rising from it, each drawn twice, once in shadow and
 * once lit from the sun's side, so it has volume. The canvas has room around the cloud so no edge is ever cut.
 */
function cloudSprite(rnd: Rnd, cw: number, ch: number, tone: Tone, light: number): CloudImg {
  const pad = ch * 0.7, W = cw + pad * 2, H = ch + pad * 2
  const puffs: [number, number, number][] = []
  if (tone.wisp) {
    for (let i = 0; i < 60; i++) { const t = i / 59; puffs.push([pad + cw * t + (rnd() - 0.5) * 20, pad + ch * (0.5 + Math.sin(t * 5 + rnd()) * 0.15), ch * (0.1 + rnd() * 0.12)]) }
  } else {
    const base = pad + ch * 0.84, n = Math.max(10, Math.round(cw / (ch * 0.13)))
    for (let i = 0; i < n; i++) {
      const t = rnd(), edge = Math.sin(t * Math.PI)
      puffs.push([pad + cw * (0.04 + t * 0.92), base - ch * (0.05 + rnd() * 0.22) * edge, ch * (0.1 + edge * 0.12 + rnd() * 0.08)])
    }
    const towers = tone.flat ? 2 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 4)
    for (let k = 0; k < towers; k++) {
      let x = pad + cw * (0.18 + rnd() * 0.64), y = base - ch * 0.22, r = ch * (tone.flat ? 0.15 : 0.24 + rnd() * 0.08)
      const rise = tone.flat ? 1 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4)
      for (let j = 0; j < rise; j++) {
        for (let q = 0; q < 7; q++) puffs.push([x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.3) * r * 0.9, r * (0.45 + rnd() * 0.4)])
        y -= r * (0.6 + rnd() * 0.25); x += (rnd() - 0.5) * r * 0.7; r *= 0.8
        if (y - r < pad * 0.3) break
      }
    }
  }
  const lit = rgbOf(tone.lit), shade = rgbOf(tone.shade), k = SOFT
  const img = sprite(W * k, H * k, (g) => {
    g.scale(k, k)
    for (const [x, y, r] of puffs) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, `rgb(${shade} / 0.55)`); gr.addColorStop(0.6, `rgb(${shade} / 0.35)`); gr.addColorStop(1, `rgb(${shade} / 0)`)
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill()
    }
    for (const [x, y, r] of puffs) {
      const lx = x + light * r * 0.3, ly = y - r * 0.35, rr = r * 0.85
      const gr = g.createRadialGradient(lx, ly, 0, lx, ly, rr)
      gr.addColorStop(0, `rgb(${lit} / 0.8)`); gr.addColorStop(0.5, `rgb(${lit} / 0.45)`); gr.addColorStop(1, `rgb(${lit} / 0)`)
      g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, rr, 0, TAU); g.fill()
    }
    g.globalCompositeOperation = 'source-atop'
    const belly = g.createLinearGradient(0, pad + ch * 0.5, 0, pad + ch)
    belly.addColorStop(0, `rgb(${shade} / 0)`); belly.addColorStop(1, `rgb(${shade} / 0.35)`)
    g.fillStyle = belly; g.fillRect(0, 0, W, H)
  })
  return { img, w: W, h: H }
}

interface Cloud { img: CloudImg; x: number; y: number; depth: number; alpha: number }
interface Drop { x: number; y: number; z: number; len: number; v: number }
interface Flake { x: number; y: number; z: number; r: number; v: number; ph: number; sway: number }
interface Splash { x: number; y: number; t: number; z: number }
interface Bolt { pts: [number, number][][]; t: number }
interface Bird { x: number; y: number; ph: number; s: number }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; life: number; color: string; trail: [number, number][] }
interface Rocket { x: number; y: number; vy: number; ty: number; color: string[] }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; rot: number; vr: number; flip: number; vf: number; ph: number; kind: number; color: string; size: number }

const AUTUMN = ['#b83a1b', '#d8571f', '#e8892a', '#c9a227', '#8f2d14', '#a8461e']
const CONFETTI = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f78c6b']
const BOKEH = ['255 196 92', '255 120 100', '140 220 150', '255 230 170']

export function createScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!
  let w = 0, h = 0, dpr = 1, groundH = 0
  let state: SceneState | null = null
  let clouds: Cloud[] = [], drops: Drop[] = [], flakes: Flake[] = [], splashes: Splash[] = []
  let stars: { x: number; y: number; r: number; tw: number; ph: number; c: string }[] = []
  let bolt: Bolt | null = null, nextBolt = 3, flash = 0
  let birds: Bird[] = [], nextBirds = 6
  let shooting: { x: number; y: number; vx: number; vy: number; t: number } | null = null, nextShoot = 6
  let sparks: Spark[] = [], rockets: Rocket[] = [], nextRocket = 0.5
  let bits: Bit[] = [], bokeh: { x: number; y: number; r: number; c: string; ph: number }[] = []
  let groundPts: number[] = [], glints: { x: number; y: number; ph: number }[] = []
  let raf = 0, last = 0, time = 0
  let deck: CloudImg | null = null
  /** The sky as it was before the weather changed, fading out over the new one. */
  let prev: HTMLCanvasElement | null = null, prevT = 0, fading = false
  const CROSSFADE = 1.6
  const snowDot = dot('255 255 255')

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    w = window.innerWidth; h = window.innerHeight
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    const css = getComputedStyle(document.documentElement)
    const px = (k: string) => parseFloat(css.getPropertyValue(k)) || 0
    groundH = Math.max(px('--bar-h'), px('--nav-h')) + 22
    build()
    if (state?.still) frame(0)
  }

  /** (Re)makes everything that depends on the weather and the size of the window. */
  function build() {
    if (!state) return
    const s = state, rnd = seeded(7), area = (w * h) / (1400 * 900)
    const night = s.phase === 'night', warm = s.phase === 'dawn' || s.phase === 'dusk'
    // Clouds, near and far, across the whole sky, lit from the sun's side.
    const stormy = s.sky === 'rain' || s.sky === 'storm' || s.sky === 'snow'
    const n = !s.sky || s.sky === 'fog' ? 0 : s.sky === 'partly' ? 7 : s.sky === 'clear' ? 3 : 12
    const tone = (depth: number): Tone => {
      const wisp = s.sky === 'clear'
      if (night) return { lit: stormy ? '#454d5e' : '#5a6580', shade: stormy ? '#12151c' : '#1a2030', flat: stormy, wisp }
      if (warm) return { lit: s.phase === 'dawn' ? '#ffe6cf' : '#ffcfa8', shade: depth > 0.5 ? '#8a6a8e' : '#a07c98', flat: false, wisp }
      if (s.sky === 'storm') return { lit: '#8d96a6', shade: '#3a404c', flat: true }
      if (s.sky === 'snow') return { lit: '#eef1f5', shade: '#aeb7c4', flat: depth > 0.3 }
      if (stormy) return { lit: '#cfd5dd', shade: '#78818f', flat: true }
      if (s.sky === 'cloudy') return { lit: '#f6f8fb', shade: '#97a3b4', flat: depth > 0.6 }
      return { lit: '#ffffff', shade: s.dark ? '#71809a' : '#aebcd0', flat: false, wisp }
    }
    const light = s.phase === 'night' ? 0.3 : (s.arc ?? 0.5) < 0.5 ? -1 : 1
    clouds = Array.from({ length: n }, (_, i) => {
      const depth = i / Math.max(1, n - 1), t = tone(depth)
      const cw = Math.min(760, lerp(w * 0.14, w * 0.42, depth) * (0.75 + rnd() * 0.5)), ch = cw * (t.wisp ? 0.12 : t.flat ? 0.3 : lerp(0.42, 0.36, depth))
      const img = cloudSprite(rnd, cw, ch, t, light)
      return { img, x: rnd() * (w + img.w) - img.w, y: lerp(-img.h * 0.35, h * 0.78, (i * 0.618 + rnd() * 0.3) % 1) - img.h * 0.3, depth, alpha: t.wisp ? 0.45 : lerp(0.6, 0.95, depth) }
    }).sort((a, b) => a.depth - b.depth)
    // A grey deck over everything on overcast days.
    deck = stormy || s.sky === 'cloudy' ? cloudSprite(rnd, w * 1.2, h * 0.22, { ...tone(0), flat: true }, light) : null
    // Rain and snow.
    const raining = s.sky === 'rain' || s.sky === 'storm'
    drops = raining ? Array.from({ length: Math.round((s.heavy ? 320 : 150) * area) }, () => newDrop(rnd, true)) : []
    const snowing = s.sky === 'snow' || (s.holiday === 'christmas' && !s.sky)
    const flakeCount = s.sky === 'snow' ? (s.heavy ? 280 : 150) : 55
    flakes = snowing ? Array.from({ length: Math.round(flakeCount * area) }, () => newFlake(rnd, true)) : []
    splashes = []
    // Stars.
    const starTints = ['255 255 255', '200 215 255', '255 236 210']
    stars = night ? Array.from({ length: Math.round(170 * area) }, () => {
      const m = rnd() ** 3
      return { x: rnd() * w, y: rnd() ** 1.3 * h * 0.8, r: 0.4 + m * 1.6, tw: 0.6 + rnd() * 2.2, ph: rnd() * TAU, c: starTints[Math.floor(rnd() * 3)]! }
    }) : []
    // The snowy ground: a few soft drifts.
    groundPts = Array.from({ length: 4 }, () => rnd() * TAU)
    glints = Array.from({ length: Math.round(40 * (w / 1400)) }, () => ({ x: rnd() * w, y: rnd(), ph: rnd() * TAU }))
    // Holidays.
    bits = []; bokeh = []; sparks = []; rockets = []
    const hol = s.holiday
    if (hol === 'christmas' && (s.dark || night)) bokeh = Array.from({ length: Math.round(14 * area) + 4 }, () => ({ x: rnd() * w, y: rnd() * h, r: 10 + rnd() * 26, c: BOKEH[Math.floor(rnd() * BOKEH.length)]!, ph: rnd() * TAU }))
    const kindCount: Partial<Record<HolidayId, number>> = { thanksgiving: 26, stpatrick: 22, easter: 34, valentine: 16, newyear: 50, own: 46, halloween: 5 }
    const k = hol ? kindCount[hol] : undefined
    if (k) bits = Array.from({ length: Math.round(k * Math.sqrt(area)) }, () => newBit(rnd, hol!, true))
  }

  function newDrop(rnd: Rnd, scatter: boolean): Drop {
    const z = 0.25 + rnd() * 0.75
    return { x: rnd() * (w + 200) - 100, y: scatter ? rnd() * h : -40 - rnd() * 100, z, len: 8 + z * 22, v: 700 + z * 800 }
  }
  function newFlake(rnd: Rnd, scatter: boolean): Flake {
    const z = rnd() ** 1.6
    return { x: rnd() * w, y: scatter ? rnd() * h : -10 - rnd() * 40, z, r: 0.8 + z * 3.2, v: 18 + z * 55, ph: rnd() * TAU, sway: 6 + rnd() * 20 }
  }
  function newBit(rnd: Rnd, hol: HolidayId, scatter: boolean): Bit {
    const z = 0.3 + rnd() * 0.7
    const rises = hol === 'valentine' || hol === 'own'
    const balloon = hol === 'own' && rnd() < 0.18
    const color = hol === 'thanksgiving' ? AUTUMN[Math.floor(rnd() * AUTUMN.length)]!
      : hol === 'stpatrick' ? (rnd() < 0.15 ? '#e8c34a' : ['#2e8b3e', '#3fa34d', '#24753a'][Math.floor(rnd() * 3)]!)
      : hol === 'easter' ? ['#ffd1dc', '#ffc0cf', '#ffe4ec', '#fbb4c9'][Math.floor(rnd() * 4)]!
      : hol === 'valentine' ? ['#e63950', '#ff6b81', '#ff8fa3', '#c9184a'][Math.floor(rnd() * 4)]!
      : hol === 'newyear' ? (rnd() < 0.5 ? ['#f5d76e', '#e8e8e8', '#d4af37'][Math.floor(rnd() * 3)]! : CONFETTI[Math.floor(rnd() * CONFETTI.length)]!)
      : CONFETTI[Math.floor(rnd() * CONFETTI.length)]!
    const kind = hol === 'halloween' ? 6 : balloon ? 5 : rises ? 4 : hol === 'thanksgiving' ? 1 : hol === 'stpatrick' ? (color === '#e8c34a' ? 7 : 2) : hol === 'easter' ? 3 : 0
    const size = kind === 5 ? 24 + z * 18 : kind === 6 ? 18 + z * 14 : kind === 4 ? 10 + z * 14 : kind === 0 ? 6 + z * 6 : kind === 3 ? 9 + z * 8 : 13 + z * 13
    const vy = kind === 5 ? -(22 + z * 22) : kind === 4 ? -(16 + z * 20) : kind === 6 ? 0 : kind === 0 ? 40 + z * 50 : 28 + z * 40
    return {
      x: kind === 6 ? -60 - rnd() * w : rnd() * w, y: kind === 6 ? h * (0.08 + rnd() * 0.4) : scatter ? rnd() * h : vy < 0 ? h + 40 : -30,
      z, vx: kind === 6 ? 60 + rnd() * 60 : 0, vy, rot: rnd() * TAU, vr: (rnd() - 0.5) * 2, flip: rnd() * TAU, vf: 2 + rnd() * 4, ph: rnd() * TAU, kind, color, size,
    }
  }

  const rnd = seeded(Date.now() % 100000)

  function step(dt: number) {
    const s = state!
    time += dt
    const gust = s.wind * (1 + Math.sin(time * 0.21) * 0.35 + Math.sin(time * 0.53) * 0.2)
    for (const c of clouds) {
      c.x += (6 + Math.abs(s.wind) * 30) * Math.sign(s.wind || 1) * (0.4 + c.depth * 0.8) * dt
      const cw = c.img.w
      if (c.x > w + 20) c.x = -cw - 20; else if (c.x < -cw - 20) c.x = w + 20
    }
    const floor = h - (s.ground ? groundH - 6 : 0)
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]!
      d.y += d.v * dt; d.x += gust * 260 * d.z * dt
      if (d.y > floor) {
        if (d.z > 0.7 && splashes.length < 60) splashes.push({ x: d.x, y: floor - rnd() * 6, t: 0, z: d.z })
        drops[i] = newDrop(rnd, false)
      }
    }
    splashes = splashes.filter((p) => (p.t += dt) < 0.35)
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i]!
      f.y += f.v * dt; f.x += (Math.sin(time * 0.9 + f.ph) * f.sway * 0.9 + gust * 90 * (0.4 + f.z)) * dt
      if (f.y > h + 10) flakes[i] = newFlake(rnd, false)
      else if (f.x > w + 10) f.x = -10; else if (f.x < -10) f.x = w + 10
    }
    if (s.sky === 'storm') {
      nextBolt -= dt
      if (nextBolt <= 0) { bolt = { pts: lightning(), t: 0 }; nextBolt = 5 + rnd() * 9; flash = 1 }
    }
    if (bolt && (bolt.t += dt) > 0.55) bolt = null
    flash = Math.max(0, flash - dt * 2.2)
    if (s.phase === 'day' && (s.sky === 'clear' || s.sky === 'partly') && !s.holiday) {
      nextBirds -= dt
      if (nextBirds <= 0 && !birds.length) {
        const n = 3 + Math.floor(rnd() * 4), y = h * (0.12 + rnd() * 0.3), dir = rnd() < 0.5 ? 1 : -1
        birds = Array.from({ length: n }, (_, i) => ({ x: (dir > 0 ? -40 : w + 40) - dir * (i * 22 + rnd() * 14), y: y + (i % 2 ? 1 : -1) * i * 7 + rnd() * 6, ph: rnd() * TAU, s: dir * (55 + rnd() * 10) }))
        nextBirds = 25 + rnd() * 35
      }
      for (const b of birds) { b.x += b.s * dt; b.y += Math.sin(time * 0.8 + b.ph) * 4 * dt }
      birds = birds.filter((b) => b.x > -80 && b.x < w + 80)
    }
    if (s.phase === 'night' && (s.sky === 'clear' || s.sky === 'partly')) {
      nextShoot -= dt
      if (nextShoot <= 0) { const a = 0.35 + rnd() * 0.4, dir = rnd() < 0.5 ? 1 : -1; shooting = { x: rnd() * w, y: rnd() * h * 0.35, vx: Math.cos(a) * 700 * dir, vy: Math.sin(a) * 700, t: 0 }; nextShoot = 9 + rnd() * 18 }
      if (shooting && (shooting.t += dt) > 0.9) shooting = null
    }
    // Holidays.
    const hol = s.holiday
    if (hol === 'newyear' || hol === 'july4') {
      nextRocket -= dt
      if (nextRocket <= 0) {
        const palette = hol === 'july4' ? [['#ff3b3b', '#ffffff'], ['#3b6cff', '#ffffff'], ['#ff3b3b', '#3b6cff'], ['#ffffff']] : [['#ffd36b', '#fff1c1'], ['#ff6bd6', '#ffd36b'], ['#7af0ff', '#ffffff'], ['#b88cff', '#ffd36b']]
        rockets.push({ x: w * (0.12 + rnd() * 0.76), y: h, vy: -(h * 0.9 + rnd() * h * 0.3), ty: h * (0.12 + rnd() * 0.3), color: palette[Math.floor(rnd() * palette.length)]! })
        nextRocket = 1.4 + rnd() * 2.6
      }
      for (const r of rockets) {
        r.y += r.vy * dt; r.vy *= 1 - dt * 0.9
        if (rnd() < 0.6) sparks.push({ x: r.x + (rnd() - 0.5) * 2, y: r.y, vx: (rnd() - 0.5) * 20, vy: 30, t: 0, life: 0.5, color: '#ffcf8a', trail: [] })
        if (r.y <= r.ty) {
          const n = 80 + Math.floor(rnd() * 40), sp = 190 + rnd() * 140
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rnd() * 0.1, v = sp * (0.75 + rnd() * 0.3)
            sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.4 + rnd() * 0.9, color: r.color[i % r.color.length]!, trail: [] })
          }
          r.y = -1e9
        }
      }
      rockets = rockets.filter((r) => r.y > -1e8)
      for (const p of sparks) {
        p.trail.push([p.x, p.y]); if (p.trail.length > 9) p.trail.shift()
        p.t += dt; p.vx *= 1 - dt * 1.6; p.vy = p.vy * (1 - dt * 1.6) + 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt
      }
      sparks = sparks.filter((p) => p.t < p.life)
    }
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i]!
      b.flip += b.vf * dt; b.rot += b.vr * dt
      if (b.kind === 6) { b.x += b.vx * dt; b.y += Math.sin(time * 1.4 + b.ph) * 18 * dt; if (b.x > w + 60) bits[i] = { ...newBit(rnd, hol!, false), x: -60 - rnd() * w * 1.5 }; continue }
      const flutter = b.kind === 0 ? Math.abs(Math.cos(b.flip)) * 0.6 + 0.4 : 1
      b.y += b.vy * dt * flutter
      b.x += (Math.sin(time * (b.kind === 5 ? 0.6 : 1.1) + b.ph) * (b.kind === 5 ? 10 : 30) + gust * 80) * dt
      if (b.vy > 0 ? b.y > h + 40 : b.y < -80) bits[i] = newBit(rnd, hol!, false)
    }
  }

  function lightning(): [number, number][][] {
    const out: [number, number][][] = []
    const walk = (x: number, y: number, len: number, depth: number) => {
      const pts: [number, number][] = [[x, y]]
      const steps = Math.round(len / 18)
      for (let i = 0; i < steps; i++) {
        x += (rnd() - 0.5) * 34; y += 12 + rnd() * 14; pts.push([x, y])
        if (depth < 2 && rnd() < 0.08) walk(x, y, len * 0.4, depth + 1)
      }
      out.push(pts)
    }
    walk(w * (0.15 + rnd() * 0.7), 0, h * (0.45 + rnd() * 0.3), 0)
    return out
  }

  // ---- drawing ----

  function drawSun(s: SceneState) {
    const t = s.arc ?? 0.5
    const x = lerp(w * 0.08, w * 0.92, t), y = h * (0.86 - Math.sin(t * Math.PI) * 0.78)
    const low = s.phase === 'dawn' || s.phase === 'dusk'
    const partial = s.sky === 'partly' ? 0.8 : 1
    const R = Math.min(w, h)
    g.save(); g.globalCompositeOperation = 'lighter'
    const halo = g.createRadialGradient(x, y, 0, x, y, R * 0.75)
    const hc = low ? '255 160 100' : '255 240 200'
    halo.addColorStop(0, `rgb(${hc} / ${(s.dark ? 0.2 : 0.5) * partial})`); halo.addColorStop(0.25, `rgb(${hc} / ${(s.dark ? 0.08 : 0.2) * partial})`); halo.addColorStop(1, `rgb(${hc} / 0)`)
    g.fillStyle = halo; g.fillRect(0, 0, w, h)
    // Slowly turning rays.
    g.translate(x, y); g.rotate(time * 0.02)
    for (let i = 0; i < 14; i++) {
      g.rotate(TAU / 14)
      const len = R * (0.32 + 0.1 * Math.sin(time * 0.4 + i * 1.7)), a = (s.dark ? 0.03 : 0.07) * partial
      const rg = g.createLinearGradient(0, 0, len, 0)
      rg.addColorStop(0, `rgb(${hc} / ${a})`); rg.addColorStop(1, `rgb(${hc} / 0)`)
      g.fillStyle = rg; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, -len * 0.035); g.lineTo(len, len * 0.035); g.fill()
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const r = 26
    const disc = g.createRadialGradient(x, y, 0, x, y, r * 2.4)
    disc.addColorStop(0, low ? 'rgb(255 236 200 / 1)' : 'rgb(255 255 245 / 1)'); disc.addColorStop(0.38, low ? 'rgb(255 200 140 / 0.95)' : 'rgb(255 248 220 / 0.95)'); disc.addColorStop(0.45, `rgb(${hc} / 0.35)`); disc.addColorStop(1, `rgb(${hc} / 0)`)
    g.fillStyle = disc; g.beginPath(); g.arc(x, y, r * 2.4, 0, TAU); g.fill()
    // A faint flare toward the middle of the screen.
    const fx = w / 2 - x, fy = h / 2 - y
    for (const [k, rr, al] of [[0.5, 18, 0.06], [0.8, 34, 0.04], [1.15, 12, 0.07]] as const) {
      const cx = x + fx * k, cy = y + fy * k
      const fg = g.createRadialGradient(cx, cy, 0, cx, cy, rr)
      fg.addColorStop(0, `rgb(255 230 190 / ${al * partial * (s.dark ? 0.5 : 1)})`); fg.addColorStop(1, 'rgb(255 230 190 / 0)')
      g.fillStyle = fg; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill()
    }
    g.restore()
  }

  function drawMoon(s: SceneState) {
    const t = s.arc ?? 0.35
    const x = lerp(w * 0.1, w * 0.9, t), y = h * (0.7 - Math.sin(t * Math.PI) * 0.58), r = 22
    g.save()
    const halo = g.createRadialGradient(x, y, r, x, y, r * 7)
    halo.addColorStop(0, 'rgb(210 220 255 / 0.18)'); halo.addColorStop(1, 'rgb(210 220 255 / 0)')
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 7, 0, TAU); g.fill()
    // The dark side, faintly visible (earthshine).
    g.fillStyle = 'rgb(60 70 95 / 0.55)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill()
    // The lit part: a half disc plus an ellipse for the terminator.
    const p = s.moon, waxing = p < 0.5, k = Math.cos(p * TAU) // 1 new … -1 full
    g.beginPath()
    g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !waxing)
    g.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) !== waxing ? false : true)
    g.closePath(); g.save(); g.clip()
    const face = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r)
    face.addColorStop(0, '#fbf8ea'); face.addColorStop(1, '#d9d4bf')
    g.fillStyle = face; g.fillRect(x - r, y - r, r * 2, r * 2)
    g.fillStyle = 'rgb(150 145 125 / 0.28)'
    for (const [dx, dy, rr] of [[-6, -5, 6], [5, 3, 7], [-3, 9, 4], [8, -9, 3.5], [-10, 4, 3]] as const) { g.beginPath(); g.arc(x + dx, y + dy, rr, 0, TAU); g.fill() }
    g.restore(); g.restore()
  }

  function drawStars(s: SceneState) {
    const veil = s.sky === 'partly' ? 0.55 : 1
    for (const st of stars) {
      const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * st.tw + st.ph))) * veil
      g.fillStyle = `rgb(${st.c} / ${a})`
      g.beginPath(); g.arc(st.x, st.y, st.r, 0, TAU); g.fill()
      if (st.r > 1.4) { g.globalAlpha = a * 0.35; g.drawImage(snowDot, st.x - st.r * 4, st.y - st.r * 4, st.r * 8, st.r * 8); g.globalAlpha = 1 }
    }
    if (shooting) {
      const p = shooting, f = 1 - p.t / 0.9, x = p.x + p.vx * p.t, y = p.y + p.vy * p.t
      const tg = g.createLinearGradient(x, y, x - p.vx * 0.18, y - p.vy * 0.18)
      tg.addColorStop(0, `rgb(255 255 255 / ${f})`); tg.addColorStop(1, 'rgb(255 255 255 / 0)')
      g.strokeStyle = tg; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.18, y - p.vy * 0.18); g.stroke()
    }
  }

  function drawFog(s: SceneState) {
    for (let i = 0; i < 5; i++) {
      const y = h * (0.2 + i * 0.17), dx = ((time * (8 + i * 4)) % (w * 1.6)) - w * 0.3
      const c = s.dark || s.phase === 'night' ? '190 196 210' : '255 255 255'
      for (const ox of [dx - w * 1.6, dx]) {
        const fg = g.createRadialGradient(ox + w * 0.5, y, 0, ox + w * 0.5, y, w * 0.6)
        fg.addColorStop(0, `rgb(${c} / ${s.dark ? 0.12 : 0.38})`); fg.addColorStop(1, `rgb(${c} / 0)`)
        g.save(); g.translate(0, y); g.scale(1, 0.22); g.translate(0, -y)
        g.fillStyle = fg; g.fillRect(ox - w * 0.1, y - w * 0.6, w * 1.2, w * 1.2); g.restore()
      }
    }
  }

  function drawRain(s: SceneState) {
    const night = s.dark || s.phase === 'night'
    const c = night ? '190 205 235' : '80 100 130'
    const slant = s.wind * 260
    for (const band of [0, 1, 2]) {
      g.beginPath()
      for (const d of drops) {
        if (Math.min(2, Math.floor((d.z - 0.25) / 0.25)) !== band) continue
        const k = d.len / d.v
        g.moveTo(d.x, d.y); g.lineTo(d.x - slant * d.z * k, d.y - d.len)
      }
      g.strokeStyle = `rgb(${c} / ${0.18 + band * 0.14})`; g.lineWidth = 0.7 + band * 0.45; g.stroke()
    }
    for (const p of splashes) {
      const f = p.t / 0.35
      g.strokeStyle = `rgb(${c} / ${(1 - f) * 0.5})`; g.lineWidth = 1
      g.beginPath(); g.ellipse(p.x, p.y, 2 + f * 9 * p.z, 0.8 + f * 2.2, 0, 0, TAU); g.stroke()
      g.fillStyle = `rgb(${c} / ${(1 - f) * 0.6})`
      for (const sx of [-1, 1]) { g.beginPath(); g.arc(p.x + sx * f * 8, p.y - Math.sin(f * Math.PI) * 9 * p.z, 0.9, 0, TAU); g.fill() }
    }
    // Curtains of heavier rain sweeping across.
    g.save()
    for (let k = 0; k < (s.heavy ? 3 : 2); k++) {
      const span = w * 1.8, x = ((time * (26 + k * 14) + k * span * 0.37) % span) - w * 0.4, cw = w * (0.25 + k * 0.08)
      const cg = g.createLinearGradient(x, 0, x + cw, 0)
      cg.addColorStop(0, `rgb(${c} / 0)`); cg.addColorStop(0.5, `rgb(${c} / ${s.heavy ? 0.09 : 0.06})`); cg.addColorStop(1, `rgb(${c} / 0)`)
      g.setTransform(dpr, 0, -0.18 * dpr * Math.sign(s.wind || 1), dpr, 0, 0)
      g.fillStyle = cg; g.fillRect(x, 0, cw, h)
    }
    g.restore()
    // A wet haze toward the bottom.
    const hz = g.createLinearGradient(0, h * 0.55, 0, h)
    hz.addColorStop(0, `rgb(${night ? '120 130 150' : '200 208 220'} / 0)`); hz.addColorStop(1, `rgb(${night ? '120 130 150' : '200 208 220'} / ${s.heavy ? 0.28 : 0.16})`)
    g.fillStyle = hz; g.fillRect(0, h * 0.55, w, h * 0.45)
  }

  function drawFlakes(s: SceneState) {
    const dim = s.dark || s.phase === 'night' ? 0.8 : 1
    for (const f of flakes) {
      const r = f.r * (f.z > 0.85 ? 2.2 : 1.6)
      g.globalAlpha = (0.35 + f.z * 0.6) * dim * (f.z > 0.9 ? 0.6 : 1)
      g.drawImage(snowDot, f.x - r, f.y - r, r * 2, r * 2)
    }
    g.globalAlpha = 1
  }

  function drawGround(s: SceneState) {
    const top = h - groundH, night = s.dark || s.phase === 'night'
    const wave = (x: number, k: number) => Math.sin(x / w * 5 + groundPts[0]! + k) * 5 + Math.sin(x / w * 11 + groundPts[1]!) * 3 + Math.sin(x / w * 23 + groundPts[2]! + k) * 1.5
    for (const [k, off, lit, shade] of [[1.3, -6, night ? '#7b88a6' : '#dfe8f4', night ? '#4b5672' : '#b8c7dc'], [0, 0, night ? '#aeb9d0' : '#ffffff', night ? '#6e7b98' : '#d6e2f0']] as const) {
      g.beginPath(); g.moveTo(0, h)
      for (let x = 0; x <= w; x += 12) g.lineTo(x, top + off + wave(x, k))
      g.lineTo(w, h); g.closePath()
      const gr = g.createLinearGradient(0, top - 8, 0, h)
      gr.addColorStop(0, lit); gr.addColorStop(0.35, shade); gr.addColorStop(1, lit)
      g.fillStyle = gr; g.globalAlpha = night ? 0.75 : 0.92; g.fill(); g.globalAlpha = 1
    }
    for (const gl of glints) {
      const a = Math.max(0, Math.sin(time * 1.3 + gl.ph)) ** 8
      if (a < 0.05) continue
      const y = top + wave(gl.x, 0) + 3 + gl.y * (groundH - 6)
      g.globalAlpha = a * 0.9; g.drawImage(snowDot, gl.x - 3, y - 3, 6, 6); g.globalAlpha = 1
    }
  }

  function drawBolt() {
    if (!bolt) return
    const on = bolt.t < 0.08 || (bolt.t > 0.16 && bolt.t < 0.24) || (bolt.t > 0.32 && bolt.t < 0.4)
    if (!on) return
    g.save(); g.shadowColor = 'rgb(200 210 255 / 0.9)'; g.shadowBlur = 18; g.strokeStyle = 'rgb(245 248 255 / 0.95)'
    bolt.pts.forEach((pts, i) => {
      g.lineWidth = i === bolt!.pts.length - 1 ? 2.4 : 1.1
      g.beginPath(); pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke()
    })
    g.restore()
  }

  function drawBirds(s: SceneState) {
    g.strokeStyle = s.dark ? 'rgb(20 24 34 / 0.6)' : 'rgb(40 48 64 / 0.55)'; g.lineWidth = 1.4; g.lineCap = 'round'
    for (const b of birds) {
      const flap = Math.sin(time * 9 + b.ph) * 4, sz = 7
      g.beginPath(); g.moveTo(b.x - sz, b.y - flap); g.quadraticCurveTo(b.x - sz * 0.4, b.y - flap * 0.3 - 2, b.x, b.y)
      g.quadraticCurveTo(b.x + sz * 0.4, b.y - flap * 0.3 - 2, b.x + sz, b.y - flap); g.stroke()
    }
  }

  function heart(x: number, y: number, s: number) {
    g.beginPath(); g.moveTo(x, y + s * 0.3)
    g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3)
    g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.75, x, y + s)
    g.bezierCurveTo(x, y + s * 0.75, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3)
    g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); g.closePath()
  }

  function drawBits(s: SceneState) {
    for (const b of bits) {
      g.save(); g.translate(b.x, b.y)
      const depthA = 0.45 + b.z * 0.5
      if (b.kind === 5) { // balloon
        const sw = Math.sin(time * 1.2 + b.ph) * 0.08
        g.rotate(sw)
        g.strokeStyle = 'rgb(120 120 130 / 0.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, b.size * 0.62)
        for (let i = 1; i <= 8; i++) g.lineTo(Math.sin(time * 2 + b.ph + i * 0.7) * 3, b.size * 0.62 + i * b.size * 0.22)
        g.stroke()
        const bg = g.createRadialGradient(-b.size * 0.15, -b.size * 0.2, b.size * 0.05, 0, 0, b.size * 0.62)
        bg.addColorStop(0, 'rgb(255 255 255 / 0.85)'); bg.addColorStop(0.18, b.color); bg.addColorStop(1, shadeOf(b.color))
        g.globalAlpha = 0.85 * depthA + 0.1; g.fillStyle = bg
        g.beginPath(); g.ellipse(0, 0, b.size * 0.46, b.size * 0.58, 0, 0, TAU); g.fill()
        g.beginPath(); g.moveTo(-3, b.size * 0.56); g.lineTo(3, b.size * 0.56); g.lineTo(0, b.size * 0.64); g.fill()
      } else if (b.kind === 6) { // bat
        const flap = Math.sin(time * 14 + b.ph), s2 = b.size
        g.fillStyle = s.dark ? 'rgb(8 6 14 / 0.85)' : 'rgb(30 22 40 / 0.75)'
        g.beginPath(); g.ellipse(0, 0, s2 * 0.14, s2 * 0.22, 0, 0, TAU); g.fill()
        for (const side of [-1, 1]) {
          g.beginPath(); g.moveTo(0, -s2 * 0.05)
          g.quadraticCurveTo(side * s2 * 0.5, -s2 * (0.5 * flap + 0.2), side * s2, -s2 * 0.4 * flap)
          g.quadraticCurveTo(side * s2 * 0.8, s2 * 0.05, side * s2 * 0.62, s2 * 0.12 - s2 * 0.2 * flap)
          g.quadraticCurveTo(side * s2 * 0.45, 0, side * s2 * 0.3, s2 * 0.15 - s2 * 0.1 * flap)
          g.quadraticCurveTo(side * s2 * 0.18, s2 * 0.05, 0, s2 * 0.1); g.fill()
        }
      } else {
        g.rotate(b.rot)
        const sx = b.kind === 4 ? 1 : Math.cos(b.flip)
        g.scale(sx, 1); g.globalAlpha = depthA
        const back = sx < 0
        g.fillStyle = back ? shadeOf(b.color) : b.color
        if (b.kind === 0) g.fillRect(-b.size / 2, -b.size * 0.3, b.size, b.size * 0.6)
        else if (b.kind === 1) leaf(b.size, g.fillStyle as string)
        else if (b.kind === 2) shamrock(b.size)
        else if (b.kind === 3) petal(b.size)
        else if (b.kind === 4) { heart(0, -b.size / 2, b.size); const hg = g.createRadialGradient(-b.size * 0.15, -b.size * 0.25, 0, 0, 0, b.size * 0.8); hg.addColorStop(0, 'rgb(255 255 255 / 0.6)'); hg.addColorStop(0.3, b.color); hg.addColorStop(1, shadeOf(b.color)); g.fillStyle = hg; g.fill() }
        else if (b.kind === 7) { g.globalAlpha = depthA * Math.max(0, Math.sin(time * 2 + b.ph)); g.fillStyle = '#ffe07a'; star4(b.size * 0.5) }
      }
      g.restore()
    }
  }
  function leaf(s: number, color: string) {
    // A maple-ish leaf: five points and a stem.
    g.beginPath()
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? s * 0.28 : s * 0.55 * (i === 0 || i === 10 ? 1 : 0.85)
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    g.closePath(); g.fill()
    g.strokeStyle = shadeOf(color); g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s * 0.45); g.lineTo(0, s * 0.6); g.stroke()
  }
  function shamrock(s: number) {
    for (let i = 0; i < 3; i++) { g.save(); g.rotate((i / 3) * TAU); heart(0, -s * 0.5, s * 0.5); g.fill(); g.restore() }
    g.strokeStyle = g.fillStyle as string; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.2, s * 0.3, s * 0.1, s * 0.55); g.stroke()
  }
  function petal(s: number) {
    g.beginPath(); g.moveTo(0, -s * 0.5)
    g.bezierCurveTo(s * 0.45, -s * 0.3, s * 0.35, s * 0.4, 0, s * 0.5)
    g.bezierCurveTo(-s * 0.35, s * 0.4, -s * 0.45, -s * 0.3, 0, -s * 0.5); g.fill()
    g.fillStyle = 'rgb(255 255 255 / 0.35)'; g.beginPath(); g.ellipse(-s * 0.08, -s * 0.1, s * 0.08, s * 0.25, 0, 0, TAU); g.fill()
  }
  function star4(r: number) {
    g.beginPath()
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rr = i % 2 ? r * 0.25 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) }
    g.closePath(); g.fill()
  }

  function drawFireworks(s: SceneState) {
    g.save(); if (s.dark || s.phase === 'night') g.globalCompositeOperation = 'lighter'
    g.lineCap = 'round'
    for (const p of sparks) {
      const f = 1 - p.t / p.life, crackle = p.t > p.life * 0.6 ? (Math.sin(p.t * 60 + p.x) > 0 ? 1 : 0.3) : 1
      g.strokeStyle = p.color; g.globalAlpha = f * crackle * (s.dark || s.phase === 'night' ? 1 : 0.85); g.lineWidth = 2.2
      g.beginPath(); p.trail.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(p.x, p.y); g.stroke()
    }
    g.restore()
  }

  function drawBokeh() {
    g.save(); g.globalCompositeOperation = state!.dark || state!.phase === 'night' ? 'lighter' : 'source-over'
    for (const b of bokeh) {
      const a = 0.12 + 0.1 * Math.sin(time * 0.7 + b.ph), y = b.y + Math.sin(time * 0.15 + b.ph) * 10
      const bg = g.createRadialGradient(b.x, y, 0, b.x, y, b.r)
      bg.addColorStop(0, `rgb(${b.c} / ${a})`); bg.addColorStop(0.8, `rgb(${b.c} / ${a * 0.9})`); bg.addColorStop(1, `rgb(${b.c} / 0)`)
      g.fillStyle = bg; g.beginPath(); g.arc(b.x, y, b.r, 0, TAU); g.fill()
    }
    g.restore()
  }

  function drawHalloweenMist() {
    const m = g.createLinearGradient(0, h * 0.6, 0, h)
    m.addColorStop(0, 'rgb(255 120 30 / 0)'); m.addColorStop(1, `rgb(255 120 30 / ${0.1 + 0.04 * Math.sin(time * 0.5)})`)
    g.fillStyle = m; g.fillRect(0, h * 0.6, w, h * 0.4)
  }

  function frame(dt: number) {
    const s = state
    if (!s) return
    if (dt > 0) step(Math.min(dt, 0.05))
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    const sunUp = s.phase && s.phase !== 'night' && (s.sky === 'clear' || s.sky === 'partly')
    if (s.phase === 'night' && (s.sky === 'clear' || s.sky === 'partly')) { drawStars(s); drawMoon(s) }
    if (sunUp) drawSun(s)
    if (s.holiday === 'christmas') drawBokeh()
    if (deck) {
      const x = -((time * 4) % deck.w)
      g.globalAlpha = s.sky === 'cloudy' ? 0.55 : 0.8
      g.drawImage(deck.img, x, -deck.h * 0.45, deck.w, deck.h); g.drawImage(deck.img, x + deck.w, -deck.h * 0.45, deck.w, deck.h)
      g.globalAlpha = 1
    }
    for (const c of clouds) { g.globalAlpha = c.alpha; g.drawImage(c.img.img, c.x, c.y, c.img.w, c.img.h) }
    g.globalAlpha = 1
    if (flash > 0) { g.fillStyle = `rgb(220 228 255 / ${flash * 0.35})`; g.fillRect(0, 0, w, h) }
    drawBolt()
    if (s.sky === 'fog') drawFog(s)
    if (birds.length) drawBirds(s)
    if (s.holiday === 'newyear' || s.holiday === 'july4') drawFireworks(s)
    if (s.holiday === 'halloween') drawHalloweenMist()
    if (bits.length) drawBits(s)
    if (drops.length) drawRain(s)
    if (flakes.length) drawFlakes(s)
    if (s.ground) drawGround(s)
    if (fading && prev) {
      prevT += dt
      if (prevT >= CROSSFADE) fading = false
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - prevT / CROSSFADE; g.drawImage(prev, 0, 0, canvas.width, canvas.height); g.globalAlpha = 1 }
    }
  }

  function loop(now: number) {
    raf = requestAnimationFrame(loop)
    if (document.hidden) { last = now; return }
    const dt = last ? (now - last) / 1000 : 0
    last = now
    frame(dt)
  }

  window.addEventListener('resize', resize)
  return {
    set(next: SceneState) {
      const rebuild = !state || (['sky', 'phase', 'heavy', 'holiday', 'dark'] as const).some((k) => state![k] !== next[k])
      state = next
      if (rebuild && state && w && !next.still) {
        prev ??= document.createElement('canvas')
        prev.width = canvas.width; prev.height = canvas.height
        const pg = prev.getContext('2d')!
        pg.clearRect(0, 0, prev.width, prev.height); pg.drawImage(canvas, 0, 0); prevT = 0; fading = true
      }
      if (!w) resize(); else if (rebuild) build()
      cancelAnimationFrame(raf); last = 0
      if (next.still) { time = 20; frame(0) } else raf = requestAnimationFrame(loop)
    },
    destroy() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize) },
  }
}

function shadeOf(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.round(v * 0.68)
  return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`
}

/** 0 new → 0.5 full, from a known new moon and the synodic month. */
export function moonPhase(d: Date) {
  const days = (d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000
  const p = (days / 29.530588853) % 1
  return p < 0 ? p + 1 : p
}

