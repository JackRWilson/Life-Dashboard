import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { moduleById, type ModuleId } from '@/core/modules'

export function PageHeader({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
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
