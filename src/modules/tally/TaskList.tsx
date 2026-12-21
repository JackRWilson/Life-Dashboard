import { Plus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { formatTime, type DateKey } from '@/core/dates'
import { Check } from '@/ui/ui'
import { useTasks, type Task } from './tasks'

/** A day's tasks: tick, rename in place, delete and add. */
export function TaskList({ date }: { date: DateKey }) {
  const tasks = useTasks()
  const [title, setTitle] = useState('')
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
            <TaskRow key={t.id} task={t} onToggle={() => tasks.edit(t.id, { done: !t.done })}
              onRename={(title) => tasks.edit(t.id, { title })} onRemove={() => tasks.remove(t.id)} />
          ))}
        </ul>
      )}
      <form className="add-row" onSubmit={add}>
        <Plus size={18} aria-hidden />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" aria-label="Add a task" maxLength={200} />
      </form>
    </>
  )
}

function TaskRow({ task, onToggle, onRename, onRemove }: {
  task: Task
  onToggle(): void
  onRename(title: string): void
  onRemove(): void
}) {
  // null while not being edited, so changes from elsewhere show through.
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const next = draft?.trim()
    if (next && next !== task.title) onRename(next)
    setDraft(null)
  }
  return (
    <li data-done={task.done || undefined}>
      <Check checked={task.done} label={task.title} onChange={onToggle} />
      <input
        className="inline-edit grow"
        aria-label={`Rename ${task.title}`}
        value={draft ?? task.title}
        maxLength={200}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
      {task.time && <span className="muted">{formatTime(task.time)}</span>}
      <button type="button" className="icon-btn row-action" aria-label={`Delete ${task.title}`} onClick={onRemove}><X size={16} /></button>
    </li>
  )
}
