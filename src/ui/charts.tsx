import { Table2 } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

/** Small SVG charts: one axis each, a tooltip on hover or arrow keys, and a table view. */

const M = { top: 12, right: 12, bottom: 26, left: 50 }

export interface Series {
  name: string
  /** A CSS color, normally var(--series-n). It belongs to the series, not its position. */
  color: string
  values: (number | null)[]
  /** Colors each point by its value, and puts a dot on every point. */
  pointColor?(v: number): string
  /** Colors the line by height, and shades the area under it the same way: value and color, any order. */
  gradient?: { value: number; color: string }[]
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** Round tick values that cover min to max. */
export function ticks(min: number, max: number, count = 4): number[] {
  if (min === max) return ticks(min - 1, max + 1, count)
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= raw)! * mag
  const start = Math.floor(min / step + 1e-9)
  const end = Math.ceil(max / step - 1e-9)
  return Array.from({ length: end - start + 1 }, (_, i) => Number(((start + i) * step).toPrecision(12)))
}

const extent = (values: (number | null)[]): [number, number] => {
  const known = values.filter((v) => v !== null)
  return known.length ? [Math.min(...known), Math.max(...known)] : [0, 1]
}

/** Needs at least two values. */
export function Sparkline({ values }: { values: number[] }) {
  const [min, max] = extent(values)
  const x = (i: number) => 4 + (i / (values.length - 1)) * 92
  const y = (v: number) => 24 - ((v - min) / (max - min || 1)) * 20
  return (
    <svg className="sparkline" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden>
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      {/* A zero-length round-capped line stays circular when the chart is stretched. */}
      <path d={`M${x(values.length - 1)} ${y(values.at(-1)!)}h0`} />
    </svg>
  )
}

interface FrameProps {
  title: string
  subtitle?: string
  legend?: { name: string; color: string }[]
  table: { head: string[]; rows: ReactNode[][] }
  children: ReactNode
}

/** Title, legend and a switch between the chart and its numbers. */
export function ChartFrame({ title, subtitle, legend, table, children }: FrameProps) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className="card chart">
      <header className="card-header">
        <div><h2>{title}</h2>{subtitle && <p className="muted">{subtitle}</p>}</div>
        <div className="card-aside">
          <button className="icon-btn" aria-pressed={asTable} aria-label={`Show ${title} as a table`} title="Show as table" onClick={() => setAsTable(!asTable)}>
            <Table2 size={18} />
          </button>
        </div>
      </header>
      {asTable ? (
        <div className="table-scroll" tabIndex={0} role="region" aria-label={`${title} data`}>
          <table>
            <thead><tr>{table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c ?? '–'}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <>
          {legend && legend.length > 1 && (
            <ul className="legend">{legend.map((s) => <li key={s.name}><i style={{ background: s.color }} />{s.name}</li>)}</ul>
          )}
          {children}
        </>
      )}
    </section>
  )
}

interface PlotProps {
  label: string
  height?: number
  yTicks: number[]
  format(v: number): string
  formatTick?(v: number): string
  labels: string[]
  /** Horizontal center of item i, given the plot width. */
  center(i: number, width: number): number
  tooltip(i: number): ReactNode
  children(ctx: { width: number; y(v: number): number; base: number; active: number | null }): ReactNode
}

/** Axes and the shared hover and keyboard behavior for charts with a category x axis. */
function Plot({ label, height = 200, yTicks, format, formatTick = format, labels, center, tooltip, children }: PlotProps) {
  const [ref, full] = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const width = Math.max(0, full - M.left - M.right)
  const inner = height - M.top - M.bottom
  const [lo, hi] = [yTicks[0]!, yTicks.at(-1)!]
  const y = (v: number) => inner - ((v - lo) / (hi - lo)) * inner
  const n = labels.length
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(width / 70))))
  const shown = active !== null && active < n ? active : null

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - M.left
    let best = 0
    for (let i = 1; i < n; i++) if (Math.abs(center(i, width) - px) < Math.abs(center(best, width) - px)) best = i
    setActive(best)
  }
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by) return
    e.preventDefault()
    setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1 - by) + by)))
  }

  return (
    <div className="plot" ref={ref} style={{ height }}>
      {width > 0 && (
        <svg width={full} height={height} role="img" aria-label={`${label}. Use the arrow keys to read values.`} tabIndex={0}
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={onKey}>
          <g transform={`translate(${M.left},${M.top})`}>
            {yTicks.map((t) => (
              <g key={t}>
                <line className={t === lo ? 'axis' : 'grid'} x2={width} y1={y(t)} y2={y(t)} />
                <text className="tick" x={-8} y={y(t)} dy="0.32em" textAnchor="end">{formatTick(t)}</text>
              </g>
            ))}
            {labels.map((l, i) => (n - 1 - i) % every === 0 && (
              <text key={i} className="tick" x={center(i, width)} y={inner + 18} textAnchor={center(i, width) > width - 20 ? 'end' : 'middle'}>{l}</text>
            ))}
            {children({ width, y, base: inner, active: shown })}
          </g>
        </svg>
      )}
      {shown !== null && (
        <Tooltip x={M.left + center(shown, width)} full={full}><b>{labels[shown]}</b>{tooltip(shown)}</Tooltip>
      )}
    </div>
  )
}

