import { useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { TaskList } from './TaskList'
import { useTasks } from './tasks'

export function TasksWidget() {
  const today = useToday()
  const tasks = useTasks()
  const items = tasks.on(today)
  return (
    <Card title="Tasks" module="tally" sample={tasks.sample} className="fill"
      aside={items.length > 0 && <span className="muted">{items.filter((t) => t.done).length} of {items.length} done</span>}>
      <TaskList date={today} />
    </Card>
  )
}
