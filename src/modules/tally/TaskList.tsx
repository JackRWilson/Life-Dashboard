import { Plus, Repeat2, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { formatTime, type DateKey } from '@/core/dates'
import { Check } from '@/ui/ui'
import { useTasks, type Task } from './TasksProvider'

const UNDO_FOR = 8000

/** A day's tasks: tick, rename in place, delete and add. */
export function TaskList({ date }: { date: DateKey }) {
  const tasks = useTasks()
  const [title, setTitle] = useState('')
  const [removed, setRemoved] = useState<{ message: string; undo(): void } | null>(null)

  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), UNDO_FOR)
    return () => clearTimeout(timer)
  }, [removed])

  if (tasks.status !== 'ready') return null
  const items = tasks.on(date)

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    tasks.add(date, title.trim())
    setTitle('')
  }

  return (
    <>
      {items.length > 0 && (
        <ul className="rows tasks">
          {items.map((t) => (
            <TaskRow
              key={`${t.kind} ${t.id}`}
              task={t}
              readOnly={tasks.readOnly}
              onToggle={() => tasks.setDone(t, !t.done)}
              onRename={(title) => tasks.rename(t, title)}
              onRemove={() => setRemoved({
                message: t.kind === 'rec' ? `Skipped “${t.title}” this day.` : `Deleted “${t.title}”.`,
                undo: tasks.remove(t),
              })}
            />
          ))}
        </ul>
      )}
      <div className="list-end">
        {removed && (
          <p className="undo" role="status">
            <span>{removed.message}</span>
            <button className="text-btn" onClick={() => { removed.undo(); setRemoved(null) }}>Undo</button>
          </p>
        )}
        {!tasks.readOnly && (
          <form className="add-row" onSubmit={add}>
            <Plus size={18} aria-hidden />
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" aria-label="Add a task" maxLength={500} />
          </form>
        )}
      </div>
    </>
  )
}

function TaskRow({ task, readOnly, onToggle, onRename, onRemove }: {
  task: Task
  readOnly: boolean
  onToggle(): void
  onRename(title: string): void
  onRemove(): void
}) {
  // null while not being edited, so changes from elsewhere show through.
  const [draft, setDraft] = useState<string | null>(null)
  const repeats = task.kind === 'rec'
  const commit = () => {
    const next = draft?.trim()
    if (next && next !== task.title) onRename(next)
    setDraft(null)
  }
  return (
    <li data-done={task.done || undefined}>
      <Check checked={task.done} label={task.title} disabled={readOnly} onChange={onToggle} />
      <input
        className="inline-edit grow"
        aria-label={`Rename ${task.title}`}
        title={repeats ? `${task.title}\nRepeats. Renaming changes this day and later ones.` : task.title}
        value={draft ?? task.title}
        readOnly={readOnly}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
      {repeats && <Repeat2 className="muted-icon" size={15} role="img" aria-label="Repeats" />}
      {task.time && <span className="muted">{formatTime(task.time)}</span>}
      {task.tag && <span className="tag-dot" role="img" aria-label={`Tag: ${task.tag.name}`} title={task.tag.name} style={{ background: task.tag.color }} />}
      {!readOnly && (
        <button type="button" className="icon-btn row-action" onClick={onRemove}
          aria-label={repeats ? `Skip ${task.title} this day` : `Delete ${task.title}`} title={repeats ? 'Skip this day' : 'Delete'}>
          <X size={16} />
        </button>
      )}
    </li>
  )
}
