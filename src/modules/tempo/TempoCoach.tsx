import { Link } from 'react-router'
import { addDays, formatDate, formatMinutes, range, useToday } from '@/core/dates'
import { useHealth } from '@/modules/health'
import { Sparkline } from '@/ui/charts'
import { Card } from '@/ui/ui'
import { LEVEL_TEXT, matchRecorded, readiness, restingFromGarmin, toEase } from './coach'
import { useWorkouts } from './WorkoutsProvider'

const KIND: Record<string, string> = { run: 'Run', bike: 'Ride', swim: 'Swim', strength: 'Strength', mobility: 'Mobility' }

/** Beside Tempo on wide screens: what Garmin says about today, and what to change in the plan because of it. */
export function TempoCoach() {
  const today = useToday()
  const health = useHealth()
  const workouts = useWorkouts()
  const days = range(addDays(today, -14), 15).map((d) => health.on(d))
  const ready = readiness(days)
  const todays = workouts.on(today)
  // Samples are for looking at: they never change the real plan.
  const live = !health.sample && !workouts.sample && workouts.app !== null
  const easeable = ready && (ready.level === 'easy' || ready.level === 'rest') ? toEase(todays) : []
  const week = range(addDays(today, -6), 7)
  const recorded = week.flatMap((d) => matchRecorded(workouts.on(d), health.activitiesOn(d)).map((m) => ({ ...m, date: d })))
    .filter((m) => m.activity.sport in KIND).reverse()
  const garminRest = restingFromGarmin(days.slice(0, -1))
  const tempoRest = Number(workouts.app?.settings().restHR) || null

  return (
    <aside className="coach" aria-label="Training readiness">
      <Card title="Training readiness" sample={health.sample && !health.loading}>
        {health.sync === 'setup' && <p className="muted">Garmin still has to be switched on. <Link to="/settings#account" viewTransition>Finish in Settings</Link></p>}
        {!ready ? <p className="muted">{health.loading ? 'Loading Garmin data…' : 'Garmin has nothing for today yet. Sync your watch, then check back.'}</p> : <>
          <div className="coach-score" data-level={ready.level}>
            <b>{ready.score}</b>
            <div><p className="lead">{LEVEL_TEXT[ready.level].title}</p><p className="muted">{LEVEL_TEXT[ready.level].advice}</p></div>
          </div>
          {ready.reasons.length > 0 && (
            <ul className="coach-reasons">{ready.reasons.map((r) => <li key={r.text} data-good={r.good}>{r.text}</li>)}</ul>
          )}
          <div className="coach-metrics">
            <Metric label="Sleep" values={days.map((d) => d.sleepMinutes)} format={formatMinutes} />
            <Metric label="HRV" unit="ms" values={days.map((d) => d.hrv)} />
            <Metric label="Resting HR" unit="bpm" values={days.map((d) => d.restingHr)} />
            <Metric label="Body Battery" values={days.map((d) => d.bodyBattery)} />
          </div>
        </>}
      </Card>

      <Card title="Today’s plan">
        {!todays.length ? <p className="muted">Rest day. An easy walk and an early night count too.</p> : (
          <ul className="coach-list">
            {todays.map((s) => (
              <li key={s.id}>
                <span className="grow"><b>{s.title}</b><span className="muted"> {s.amount} · {s.intensity}{s.eased && ', eased'}</span></span>
                {s.done ? <span className="tag">Done</span>
                  : easeable.includes(s) ? <button className="btn" disabled={!live} onClick={() => workouts.app?.ease(s.id)}>Make easier</button>
                  : null}
              </li>
            ))}
          </ul>
        )}
        {ready?.level === 'ready' && todays.some((s) => !s.done && s.intensity === 'hard') && <p className="muted">Good timing: today has a hard session and you’re well recovered.</p>}
        {easeable.length > 0 && !live && <p className="muted">Easing works once Tempo has your plan and Garmin is synced.</p>}
      </Card>

      <Card title="Recorded by Garmin" aside={<span className="muted">Last 7 days</span>}>
        {!recorded.length ? <p className="muted">No runs, rides, swims or strength sessions recorded this week.</p> : (
          <ul className="coach-list">
            {recorded.map(({ activity: a, session: s, date }) => (
              <li key={a.id}>
                <span className="grow">
                  <b>{KIND[a.sport]}</b> <span className="muted">{formatDate(date, { weekday: 'short' })}</span>
                  <span className="coach-vs">{formatMinutes(a.minutes)}{a.avgHr ? ` · ${a.avgHr} bpm` : ''}{s ? <> · planned {formatMinutes(s.minutes)} <Diff planned={s.minutes} actual={a.minutes} /></> : ' · not in the plan'}</span>
                </span>
                {s && (s.done ? <span className="tag">Logged</span>
                  : <button className="btn" disabled={!live} onClick={() => workouts.setDone(s.id, true)}>Mark done</button>)}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {garminRest !== null && !health.sample && garminRest !== tempoRest && (
        <Card title="Heart-rate zones">
          <p>Garmin’s resting heart rate has averaged <b>{garminRest} bpm</b> over two weeks{tempoRest ? `; Tempo uses ${tempoRest}` : ''}. Tempo’s zones are more accurate with it.</p>
          <div className="card-footer"><button className="btn" disabled={!live} onClick={() => workouts.app?.setSetting('restHR', String(garminRest))}>Use {garminRest} bpm</button></div>
        </Card>
      )}
    </aside>
  )
}

function Metric({ label, unit, values, format = (v) => v.toLocaleString() }: { label: string; unit?: string; values: (number | null)[]; format?(v: number): string }) {
  const value = values.at(-1) ?? null
  const known = values.filter((v) => v !== null)
  return (
    <div>
      <h3>{label}</h3>
      <p className="coach-value">{value === null ? '–' : format(value)}{value !== null && unit && <small> {unit}</small>}</p>
      {known.length > 1 && <Sparkline values={known} />}
    </div>
  )
}

function Diff({ planned, actual }: { planned: number; actual: number }) {
  const d = actual - planned
  if (Math.abs(d) < 3) return <span className="coach-diff">on target</span>
  return <span className="coach-diff" data-good={d > 0}>{d > 0 ? '+' : '−'}{formatMinutes(Math.abs(d))}</span>
}
