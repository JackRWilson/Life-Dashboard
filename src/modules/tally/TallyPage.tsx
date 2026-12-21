import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { addDays, formatDate, range, shortDate, useToday, weekStart } from '@/core/dates'
import { AppPending } from '@/ui/AppPending'
import { Card, PageHeader } from '@/ui/ui'
import { ensureSampleWeek } from './sample'
import { TaskList } from './TaskList'
import { useTasks } from './TasksProvider'
import { TasksStatus } from './TasksStatus'

export default function TallyPage() {
  const today = useToday()
  const { sample, status } = useTasks()
  const [offset, setOffset] = useState(0)
  const monday = addDays(weekStart(today), offset * 7)

  useEffect(() => { if (sample) ensureSampleWeek(monday) }, [sample, monday])

  return (
    <>
      <PageHeader title="Tally" actions={
        <>
          {offset !== 0 && <button className="btn quiet" onClick={() => setOffset(0)}>This week</button>}
          <button className="btn" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft size={18} /></button>
          <button className="btn" aria-label="Next week" onClick={() => setOffset(offset + 1)}><ChevronRight size={18} /></button>
        </>
      }>
        {shortDate(monday)} to {shortDate(addDays(monday, 6))}
      </PageHeader>
      <AppPending app="tally">
        {sample
          ? 'These are sample tasks. Sign in under Settings to see your own.'
          : 'Changes here save to Tally. Your notes, month view and repeat settings are still in the Tally app.'}
      </AppPending>
      <TasksStatus />
      {status === 'ready' && (
        <div className="day-grid">
          {range(monday, 7).map((d) => (
            <Card key={d} title={formatDate(d, { weekday: 'long' })} className={d === today ? 'is-today' : ''}
              aside={<span className="muted">{shortDate(d)}</span>}>
              <TaskList date={d} />
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
