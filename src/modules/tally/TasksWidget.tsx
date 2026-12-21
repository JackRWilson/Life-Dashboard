import { useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { TaskList } from './TaskList'
import { useTasks } from './TasksProvider'
import { TasksStatus } from './TasksStatus'

export function TasksWidget() {
  const today = useToday()
  const tasks = useTasks()
  const { done, total } = tasks.counts(today)
  return (
    <Card title="Tasks" module="tally" sample={tasks.sample}
      aside={total > 0 && <span className="muted">{done} of {total} done</span>}>
      <TasksStatus />
      <TaskList date={today} />
    </Card>
  )
}
