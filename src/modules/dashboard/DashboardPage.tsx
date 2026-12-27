import { ArrowLeft, ArrowRight, Check, EyeOff, Plus, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { HomeStatus } from '@/app/PageStatus'
import { useEffect, useState } from 'react'
import { formatDate, useToday, weekStart } from '@/core/dates'
import { ensureSampleWeek } from '@/modules/tally'
import { PageHeader } from '@/ui/ui'
import { WidgetBoundary } from '@/ui/WidgetBoundary'
import { HomeKpis } from './HomeKpis'
import { Notifications } from './Notifications'
import { useArranged } from './widgets'

export function DashboardPage() {
  const today = useToday()
  const layout = useArranged()
  const [editing, setEditing] = useState(false)
  const [dragging, setDragging] = useState<string | null>(null)

  useEffect(() => ensureSampleWeek(weekStart(today)), [today])

  return (
    <>
      <HomeStatus />
      <PageHeader
        title={formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}
        lead
        actions={
          <>
            {/* Icons alone on phones (the words are hidden there), so they say what they do. */}
            {!editing && <Notifications />}
            {editing && <button className="btn quiet" aria-label="Reset layout" onClick={layout.reset}><RotateCcw size={18} aria-hidden /><span className="btn-text">Reset layout</span></button>}
            <button className={`btn ${editing ? 'primary' : ''}`} aria-label={editing ? 'Done' : 'Customize'} aria-pressed={editing} onClick={() => setEditing(!editing)}>
              {editing ? <><Check size={18} aria-hidden /><span className="btn-text">Done</span></> : <><SlidersHorizontal size={18} aria-hidden /><span className="btn-text">Customize</span></>}
            </button>
          </>
        }
      >
        {editing && 'Drag widgets or use the arrows to reorder them.'}
      </PageHeader>

      {!editing && <HomeKpis />}

      {editing && layout.hidden.length > 0 && (
        <div className="notice">
          <p>Hidden widgets</p>
          <div className="actions">
            {layout.hidden.map((w) => (
              <button key={w.id} className="btn" onClick={() => layout.setVisible(w.id, true)}><Plus size={16} aria-hidden />{w.name}</button>
            ))}
          </div>
        </div>
      )}

      {!layout.visible.length && !editing && (
        <div className="empty"><h2>Every widget is hidden</h2><p>Choose Customize to bring some back.</p></div>
      )}

      <div className="dashboard" data-editing={editing || undefined}>
        {layout.placed.map(({ item: { id, name, component: Component }, row, rows, col, cols }, i) => (
          <div
            key={id}
            className="widget"
            style={{ '--i': i, ...(layout.columns > 1 && { gridArea: `${row} / ${col} / span ${rows} / span ${cols}` }) } as React.CSSProperties}
            data-dragging={dragging === id || undefined}
            draggable={editing}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDragging(id) }}
            onDragEnd={() => setDragging(null)}
            onDragOver={(e) => { if (dragging) e.preventDefault() }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragging) layout.moveTo(dragging, id)
              setDragging(null)
            }}
          >
            {editing && (
              <div className="widget-tools">
                <b>{name}</b>
                <button className="icon-btn" aria-label={`Move ${name} earlier`} disabled={i === 0} onClick={() => layout.step(id, -1)}><ArrowLeft size={18} /></button>
                <button className="icon-btn" aria-label={`Move ${name} later`} disabled={i === layout.placed.length - 1} onClick={() => layout.step(id, 1)}><ArrowRight size={18} /></button>
                <button className="icon-btn" aria-label={`Hide ${name}`} onClick={() => layout.setVisible(id, false)}><EyeOff size={18} /></button>
              </div>
            )}
            {/* While arranging, the contents are not interactive. */}
            <div className="widget-body" inert={editing}><WidgetBoundary name={name}><Component /></WidgetBoundary></div>
          </div>
        ))}
      </div>
    </>
  )
}
