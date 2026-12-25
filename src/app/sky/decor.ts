/**
 * What sits on the cards' top edges, drawn as small repeating SVG strips: snow settled on top (with a few
 * icicles) in the cold, and each holiday's string along the top (lights on a pine garland, tinsel, bunting,
 * hearts, autumn leaves, orange and purple lights with a spider). Everything stays inside the card, so the top
 * bar never clips it; the bulbs twinkle and the bunting sways unless the device asks for less motion.
 */
import type { HolidayId } from '@/core/holidays'

const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const f = (n: number) => Math.round(n * 10) / 10
const seeded = (seed: number) => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

export const SNOW_W = 160, SNOW_H = 18
export function snowCap(): string {
  const P = (x: number, k: number, ph: number) => Math.sin((x / SNOW_W) * Math.PI * 2 * k + ph)
  const top: string[] = [], bottom: string[] = []
  for (let x = 0; x <= SNOW_W; x += 4) top.push(`${x},${f(5 + P(x, 2, 0.4) * 1.8 + P(x, 5, 1.3) * 0.9 + P(x, 9, 2) * 0.4)}`)
  for (let x = SNOW_W; x >= 0; x -= 4) bottom.push(`${x},${f(10.5 + P(x, 3, 1) * 1.2 + P(x, 7, 0.2) * 0.6)}`)
  const icicle = (x: number, len: number) => `<path d="M${x - 2} 10.5 Q${x} ${10.5 + len * 0.5} ${x} ${10.5 + len} Q${x + 0.4} ${10.5 + len * 0.5} ${x + 2} 10.5Z" fill="url(#i)"/>`
  return url(`<svg xmlns="http://www.w3.org/2000/svg" width="${SNOW_W}" height="${SNOW_H}" viewBox="0 0 ${SNOW_W} ${SNOW_H}">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f4f8fd"/><stop offset="1" stop-color="#cfdcec"/></linearGradient>
<linearGradient id="i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef5ff"/><stop offset="1" stop-color="#bcd6f5" stop-opacity=".5"/></linearGradient></defs>
${icicle(38, 6)}${icicle(44, 3.5)}${icicle(117, 5)}
<polygon points="${top.join(' ')} ${bottom.join(' ')}" fill="url(#s)"/>
<polyline points="${top.join(' ')}" fill="none" stroke="#fff" stroke-width="1"/>
<polyline points="${bottom.join(' ')}" fill="none" stroke="#9fb3cc" stroke-opacity=".45" stroke-width=".6"/>
<circle cx="27" cy="6" r=".7" fill="#fff"/><circle cx="92" cy="5" r=".6" fill="#fff"/><circle cx="141" cy="7" r=".7" fill="#fff"/>
</svg>`)
}

export const STRIP_W = 80, STRIP_H = 20
const SWAG = 80, SAG = 10
/** A point along a swag that hangs from (x0, 2) to (x0 + 80, 2). */
const on = (x0: number, t: number): [number, number] => [x0 + SWAG * t, f((1 - t) * (1 - t) * 2 + 2 * (1 - t) * t * SAG + t * t * 2)]
const wire = (color: string, width: number, extra = '') => [0].map((i) => `<path d="M${i * SWAG} 2 Q${i * SWAG + SWAG / 2} ${SAG} ${(i + 1) * SWAG} 2" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`).join('')
const hooks = (color: string) => [0, 1].map((i) => `<circle cx="${i * SWAG}" cy="2" r="1.6" fill="${color}"/>`).join('')
const points = (per: number) => [0].flatMap((s) => Array.from({ length: per }, (_, i) => ({ s, i, t: (i + 0.5) / per })))
const swing = (x: number, y: number, deg: number, dur: number, begin: number, still: boolean) =>
  still ? '' : `<animateTransform attributeName="transform" type="rotate" values="${-deg} ${x} ${y};${deg} ${x} ${y};${-deg} ${x} ${y}" dur="${f(dur)}s" begin="${f(-begin)}s" repeatCount="indefinite"/>`
const twinkle = (lo: number, hi: number, dur: number, begin: number, still: boolean) =>
  still ? '' : `<animate attributeName="opacity" values="${hi};${lo};${hi}" dur="${f(dur)}s" begin="${f(-begin)}s" repeatCount="indefinite"/>`

