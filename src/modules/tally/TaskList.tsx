import { Plus, Repeat2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { formatTime, type DateKey } from '@/core/dates'
import { Check } from '@/ui/ui'
import { useTasks, type Task } from './TasksProvider'

/** A day's tasks: tick, rename in place (one tap), open in Tally's editor (two taps), and add. */
export function TaskList({ date }: { date: DateKey }) {
  const tasks = useTasks()
  const [title, setTitle] = useState('')
  const navigate = useNavigate()

  if (tasks.status !== 'ready') return null
  const items = tasks.on(date)

  // Tally's own editor, over this page. Samples (signed out) aren't in Tally: go there instead.
  const open = (t: Task) => {
    const toTally = () => void navigate('/tally', { viewTransition: true })
    if (tasks.sample) { toTally(); return }
    void import('./TallyPage').then((m) => m.editTallyTask(t)).then((ok) => { if (!ok) toTally() }, toTally)
  }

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
              onOpen={() => open(t)}
            />
          ))}
        </ul>
      )}
      <div className="list-end">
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

/** Two taps this close together open Tally's editor; one tap edits the name in place. */
const DOUBLE_TAP_MS = 350

function TaskRow({ task, readOnly, onToggle, onRename, onOpen }: {
  task: Task
  readOnly: boolean
  onToggle(): void
  onRename(title: string): void
  onOpen(): void
}) {
  // null while not being edited, so changes from elsewhere show through.
  const [draft, setDraft] = useState<string | null>(null)
  const lastTap = useRef(0)
  const repeats = task.kind === 'rec'
  const commit = () => {
    const next = draft?.trim()
    if (next && next !== task.title) onRename(next)
    setDraft(null)
  }
  // Counted by hand: phones don't send a double click for a double tap.
  const tap = (e: React.PointerEvent<HTMLInputElement>) => {
    if (readOnly || e.button !== 0) return
    if (e.timeStamp - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0
      setDraft(null) // the editor has the name now
      e.currentTarget.blur()
      onOpen()
    } else lastTap.current = e.timeStamp
  }
  return (
    <li data-done={task.done || undefined}>
      <Check checked={task.done} label={task.title} disabled={readOnly} onChange={onToggle} />
      <input
        className="inline-edit grow"
        aria-label={`Rename ${task.title}`}
        title={readOnly ? task.title : `${task.title}\nDouble-click for everything else in Tally${repeats ? '. Repeats: renaming changes this day and later ones.' : ''}`}
        value={draft ?? task.title}
        readOnly={readOnly}
        onPointerUp={tap}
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
    </li>
  )
}
