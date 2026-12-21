import type { ReactNode } from 'react'

export function Row({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <div className="grow"><b>{title}</b>{detail && <p className="muted">{detail}</p>}</div>
      {children}
    </li>
  )
}
