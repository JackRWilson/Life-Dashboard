import type { ReactNode } from 'react'

export function Row({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      {/* The detail is a div: some hold a control, which a paragraph can't. */}
      <div className="grow"><b>{title}</b>{detail && <div className="muted">{detail}</div>}</div>
      {children}
    </li>
  )
}
