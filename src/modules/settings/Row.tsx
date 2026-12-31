import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/**
 * A setting. Its explanation (`info`, or a plain-text `detail`) sits in an ⓘ bubble by the title, shown on
 * hover or tap, as in Tally's settings. A `detail` that isn't plain text (a status, a search box) stays in view.
 */
export function Row({ title, detail, info, children }: { title: ReactNode; detail?: ReactNode; info?: ReactNode; children?: ReactNode }) {
  const tip = info ?? (typeof detail === 'string' ? detail : null)
  const shown = typeof detail === 'string' ? null : detail
  return (
    <li>
      {/* The detail is a div: some hold a control, which a paragraph can't. */}
      <div className="grow">
        <b>{title}</b>{tip && <InfoTip>{tip}</InfoTip>}
        {shown && <div className="muted">{shown}</div>}
      </div>
      {children}
    </li>
  )
}

/**
 * ⓘ: its text on hover, or on tap on phones; a second tap (or a tap anywhere else) puts it away. The bubble is
 * out of the layout while closed (so it never widens a phone's page) and, once open, kept inside the screen.
 */
export function InfoTip({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const text = useRef<HTMLSpanElement>(null)
  const fit = () => {
    const el = text.current
    if (!el) return
    el.style.translate = ''
    const r = el.getBoundingClientRect(), over = r.right - (document.documentElement.clientWidth - 8)
    if (r.width && over > 0) el.style.translate = `${-Math.min(over, r.left - 8)}px 0`
  }
  useLayoutEffect(() => { if (open) fit() }, [open])
  return (
    <span className="info-tip" tabIndex={0} role="note" data-open={open || undefined} onMouseEnter={() => requestAnimationFrame(fit)}
      onClick={(e) => { if (open) e.currentTarget.blur(); setOpen(!open) }}
      onBlur={() => setOpen(false)} onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(!open) } }}>
      <span aria-hidden>i</span>
      <span className="info-tip-text" ref={text}>{children}</span>
    </span>
  )
}