function bulbs(colors: string[], wireColor: string, still: boolean, rnd: () => number) {
  return points(5).map(({ s, t }, n) => {
    const [x, y] = on(s * SWAG, t), c = colors[(n + s) % colors.length]!, dur = 1.6 + rnd() * 2.4, b = rnd() * 4
    return `<g><rect x="${f(x - 1.1)}" y="${f(y - 0.5)}" width="2.2" height="2.2" rx=".4" fill="${wireColor}"/>
<circle cx="${x}" cy="${f(y + 4.5)}" r="5.5" fill="url(#g${n % colors.length})">${twinkle(0.15, 0.9, dur, b, still)}</circle>
<ellipse cx="${x}" cy="${f(y + 4.3)}" rx="1.9" ry="2.8" fill="${c}"/><ellipse cx="${f(x - 0.6)}" cy="${f(y + 3.4)}" rx=".5" ry=".9" fill="#fff" opacity=".7"/></g>`

  }).join('')
}
const glows = (colors: string[]) => colors.map((c, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${c}" stop-opacity=".9"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')

function pennants(colors: string[], still: boolean, rnd: () => number) {
  return points(3).map(({ s, t }, n) => {
    const [x1, y1] = on(s * SWAG, t - 0.12), [x2, y2] = on(s * SWAG, t + 0.12), mx = (x1 + x2) / 2, my = (y1 + y2) / 2
    const c = colors[(n * 2 + s) % colors.length]!
    return `<g><path d="M${x1} ${y1} L${x2} ${y2} L${f(mx)} ${f(my + 9)}Z" fill="${c}" stroke="rgb(0 0 0 / .12)" stroke-width=".5"/>
<path d="M${x1} ${y1} L${x2} ${y2} L${f(mx + 1)} ${f(my + 2.5)}Z" fill="#fff" opacity=".18"/>${swing(mx, my, 4, 3 + rnd() * 2, rnd() * 4, still)}</g>`
  }).join('')
}

const heartPath = (x: number, y: number, s: number) =>
  `M${x} ${f(y + s * 0.3)} C${x} ${y} ${f(x - s * 0.5)} ${y} ${f(x - s * 0.5)} ${f(y + s * 0.3)} C${f(x - s * 0.5)} ${f(y + s * 0.6)} ${x} ${f(y + s * 0.75)} ${x} ${f(y + s)} C${x} ${f(y + s * 0.75)} ${f(x + s * 0.5)} ${f(y + s * 0.6)} ${f(x + s * 0.5)} ${f(y + s * 0.3)} C${f(x + s * 0.5)} ${y} ${x} ${y} ${x} ${f(y + s * 0.3)}Z`
const leafPath = (x: number, y: number, s: number) => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? s * 0.28 : s * 0.55; return `${f(x + Math.cos(a) * r)},${f(y + Math.sin(a) * r)}` })
  return `<polygon points="${pts.join(' ')}"/>`
}

