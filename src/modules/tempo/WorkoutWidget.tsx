import { Link } from 'react-router'
import { addDays, formatDate, formatMinutes, range, useToday, weekStart } from '@/core/dates'
import { useHealth } from '@/modules/health'
import { Kpi, Ring } from '@/ui/mini'
import { Card, Check } from '@/ui/ui'
import { LEVEL_TEXT, matchRecorded, readiness } from './coach'
import { useWorkouts } from './WorkoutsProvider'

const MAX_STEPS = 4

/** Today's workouts next to what Garmin recorded, how ready you are, the week so far, and tomorrow. */
export function WorkoutWidget() {
  const today = useToday()
  const tomorrow = addDays(today, 1)
  const { on, setDone, sample, status, error } = useWorkouts()
  const health = useHealth()
  const workouts = on(today)
  const pairs = matchRecorded(workouts, health.activitiesOn(today))
  const recordedFor = new Map(pairs.flatMap((p) => (p.session ? [[p.session.id, p.activity] as const] : [])))
  const extra = pairs.filter((p) => !p.session && ['run', 'bike', 'swim', 'strength'].includes(p.activity.sport))
  const next = workouts.find((w) => !w.done && !w.optional) ?? workouts.find((w) => !w.done)
  const ready = readiness(range(addDays(today, -14), 15).map((d) => health.on(d)))
  const week = range(weekStart(today), 7).map((d) => ({ d, list: on(d).filter((w) => !w.optional || w.done) }))
  const planned = week.reduce((n, x) => n + x.list.length, 0)
  const done = week.reduce((n, x) => n + x.list.filter((w) => w.done).length, 0)
  const minutes = week.reduce((n, x) => n + x.list.filter((w) => w.done).reduce((m, w) => m + w.minutes, 0), 0)

  return (
    <Card title="Workout" module="tempo" sample={sample} className="fill">
      {status === 'loading' ? <p className="muted">Loading workouts…</p>
        : status === 'failed' ? <p className="error-text" role="alert">Tempo could not be loaded. {error ?? 'Reload to try again.'}</p>
        : status === 'setup' ? <p className="muted">There is no training plan in this account yet. <Link to="/tempo" viewTransition>Set one up in Tempo</Link>, or sign in there on the device that has your plan.</p>
        : <>
          <div className="kpis">
            <Ring value={ready ? ready.score / 100 : null} label={ready ? `Readiness ${ready.score}: ${LEVEL_TEXT[ready.level].title}` : 'Readiness unknown'}
              color={!ready ? undefined : ready.level === 'ready' ? 'var(--good)' : ready.level === 'normal' ? 'var(--accent)' : ready.level === 'easy' ? '#e0a030' : 'var(--danger)'}>
              {ready?.score ?? '–'}
            </Ring>
            <Kpi label="Readiness" value={ready ? LEVEL_TEXT[ready.level].title : 'No Garmin data'} sub={ready?.reasons[0]?.text} />
            <Kpi label="This week" value={`${done}/${planned}`} sub={`${formatMinutes(minutes)} trained`} />
          </div>
          <div className="week-strip" aria-label="Workouts this week">
            {week.map(({ d, list }) => (
              <span key={d} data-today={d === today || undefined} title={`${formatDate(d, { weekday: 'long' })}: ${list.map((w) => `${w.title}${w.done ? ' (done)' : ''}`).join(', ') || 'rest'}`}>
                <small>{formatDate(d, { weekday: 'narrow' })}</small>
                <span>{list.length ? list.map((w) => <i key={w.id} data-done={w.done || undefined} data-missed={(!w.done && d < today) || undefined} />) : <em>–</em>}</span>
              </span>
            ))}
          </div>
          {!workouts.length && <p className="lead">Rest day</p>}
          <ul className="workouts">
            {workouts.map((w) => {
              const a = recordedFor.get(w.id)
              return (
                <li key={w.id} data-done={w.done || undefined}>
                  <Check checked={w.done} label={`${w.title} done`} onChange={() => setDone(w.id, !w.done)} />
                  <div>
                    <Link className="lead" to={sample ? '/tempo' : `/tempo#w-${w.id}`} viewTransition>{w.title}</Link>
                    <p className="muted">{w.amount}{w.optional && ', optional'}</p>
                    {a && (
                      <p className="vs-garmin" title={a.name ?? undefined}>
                        <span className="vs-label">Garmin:</span>
                        <span className="pill">{formatMinutes(a.minutes)}</span>
                        {a.avgHr ? <span className="pill">{a.avgHr} bpm</span> : null}
                        {a.miles ? <span className="pill">{a.miles.toFixed(1)} mi</span> : null}
                        <span className="pill vs-plan" data-good={a.minutes >= w.minutes - 2}>{Math.abs(a.minutes - w.minutes) < 3 ? 'On plan' : `${a.minutes > w.minutes ? '+' : '−'}${formatMinutes(Math.abs(a.minutes - w.minutes))} vs plan`}</span>
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          {next && (
            <dl className="steps">
              {next.steps.slice(0, MAX_STEPS).map((s, i) => <div key={i}><dt>{s.name}</dt><dd>{s.detail}</dd></div>)}
            </dl>
          )}
          {error && <p className="error-text" role="alert">{error}</p>}
          <div className="card-footer tomorrow">
            <span className="muted">{formatDate(tomorrow, { weekday: 'long' })}</span>
            {on(tomorrow).length ? on(tomorrow).map((w) => (
              <span key={w.id} className="pill">{w.title}<small>{formatMinutes(w.minutes)}</small></span>
            )) : <span>Rest day</span>}
          </div>
        </>}
      {extra.length > 0 && <p className="muted">{workouts.length ? 'Also recorded' : 'Recorded by Garmin'}: {extra.map((p) => `${p.activity.name ?? p.activity.sport} ${formatMinutes(p.activity.minutes)}`).join(', ')}</p>}
    </Card>
  )
}
