import type { ReactNode } from 'react'

/**
 * A setting. Its explanation (`info`, or a plain-text `detail`) sits in an ⓘ bubble by the title, shown on
 * hover or tap, as in Tally's settings. A `detail` that isn't plain text (a status, a search box) stays in view.
 */
export function Row({ title, detail, info, children }: { title: string; detail?: ReactNode; info?: ReactNode; children?: ReactNode }) {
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

/** ⓘ: its text on hover, or on tap (it takes focus) on phones. */
export function InfoTip({ children }: { children: ReactNode }) {
  return (
    <span className="info-tip" tabIndex={0} role="note">
      <span aria-hidden>i</span>
      <span className="info-tip-text">{children}</span>
    </span>
  )
}