/** The background for the string along the top of the cards for a holiday: one swag, repeated to fit. */
export function holidayStrip(id: HolidayId, still: boolean): string {
  const rnd = seeded(11)
  const twine = '#a7865f'
  let body = '', defs = '', extra = ''
  switch (id) {
    case 'christmas': {
      const colors = ['#ff4040', '#ffc83d', '#4fa8ff', '#4fdc72', '#ff7ad1']
      defs = glows(colors)
      body = wire('#1c5e2e', 4.2, 'stroke-linecap="round"') + wire('#2f8a45', 5, 'stroke-dasharray="1 1.6" stroke-linecap="round" opacity=".9"') + wire('#5fb06b', 2.4, 'stroke-dasharray=".6 2.4" opacity=".7"')
        + [0].map((s) => { const [x, y] = on(s * SWAG, 0.5); return `<circle cx="${x - 3}" cy="${y + 1}" r="1.6" fill="#c8102e"/><circle cx="${x + 1}" cy="${y + 2}" r="1.6" fill="#d81b36"/><circle cx="${x - 1}" cy="${y - 1}" r="1.4" fill="#b00d25"/>` }).join('')
        + bulbs(colors, '#3a3a3a', still, rnd) + [0, 1].map((i) => `<path d="M${i * SWAG - 4} 0 L${i * SWAG} 3 L${i * SWAG + 4} 0 L${i * SWAG + 2} 6 L${i * SWAG} 3 L${i * SWAG - 2} 6Z" fill="#c8102e"/>`).join('')
      break
    }
    case 'halloween': {
      const colors = ['#ff8a1f', '#a35cff', '#7dff6a']
      defs = glows(colors)
      const [sx, sy] = on(0, 0.62)
      body = wire('#1b1b1b', 1) + bulbs(colors, '#111', still, rnd)
      extra = `<g><line x1="${sx}" y1="${sy}" x2="${sx}" y2="${sy + 9}" stroke="#ccc" stroke-width=".4"/><g fill="#141414" stroke="#141414" stroke-width=".5">
<ellipse cx="${sx}" cy="${sy + 10}" rx="1.6" ry="2"/><circle cx="${sx}" cy="${sy + 12.4}" r="1.2"/>
${[-1, 1].map((d) => [0, 1, 2].map((k) => `<path d="M${sx} ${sy + 10 + k * 0.8} q${d * 2} ${-1.5 + k} ${d * 3.4} ${0.6 + k * 1.2}" fill="none"/>`).join('')).join('')}</g>
${still ? '' : `<animateTransform attributeName="transform" type="translate" values="0 0;0 3;0 0" dur="4.5s" repeatCount="indefinite"/>`}</g>`
      break
    }
    case 'valentine': {
      body = wire(twine, 0.8) + hooks(twine) + points(4).map(({ s, t }, n) => {
        const [x, y] = on(s * SWAG, t), c = ['#e63950', '#ff8fa3', '#c9184a'][n % 3]!
        return `<g><line x1="${x}" y1="${y}" x2="${x}" y2="${y + 3}" stroke="${twine}" stroke-width=".5"/><path d="${heartPath(x, y + 3, 7)}" fill="${c}"/><path d="${heartPath(x - 1.2, y + 4, 2.4)}" fill="#fff" opacity=".35"/>${swing(x, y, 7, 2.6 + rnd() * 1.6, rnd() * 3, still)}</g>`
      }).join('')
      break
    }
    case 'thanksgiving': {
      const colors = ['#b83a1b', '#d8571f', '#e8892a', '#c9a227', '#8f2d14']
      body = wire(twine, 0.9) + hooks(twine) + points(5).map(({ s, t }, n) => {
        const [x, y] = on(s * SWAG, t), c = colors[(n * 3 + s) % colors.length]!
        return `<g fill="${c}" transform="rotate(${f((rnd() - 0.5) * 50)} ${x} ${y + 5})">${leafPath(x, y + 5, 9)}<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 9}" stroke="rgb(0 0 0 / .25)" stroke-width=".5"/>${swing(x, y, 6, 3 + rnd() * 2, rnd() * 3, still)}</g>`
      }).join('')
      break
    }
    case 'newyear': {
      defs = `<linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#b8860b"/><stop offset=".5" stop-color="#ffe9a8"/><stop offset="1" stop-color="#c9a227"/></linearGradient>`
      body = wire('url(#gold)', 3, 'stroke-dasharray="0.8 0.6"') + wire('#fff4cc', 1, 'opacity=".6"')
        + points(3).map(({ s, t }, n) => {
          const [x, y] = on(s * SWAG, t), c = n % 2 ? '#d9d9e0' : '#e6c35c', len = 3 + (n % 3) * 2
          return `<g><line x1="${x}" y1="${y}" x2="${x}" y2="${y + len}" stroke="#c9a227" stroke-width=".4"/><circle cx="${x}" cy="${y + len + 2.6}" r="2.6" fill="${c}"/><circle cx="${x - 0.8}" cy="${y + len + 1.8}" r=".8" fill="#fff" opacity=".8"/>${swing(x, y, 6, 3 + rnd() * 2, rnd() * 3, still)}</g>`
        }).join('')
        + points(4).map(({ s, t }) => { const [x, y] = on(s * SWAG, t + 0.05); return `<path d="M${x} ${y - 2.5} L${x + 0.6} ${y - 0.6} L${x + 2.5} ${y} L${x + 0.6} ${y + 0.6} L${x} ${y + 2.5} L${x - 0.6} ${y + 0.6} L${x - 2.5} ${y} L${x - 0.6} ${y - 0.6}Z" fill="#fff">${twinkle(0, 1, 1.4 + rnd() * 2, rnd() * 3, still)}</path>` }).join('')
      break
    }
    default: {
      const colors = id === 'stpatrick' ? ['#1f8a3b', '#f4f1e6', '#e8a33a'] : id === 'easter' ? ['#ffc8dd', '#bde0fe', '#fff1a8', '#c8f7c5', '#e2c6ff'] : id === 'july4' ? ['#c8102e', '#f5f5f5', '#1f3c88'] : ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5']
      body = wire(twine, 0.8) + hooks(twine) + pennants(colors, still, rnd)
    }
  }
  const svg = (inner: string) => url(`<svg xmlns="http://www.w3.org/2000/svg" width="${STRIP_W}" height="${STRIP_H}" viewBox="0 0 ${STRIP_W} ${STRIP_H}"><defs>${defs}</defs>${inner}</svg>`)
  const size = `0 0 / ${STRIP_W}px ${STRIP_H}px`
  return (extra ? `${svg(extra)} ${size} no-repeat, ` : '') + `${svg(body)} ${size} round no-repeat`
}
