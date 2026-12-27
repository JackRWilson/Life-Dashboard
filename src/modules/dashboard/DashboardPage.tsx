import { ArrowLeft, ArrowRight, Check, EyeOff, GripVertical, Plus, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { HomeStatus } from '@/app/PageStatus'
import { useEffect, useState } from 'react'
import { formatDate, useToday, weekStart } from '@/core/dates'
import { ensureSampleWeek } from '@/modules/tally'
import { PageHeader } from '@/ui/ui'
import { WidgetBoundary } from '@/ui/WidgetBoundary'
import { HomeKpis } from './HomeKpis'
import { Notifications } from './Notifications'
import { useWidgetDrag } from './useWidgetDrag'
import { useLayout } from './widgets'

const areaOf = ({ row, rows, col, cols }: { row: number; rows: number; col: number; cols: number }) => `${row} / ${col} / span ${rows} / span ${cols}`

export function DashboardPage() {
  const today = useToday()
  const layout = useLayout()
  const [editing, setEditing] = useState(false)
  /** Once arranging has begun, widgets no longer rise in as on arrival. */
  const [settled, setSettled] = useState(false)
  const { grid, dragging, drop, onPointerDown } = useWidgetDrag({
    layoutKey: layout.placed.map((p) => [p.item.id, p.row, p.rows, p.col, p.cols].join()).join(';'),
    columns: layout.columns,
    lineOf: layout.lineOf,
    onDrop: layout.drop,
  })
  const slot = layout.placed.find((p) => p.item.id === dragging)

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
            <button className={`btn ${editing ? 'primary' : ''}`} aria-label={editing ? 'Done' : 'Customize'} aria-pressed={editing} onClick={() => { setEditing(!editing); setSettled(true) }}>
              {editing ? <><Check size={18} aria-hidden /><span className="btn-text">Done</span></> : <><SlidersHorizontal size={18} aria-hidden /><span className="btn-text">Customize</span></>}
            </button>
          </>
        }
      >
        {editing && (layout.columns > 2
          ? 'Drop a widget beside another to share its line, or between two lines to give it its own. Each line always fills the width, with up to four widgets.'
          : 'Drag a widget by its title to where you want it, or use its arrows. This order is for small screens; a computer keeps its own layout.')}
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

      <div ref={grid} className="dashboard" data-editing={editing || undefined} data-settled={settled || undefined}>
        {slot && <div className="widget-slot" style={{ gridArea: areaOf(slot) }} aria-hidden />}
        {drop && <div className="drop-mark" style={drop.mark} aria-hidden />}
        {layout.placed.map(({ item: { id, name, component: Component }, ...place }, i) => (
          <div
            key={id}
            className="widget"
            data-id={id}
            style={{ '--i': i, gridArea: areaOf(place) } as React.CSSProperties}
            data-dragging={dragging === id || undefined}
            onPointerDown={editing ? (e) => onPointerDown(e, id) : undefined}
          >
            {editing && (
              <div className="widget-tools">
                <GripVertical className="muted-icon" size={18} aria-hidden /><b>{name}</b>
                <button className="icon-btn" aria-label={`Move ${name} earlier`} disabled={!layout.canStep(id, -1)} onClick={() => layout.step(id, -1)}><ArrowLeft size={18} /></button>
                <button className="icon-btn" aria-label={`Move ${name} later`} disabled={!layout.canStep(id, 1)} onClick={() => layout.step(id, 1)}><ArrowRight size={18} /></button>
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
