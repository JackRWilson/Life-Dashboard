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
      <span>{children}</span>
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

export interface Dot { x: number; y: number; tip: string; color?: string }

/** Points joined by a line on a fixed scale, for today's moods by hour or the next day's temperatures. */
export function MiniLine({ dots, xMin, xMax, yMin, yMax, label, height = 64, ticks }: {
  dots: Dot[]; xMin: number; xMax: number; yMin: number; yMax: number; label: string; height?: number
  /** Labels along the bottom at these x positions. */
  ticks?: { x: number; label: string }[]
}) {
  const W = 300, pad = 6
  const x = (v: number) => pad + ((v - xMin) / (xMax - xMin || 1)) * (W - 2 * pad)
  const y = (v: number) => pad + (1 - (v - yMin) / (yMax - yMin || 1)) * (height - 2 * pad)
  const path = dots.map((d, i) => `${i ? 'L' : 'M'}${x(d.x).toFixed(1)},${y(d.y).toFixed(1)}`).join('')
  return (
    <figure className="mini-line" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
        <line x1={pad} x2={W - pad} y1={y((yMin + yMax) / 2)} y2={y((yMin + yMax) / 2)} className="mini-grid" />
        {dots.length > 1 && <path d={path} className="mini-path" />}
        {dots.map((d, i) => (
          <circle key={i} cx={x(d.x)} cy={y(d.y)} r={4} className="mini-dot" style={d.color ? { fill: d.color } : undefined}>
            <title>{d.tip}</title>
          </circle>
        ))}
      </svg>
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
      <b className="kpi-value">{value}</b>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  )
}
