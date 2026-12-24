import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { moduleById, moduleByPath, type ModuleId } from '@/core/modules'

/**
 * The top of every page, laid out like Tally's: the app's name on the left, the page's own title in
 * the middle, its actions on the right. `children` is a line of detail under it.
 */
/** `lead`: the title is the page's headline, large on the left in place of the app's name (Home's date). */
/** `headline`: on phones the bar shows this instead of the app's name, big, as Tempo's "2 workouts left". */
export function PageHeader({ title, children, actions, tools, lead, headline, center }: { title: string; children?: ReactNode; actions?: ReactNode; tools?: ReactNode; lead?: boolean; headline?: ReactNode; /** Fills the middle of the bar in place of the title. */ center?: ReactNode }) {
  const { pathname } = useLocation()
  const info = moduleByPath(pathname)
  const named = !info || info.name === title
  if (lead) {
    return (
      <>
        <header className="topbar topbar-lead">
          <h1 className="topbar-headline">{title}</h1>
          <div className="topbar-right">{actions}</div>
        </header>
        {children && <p className="page-sub">{children}</p>}
      </>
    )
  }
  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          {info && <span className="brand"><info.icon size={20} strokeWidth={2} aria-hidden />{named ? <h1>{title}</h1> : info.name}</span>}
          {tools}
        </div>
        {center ? <div className="topbar-center">{center}</div> : named ? <span /> : <h1 className="topbar-title">{title}</h1>}
        <p className="topbar-phone" aria-hidden>{headline ?? title}</p>
        <div className="topbar-right">{actions}</div>
      </header>
      {children && <p className="page-sub">{children}</p>}
    </>
  )
}

/** Marks placeholder data, so it is never mistaken for the real thing. */
export const SampleTag = () => <span className="tag" title="Placeholder until this source is connected">Sample</span>

interface CardProps {
  title: string
  /** Links the title to the module that owns the data, and sets the accent color. */
  module?: ModuleId
  sample?: boolean
  aside?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, module, sample, aside, className = '', children }: CardProps) {
  const info = module && moduleById(module)
  return (
    <section className={`card ${className}`} data-module={module}>
      <header className="card-header">
        {info && <info.icon className="card-icon" size={18} aria-hidden />}
        <h2>{info ? <Link to={info.path} viewTransition>{title}</Link> : title}</h2>
        {sample && <SampleTag />}
        {aside && <div className="card-aside">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

export function Check({ checked, label, disabled, onChange }: { checked: boolean; label: string; disabled?: boolean; onChange(): void }) {
  return <input type="checkbox" className="check" checked={checked} disabled={disabled} onChange={onChange} aria-label={label} />
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: NoInfer<T>; label: string }[]
  onChange(value: NoInfer<T>): void
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A page's views as a bar along the bottom on phones, like Tally's Calendar and Notes: `top` goes above each label. */
export function BottomTabs<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: NoInfer<T>; label: string; top: ReactNode; name?: string }[]
  onChange(value: NoInfer<T>): void
}) {
  return (
    <nav className="bottom-tabs" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-label={o.name} aria-current={o.value === value || undefined} onClick={() => onChange(o.value)}>
          <span className="bottom-tabs-top" aria-hidden>{o.top}</span>{o.label}
        </button>
      ))}
    </nav>
  )
}

export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="dialog-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
