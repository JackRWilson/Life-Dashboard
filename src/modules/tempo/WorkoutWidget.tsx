import { Link } from 'react-router'
import { addDays, formatDate, useToday } from '@/core/dates'
import { Card, Check } from '@/ui/ui'
import { useWorkouts } from './WorkoutsProvider'

const MAX_STEPS = 6

/** Today's workouts, with the steps of the next one to do. */
export function WorkoutWidget() {
  const today = useToday()
  const tomorrow = addDays(today, 1)
  const { on, setDone, sample, status, error } = useWorkouts()
  const workouts = on(today)
  const next = workouts.find((w) => !w.done && !w.optional) ?? workouts.find((w) => !w.done)

  return (
    <Card title="Workout" module="tempo" sample={sample} className="fill">
      {status === 'loading' ? <p className="muted">Loading workouts…</p>
        : status === 'failed' ? <p className="error-text" role="alert">Tempo could not be loaded. {error ?? 'Reload to try again.'}</p>
        : status === 'setup' ? <p className="muted">There is no training plan in this account yet. <Link to="/tempo" viewTransition>Set one up in Tempo</Link>, or sign in there on the device that has your plan.</p>
        : <>
          {!workouts.length && <><p className="lead">Rest day</p><p className="muted">Nothing is planned today.</p></>}
          <ul className="workouts">
            {workouts.map((w) => (
              <li key={w.id} data-done={w.done || undefined}>
                <Check checked={w.done} label={`${w.title} done`} onChange={() => setDone(w.id, !w.done)} />
                <div>
                  <Link className="lead" to={sample ? '/tempo' : `/tempo#w-${w.id}`} viewTransition>{w.title}</Link>
                  <p className="muted">{w.amount}{w.optional && ', optional'}</p>
                </div>
              </li>
            ))}
          </ul>
          {next && (
            <dl className="steps">
              {next.steps.slice(0, MAX_STEPS).map((s, i) => <div key={i}><dt>{s.name}</dt><dd>{s.detail}</dd></div>)}
            </dl>
          )}
          {error && <p className="error-text" role="alert">{error}</p>}
          <div className="card-footer">
            <span className="muted">{formatDate(tomorrow, { weekday: 'short' })}: {on(tomorrow).map((w) => w.title).join(', ') || 'Rest day'}</span>
          </div>
        </>}
    </Card>
  )
}
