import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Figure } from './CountUp'

export interface Fact {
  label: string
  value: ReactNode
  note?: ReactNode
  /** Change since the period before, in the figure's own units; up is better unless `lowerIsBetter`. */
  trend?: { by: number; text: string; lowerIsBetter?: boolean } | null
}

/**
 * The top of a tab, as Tempo's greeting and readiness are: a picture of today (a ring, a face), a headline,
 * and a few figures with how they've moved. Tinted with the app's own color (--app, from data-module).
 */
export function Hero({ visual, eyebrow, title, sub, facts = [], children }: {
  visual?: ReactNode
  eyebrow?: ReactNode
  title: ReactNode
  sub?: ReactNode
  facts?: Fact[]
  children?: ReactNode
}) {
  return (
    <section className="hero">
      {visual && <div className="hero-visual">{visual}</div>}
      <div className="hero-main">
        {eyebrow && <p className="hero-eyebrow">{eyebrow}</p>}
        <h2 className="hero-title">{title}</h2>
        {sub && <p className="hero-sub">{sub}</p>}
        {children}
      </div>
      {facts.length > 0 && (
        <dl className="hero-facts">
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd><b><Figure>{f.value}</Figure></b>{f.trend && <Trend {...f.trend} />}</dd>
              {f.note && <dd className="hero-note">{f.note}</dd>}
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/** ↗ +6% in green when things got better, ↘ in red when worse, → when about the same. */
export function Trend({ by, text, lowerIsBetter }: { by: number; text: string; lowerIsBetter?: boolean }) {
  const flat = Math.abs(by) < 1e-9
  const good = flat ? null : (by > 0) !== Boolean(lowerIsBetter)
  const Icon = flat ? ArrowRight : by > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className="trend" data-good={good === null ? undefined : good} title="Compared with the period before">
      <Icon size={14} strokeWidth={2.4} aria-hidden />{text}
    </span>
  )
}
