import { formatDate, range, useToday, weekStart } from '@/core/dates'
import { AppPending } from '@/ui/AppPending'
import { Card, PageHeader } from '@/ui/ui'
import { TaskList } from './TaskList'

export default function TallyPage() {
  const today = useToday()
  return (
    <>
      <PageHeader title="Tally">Tasks, calendar and notes.</PageHeader>
      <AppPending app="tally">
        This is a preview of the week with sample tasks. Your real tasks, calendar and notes are still in the Tally app.
      </AppPending>
      <div className="day-grid">
        {range(weekStart(today), 7).map((d) => (
          <Card key={d} title={formatDate(d, { weekday: 'long' })} className={d === today ? 'is-today' : ''}
            aside={<span className="muted">{formatDate(d, { month: 'short', day: 'numeric' })}</span>}>
            <TaskList date={d} />
          </Card>
        ))}
      </div>
    </>
  )
}
