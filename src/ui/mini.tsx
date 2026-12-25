import { useState } from 'react'
import { Figure } from './CountUp'

/**
 * Small charts for Home's widgets: one glance, no axes to read. Each mark has a tooltip, and each chart a
 * text alternative. Larger charts with axes and tables are in charts.tsx.
 */

/** A ring that fills with a share, with the figure inside. */
export function Ring({ value, label, children, color = 'var(--accent)' }: { value: number | null; label: string; children: React.ReactNode; color?: string }) {
  const r = 22, c = 2 * Math.PI * r, share = Math.max(0, Math.min(1, value ?? 0))
  return (
    <div className="ring" role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 56 56" aria-hidden>
        <circle cx="28" cy="28" r={r} className="ring-track" />
        {value !== null && <circle cx="28" cy="28" r={r} className="ring-fill" stroke={color} strokeDasharray={`${share * c} ${c}`} transform="rotate(-90 28 28)" />}
      </svg>
      <span><Figure>{children}</Figure></span>
    </div>
  )
}

export interface Bar { label: string; value: number | null; tip: string; color?: string; now?: boolean }

/** Columns along a short run of days. Empty days are a faint stub, so they read as "nothing", not zero. */
export function MiniBars({ bars, max, label, height = 56 }: { bars: Bar[]; max: number; label: string; height?: number }) {
  const w = 100 / bars.length
  return (
    <figure className="mini-bars" aria-label={label}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label={label}>
        {bars.map((b, i) => {
          const h = b.value === null ? 2 : Math.max(2, (b.value / (max || 1)) * (height - 2))
          return (
            <rect key={i} x={i * w + w * 0.18} width={w * 0.64} y={height - h} height={h} rx={1.2}
              className={b.value === null ? 'bar-empty' : 'bar'} data-now={b.now || undefined} style={b.color ? { fill: b.color } : undefined}>
              <title>{b.tip}</title>
            </rect>
          )
        })}
      </svg>
      <figcaption className="mini-labels" style={{ gridTemplateColumns: `repeat(${bars.length}, 1fr)` }}>
        {bars.map((b, i) => <span key={i} data-now={b.now || undefined}>{b.label}</span>)}
      </figcaption>
    </figure>
  )
}

/** `above` is a small label over the point (the hour); `now` marks the point for the present. */
export interface Dot { x: number; y: number; tip: string; color?: string; above?: string; now?: boolean }

/** Points joined by a line on a fixed scale, for today's moods by hour or the next day's temperatures. */
export function MiniLine({ dots, xMin, xMax, yMin, yMax, label, height = 64, ticks, dividers }: {
  dots: Dot[]; xMin: number; xMax: number; yMin: number; yMax: number; label: string; height?: number
  /** Labels along the bottom at these x positions. */
  ticks?: { x: number; label: string }[]
  /** Dotted lines down the chart at these x positions, such as where one day turns into the next. */
  dividers?: number[]
}) {
  const W = 300, pad = 6
  // Room over the points for their labels, and at the sides for a label centered on the first or last point.
  const labeled = dots.some((d) => d.above)
  const top = pad + (labeled ? 11 : 0), side = labeled ? 10 : pad
  const x = (v: number) => side + ((Math.min(xMax, Math.max(xMin, v)) - xMin) / (xMax - xMin || 1)) * (W - 2 * side)
  const y = (v: number) => top + (1 - (v - yMin) / (yMax - yMin || 1)) * (height - top - pad)
  const path = dots.map((d, i) => `${i ? 'L' : 'M'}${x(d.x).toFixed(1)},${y(d.y).toFixed(1)}`).join('')
  // Hovering anywhere picks the nearest point at once: a line down to it and its value, no waiting for a tooltip.
  const [at, setAt] = useState<number | null>(null)
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * W
    let best = 0
    dots.forEach((d, i) => { if (Math.abs(x(d.x) - px) < Math.abs(x(dots[best]!.x) - px)) best = i })
    setAt(dots.length ? best : null)
  }
  const hit = at === null ? null : dots[at] ?? null
  return (
    <figure className="mini-line" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} onPointerMove={pick} onPointerLeave={() => setAt(null)}>
        <line x1={pad} x2={W - pad} y1={y((yMin + yMax) / 2)} y2={y((yMin + yMax) / 2)} className="mini-grid" />
        {dividers?.map((v) => <line key={v} x1={x(v)} x2={x(v)} y1={0} y2={height} className="mini-divider" />)}
        {dots.length > 1 && <path d={path} className="mini-path" />}
        {hit && <line x1={x(hit.x)} x2={x(hit.x)} y1={0} y2={height} className="mini-cross" />}
        {dots.map((d, i) => (
          <g key={i} className={d.now ? 'mini-now' : undefined}>
            {d.above && <text x={x(d.x)} y={y(d.y) - 7} className="mini-above">{d.above}</text>}
            <circle cx={x(d.x)} cy={y(d.y)} r={d.now ? 5 : i === at ? 4 : 3} className="mini-dot" style={d.color ? { fill: d.color } : undefined} />
          </g>
        ))}
        <rect x={0} y={0} width={W} height={height} fill="transparent" />
      </svg>
      {hit && <span className="mini-tip" role="status" style={{ left: `${(x(hit.x) / W) * 100}%`, translate: `${-Math.min(100, Math.max(0, ((x(hit.x) / W) - 0.1) / 0.8 * 100))}% 0`, transform: "none" }}>{hit.tip}</span>}
      {ticks && (
        <figcaption className="mini-ticks">
          {ticks.map((t) => <span key={t.x} style={{ left: `${(x(t.x) / W) * 100}%` }}>{t.label}</span>)}
        </figcaption>
      )}
    </figure>
  )
}

/** A figure with its name, for a row of key numbers. */
export function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <b className="kpi-value"><Figure>{value}</Figure></b>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  )
}
