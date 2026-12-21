import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { moduleById, type ModuleId } from '@/core/modules'

/** Says plainly that an app has not been brought in yet, and links to the original. */
export function AppPending({ app, children }: { app: ModuleId; children: ReactNode }) {
  const { name, standaloneUrl } = moduleById(app)
  return (
    <div className="notice">
      <p>{children}</p>
      <a className="btn" href={standaloneUrl} target="_blank" rel="noreferrer">Open {name}<ExternalLink size={16} aria-hidden /></a>
    </div>
  )
}
