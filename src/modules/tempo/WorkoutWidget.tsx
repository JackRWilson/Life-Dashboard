import { CircleCheck } from 'lucide-react'
import { addDays, formatDate, formatMinutes, useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { useWorkouts, type Workout } from './workouts'

export function WorkoutSummary({ workout }: { workout: Workout }) {
  return (
    <>
      <p className="lead">{workout.title}</p>
      <p className="muted">{formatMinutes(workout.minutes)}{workout.miles ? `, ${workout.miles} mi` : ''}</p>
      <dl className="steps">
        {workout.steps.map((s) => <div key={s.name}><dt>{s.name}</dt><dd>{s.detail}</dd></div>)}
      </dl>
    </>
  )
}

export function WorkoutWidget() {
  const today = useToday()
  const { on, setDone, sample } = useWorkouts()
  const workout = on(today)
  const tomorrow = on(addDays(today, 1))

  return (
    <Card title="Workout" module="tempo" sample={sample} className="fill">
      {workout ? <WorkoutSummary workout={workout} /> : <><p className="lead">Rest day</p><p className="muted">Nothing is planned today.</p></>}
      <div className="card-footer">
        {workout && (
          <button className={`btn ${workout.done ? 'is-done' : 'primary'}`} aria-pressed={workout.done} onClick={() => setDone(today, !workout.done)}>
            {workout.done ? <><CircleCheck size={18} aria-hidden />Completed</> : 'Mark complete'}
          </button>
        )}
        <span className="muted">{formatDate(addDays(today, 1), { weekday: 'short' })}: {tomorrow?.title ?? 'Rest day'}</span>
      </div>
    </Card>
  )
}
