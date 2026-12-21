import { formatDate, range, useToday, weekStart } from '@/core/dates'
import { AppPending } from '@/ui/AppPending'
import { Card, Check, PageHeader } from '@/ui/ui'
import { WorkoutSummary } from './WorkoutWidget'
import { useWorkouts } from './workouts'

export default function TempoPage() {
  const today = useToday()
  const { on, setDone } = useWorkouts()
  return (
    <>
      <PageHeader title="Tempo">Workout planning and training log.</PageHeader>
      <AppPending app="tempo">
        This is a preview of the week with a sample plan. Your real plan and history are still in the Tempo app.
      </AppPending>
      <div className="day-grid">
        {range(weekStart(today), 7).map((d) => {
          const workout = on(d)
          return (
            <Card key={d} title={formatDate(d, { weekday: 'long' })} className={d === today ? 'is-today' : ''}
              aside={workout && d <= today && (
                <label className="check-label">Done<Check checked={workout.done} label={`${workout.title} done`} onChange={() => setDone(d, !workout.done)} /></label>
              )}>
              {workout ? <WorkoutSummary workout={workout} /> : <p className="lead">Rest day</p>}
            </Card>
          )
        })}
      </div>
    </>
  )
}
