import { Plus, Repeat2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { formatTime, type DateKey } from '@/core/dates'
import { Check } from '@/ui/ui'
import { useTasks, type Task } from './TasksProvider'

/** A day's tasks: tick, open one in Tally's editor, and add. */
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

function TaskRow({ task, readOnly, onToggle, onOpen }: {
  task: Task
  readOnly: boolean
  onToggle(): void
  onOpen(): void
}) {
  const repeats = task.kind === 'rec'
  return (
    <li data-done={task.done || undefined}>
      <Check checked={task.done} label={task.title} disabled={readOnly} onChange={onToggle} />
      <button type="button" className="task-open grow" disabled={readOnly} onClick={onOpen}
        title={readOnly ? task.title : `${task.title}\nTap to edit in Tally`}>
        {task.title}
      </button>
      {repeats && <Repeat2 className="muted-icon" size={15} role="img" aria-label="Repeats" />}
      {task.time && <span className="muted">{formatTime(task.time)}</span>}
      {task.tag && <span className="tag-dot" role="img" aria-label={`Tag: ${task.tag.name}`} title={task.tag.name} style={{ background: task.tag.color }} />}
    </li>
  )
}