function Tooltip({ x, y = 0, full, children }: { x: number; y?: number; full: number; children: ReactNode }) {
  const right = x > full / 2
  return (
    <div className="tooltip" role="status" style={{ top: y, ...(right ? { right: full - x + 12 } : { left: x + 12 }) }}>{children}</div>
  )
}

const tipRow = (name: string, color: string, value: string) => (
  <span key={name} className="tip-row"><i style={{ background: color }} />{name}<b>{value}</b></span>
)

interface TimeChartProps {
  title: string
  subtitle?: string
  labels: string[]
  series: Series[]
  format?(v: number): string
  height?: number
}

const plain = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 1 })

const tableOf = (labels: string[], series: Series[], format: (v: number) => string) => ({
  head: ['Date', ...series.map((s) => s.name)],
  rows: labels.map((l, i) => [l, ...series.map((s) => { const v = s.values[i]; return v == null ? null : format(v) })]).reverse(),
})

/** Columns from zero; more than one series stacks. */
export function ColumnChart({ title, subtitle, labels, series, format = plain, height }: TimeChartProps) {
  const totals = labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0))
  const n = labels.length
  const center = (i: number, w: number) => ((i + 0.5) * w) / n
  return (
    <ChartFrame title={title} subtitle={subtitle} legend={series} table={tableOf(labels, series, format)}>
      <Plot label={title} height={height} labels={labels} center={center} format={format} yTicks={ticks(0, Math.max(1, ...totals))}
        tooltip={(i) => (
          <>
            {series.map((s) => tipRow(s.name, s.color, format(s.values[i] ?? 0)))}
            {series.length > 1 && <span className="tip-row total">Total<b>{format(totals[i]!)}</b></span>}
          </>
        )}>
        {({ width, y, base, active }) => labels.map((_, i) => {
          const bar = Math.min(24, (width / n) * 0.7)
          const x = center(i, width) - bar / 2
          let sum = 0
          const top = series.findLastIndex((s) => (s.values[i] ?? 0) > 0)
          return (
            <g key={i} opacity={active === null || active === i ? 1 : 0.5}>
              {series.map((s, k) => {
                const v = s.values[i] ?? 0
                if (!v) return null
                const y1 = y(sum)
                sum += v
                const y0 = y(sum)
                // 2px gap between stacked segments; only the top one is rounded.
                const h = Math.max(1, y1 - y0 - (y1 < base ? 2 : 0))
                const r = k === top ? Math.min(4, h, bar / 2) : 0
                return <path key={s.name} fill={s.color} d={`M${x},${y0 + h}v${r - h}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />
              })}
            </g>
          )
        })}
      </Plot>
    </ChartFrame>
  )
}

export function LineChart({ title, subtitle, labels, series, format = plain, height, ticks: fixed, formatTick, connect }: TimeChartProps & {
  /** For values on a fixed scale. */
  ticks?: number[]
  formatTick?(v: number): string
  /** Draws the line across missing values, for things that are only measured now and then. */
  connect?: boolean
}) {
  const n = labels.length
  const center = (i: number, w: number) => (n > 1 ? (i * w) / (n - 1) : w / 2)
  const uid = useId().replace(/:/g, '')
  return (
    <ChartFrame title={title} subtitle={subtitle} legend={series} table={tableOf(labels, series, format)}>
      <Plot label={title} height={height} labels={labels} center={center} format={format} formatTick={formatTick}
        yTicks={fixed ?? ticks(...extent(series.flatMap((s) => s.values)))}
        tooltip={(i) => series.map((s) => tipRow(s.name, s.values[i] != null && s.pointColor ? s.pointColor(s.values[i]!) : s.color, s.values[i] == null ? 'No data' : format(s.values[i]!)))}>
        {({ width, y, base, active }) => (
          <>
            {active !== null && <line className="crosshair" x1={center(active, width)} x2={center(active, width)} y2={base} />}
            {series.map((s) => {
              let pen = 'M'
              const d = s.values.map((v, i) => {
                if (v === null) { if (!connect) pen = 'M'; return '' }
                const point = `${pen}${center(i, width).toFixed(1)},${y(v).toFixed(1)}`
                pen = 'L'
                return point
              }).join('')
              const at = active ?? s.values.findLastIndex((v) => v !== null)
              const v = s.values[at]
              const id = `${uid}-${s.name.replace(/\W/g, '')}`
              const known = s.values.flatMap((v, i) => (v === null ? [] : [[center(i, width), y(v)] as const]))
              const stops = s.gradient && [...s.gradient].sort((a, b) => b.value - a.value)
              const [top, bottom] = stops ? [y(stops[0]!.value), y(stops.at(-1)!.value)] : [0, 0]
              return (
                <g key={s.name}>
                  {stops && (
                    <defs>
                      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top} y2={bottom}>
                        {stops.map((g) => <stop key={g.value} offset={(y(g.value) - top) / (bottom - top || 1)} stopColor={g.color} />)}
                      </linearGradient>
                      {/* The shade fades out toward the bottom, so it tints the area without painting it. */}
                      <linearGradient id={`${id}-area`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top} y2={bottom}>
                        {stops.map((g) => { const at = (y(g.value) - top) / (bottom - top || 1); return <stop key={g.value} offset={at} stopColor={g.color} stopOpacity={0.38 * (1 - at) ** 1.4} /> })}
                      </linearGradient>
                    </defs>
                  )}
                  {stops && known.length > 1 && (
                    <path className="area" fill={`url(#${id}-area)`} d={`M${known.map(([x, yy]) => `${x.toFixed(1)},${yy.toFixed(1)}`).join('L')}L${known.at(-1)![0].toFixed(1)},${base}L${known[0]![0].toFixed(1)},${base}Z`} />
                  )}
                  <path className="line" d={d} stroke={stops ? `url(#${id})` : s.color} />
                  {/* A value with gaps on both sides has no line to show it. */}
                  {s.values.map((v, i) => v !== null && i !== at && (s.pointColor || (connect ? s.values.includes(null) : s.values[i - 1] == null && s.values[i + 1] == null)) && (
                    <circle key={i} className="dot" cx={center(i, width)} cy={y(v)} r={s.pointColor && n <= 24 ? 4.5 : 3.5} fill={s.pointColor?.(v) ?? s.color} />
                  ))}
                  {v != null && <circle className="dot" cx={center(at, width)} cy={y(v)} r={s.pointColor && n <= 24 ? 6 : 4.5} fill={s.pointColor?.(v) ?? s.color} />}
                </g>
              )
            })}
          </>
        )}
      </Plot>
    </ChartFrame>
  )
}

