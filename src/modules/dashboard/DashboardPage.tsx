import { ArrowLeft, ArrowRight, Check, EyeOff, Plus, SlidersHorizontal } from 'lucide-react'
import { HomeStatus } from '@/app/PageStatus'
import { useEffect, useState } from 'react'
import { formatDate, formatMinutes, useToday, weekStart } from '@/core/dates'
import { ensureSampleWeek, useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { useMeals } from '@/modules/plateful'
import { PageHeader } from '@/ui/ui'
import { WidgetBoundary } from '@/ui/WidgetBoundary'
import { useLayout } from './widgets'

function useDaySummary(today: string) {
  const tasks = useTasks()
  const { done, total } = tasks.counts(today)
  const left = total - done
  const training = useWorkouts()
  const workouts = training.on(today).filter((w) => !w.optional || w.done)
  const toDo = workouts.filter((w) => !w.done)
  const names = (toDo.length ? toDo : workouts).map((w) => w.title.toLowerCase()).join(' and ')
  const meal = useMeals().on(today).at(-1)
  const text = [
    tasks.status === 'ready' && (left ? `${left} ${left === 1 ? 'task' : 'tasks'} left` : total ? 'All tasks done' : 'No tasks today'),
    training.status === 'ready' && (!workouts.length ? 'rest day' : toDo.length ? `${names} for ${formatMinutes(toDo.reduce((n, w) => n + w.minutes, 0))}` : `${names} completed`),
    meal && `${meal.name.toLowerCase()} to cook`,
  ].filter(Boolean).join(', ')
  return text && text.charAt(0).toUpperCase() + text.slice(1) + '.'
}

export function DashboardPage() {
  const today = useToday()
  const layout = useLayout()
  const [editing, setEditing] = useState(false)
  const [dragging, setDragging] = useState<string | null>(null)
  const summary = useDaySummary(today)

  useEffect(() => ensureSampleWeek(weekStart(today)), [today])

  return (
    <>
      <HomeStatus />
      <PageHeader
        title={formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}
        actions={
          <>
            {editing && <button className="btn quiet" onClick={layout.reset}>Reset layout</button>}
            <button className={`btn ${editing ? 'primary' : ''}`} aria-pressed={editing} onClick={() => setEditing(!editing)}>
              {editing ? <><Check size={18} aria-hidden />Done</> : <><SlidersHorizontal size={18} aria-hidden />Customize</>}
            </button>
          </>
        }
      >
        {editing ? 'Drag widgets or use the arrows to reorder them.' : summary}
      </PageHeader>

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
        {layout.visible.map(({ id, name, span, component: Component }, i) => (
          <div
            key={id}
            className="widget"
            data-span={span}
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
                <button className="icon-btn" aria-label={`Move ${name} later`} disabled={i === layout.visible.length - 1} onClick={() => layout.step(id, 1)}><ArrowRight size={18} /></button>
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