export interface Point { label: string; x: number; y: number }

export function ScatterChart({ title, subtitle, points, xName, yName, formatX = plain, formatY = plain, height = 320 }: {
  title: string
  subtitle?: string
  points: Point[]
  xName: string
  yName: string
  formatX?(v: number): string
  formatY?(v: number): string
  height?: number
}) {
  const [ref, full] = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const m = { ...M, left: 58, bottom: 44, top: 26 }
  const width = Math.max(0, full - m.left - m.right)
  const inner = height - m.top - m.bottom
  const xt = ticks(...extent(points.map((p) => p.x)), width < 500 ? 3 : 6)
  const yt = ticks(...extent(points.map((p) => p.y)))
  const x = (v: number) => ((v - xt[0]!) / (xt.at(-1)! - xt[0]!)) * width
  const y = (v: number) => inner - ((v - yt[0]!) / (yt.at(-1)! - yt[0]!)) * inner
  const point = active === null ? undefined : points[active]

  // The nearest point within reach, so the target is bigger than the dot.
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const [px, py] = [e.clientX - box.left - m.left, e.clientY - box.top - m.top]
    let best: number | null = null
    let distance = 24
    points.forEach((p, i) => {
      const d = Math.hypot(x(p.x) - px, y(p.y) - py)
      if (d < distance) [best, distance] = [i, d]
    })
    setActive(best)
  }
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by || !points.length) return
    e.preventDefault()
    setActive((i) => ((i ?? -by) + by + points.length) % points.length)
  }

  return (
    <ChartFrame title={title} subtitle={subtitle}
      table={{ head: ['Date', xName, yName], rows: points.map((p) => [p.label, formatX(p.x), formatY(p.y)]).reverse() }}>
      <div className="plot" ref={ref} style={{ height }}>
        {width > 0 && points.length > 0 && (
          <svg width={full} height={height} role="img" tabIndex={0} aria-label={`${title}. Use the arrow keys to read points.`}
            onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={onKey}>
            <text className="tick" x={0} y={12}>{yName}</text>
            <g transform={`translate(${m.left},${m.top})`}>
              {yt.map((t) => (
                <g key={t}>
                  <line className={t === yt[0] ? 'axis' : 'grid'} x2={width} y1={y(t)} y2={y(t)} />
                  <text className="tick" x={-8} y={y(t)} dy="0.32em" textAnchor="end">{formatY(t)}</text>
                </g>
              ))}
              {xt.map((t, i) => <text key={t} className="tick" x={x(t)} y={inner + 18} textAnchor={i === xt.length - 1 ? 'end' : 'middle'}>{formatX(t)}</text>)}
              <text className="tick" x={width / 2} y={inner + 38} textAnchor="middle">{xName}</text>
              {points.map((p, i) => (
                <circle key={p.label} className="dot" cx={x(p.x)} cy={y(p.y)} r={i === active ? 7 : 5} fill="var(--series-1)" />
              ))}
            </g>
          </svg>
        )}
        {point && (
          <Tooltip x={m.left + x(point.x)} y={Math.max(0, Math.min(height - 90, y(point.y)))} full={full}>
            <b>{point.label}</b>
            <span className="tip-row">{xName}<b>{formatX(point.x)}</b></span>
            <span className="tip-row">{yName}<b>{formatY(point.y)}</b></span>
          </Tooltip>
        )}
      </div>
    </ChartFrame>
  )
}
