import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { addDays, formatDate, formatMinutes, range, useToday } from '@/core/dates'
import { useHealth } from '@/modules/health'
import type { Activity } from '@/modules/health/health'
import { Sparkline } from '@/ui/charts'
import { Card } from '@/ui/ui'
import { LEVEL_TEXT, matchRecorded, readiness, restingFromGarmin, toEase } from './coach'
import { useWorkouts, type Workout } from './WorkoutsProvider'

const KIND: Record<string, string> = { run: 'Run', bike: 'Ride', swim: 'Swim', strength: 'Strength', mobility: 'Mobility' }

/**
 * What Garmin says about today, and what to change in the plan because of it: beside Tempo's Today on wide screens,
 * and a row of cards on its Progress page (inline), with what Garmin recorded this past week.
 */
export function TempoCoach({ inline = false }: { inline?: boolean }) {
  const progress = inline
  const today = useToday()
  const health = useHealth()
  const workouts = useWorkouts()
  const days = range(addDays(today, -14), 15).map((d) => health.on(d))
  const ready = readiness(days)
  const todays = workouts.on(today)
  // Samples are for looking at: they never change the real plan.
  const live = !health.sample && !workouts.sample && workouts.app !== null
  const easeable = ready && (ready.level === 'easy' || ready.level === 'rest') ? toEase(todays) : []
  const doneToday = matchRecorded(todays, health.activitiesOn(today))
  const week = range(addDays(today, -6), 6)
  const recorded = week.flatMap((d) => matchRecorded(workouts.on(d), health.activitiesOn(d)).map((m) => ({ ...m, date: d })))
    .filter((m) => m.activity.sport in KIND).reverse()
  const garminRest = restingFromGarmin(days.slice(0, -1))
  const yards = workouts.app?.settings().punit !== 'm'
  const column = useRef<HTMLElement>(null)
  useFit(column, !inline)
  const tempoRest = Number(workouts.app?.settings().restHR) || null

  return (
    <aside ref={column} className={inline ? 'coach-row' : 'coach'} aria-label="Training readiness">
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
          {easeable.length > 0 && (
            <div className="coach-ease">
              {easeable.map((x) => <button key={x.id} className="btn" disabled={!live} onClick={() => workouts.app?.ease(x.id)}>Make {x.title} easier</button>)}
              {!live && <p className="muted">Easing works once Tempo has your plan and Garmin is synced.</p>}
            </div>
          )}
          {ready.level === 'ready' && todays.some((x) => !x.done && x.intensity === 'hard') && <p className="muted coach-ease">Good timing: today has a hard session and you’re well recovered.</p>}
        </>}
      </Card>

      {/* Orbit ticks these off in Tempo by itself (AutoLog.tsx); the button is for one it couldn't match. */}
      {doneToday.length > 0 && (
        <Card title="Recorded today">
          <div className="coach-recorded">
            {doneToday.map(({ activity: a, session: s }) => (
              <Recording key={a.id} activity={a} session={s} yards={yards}
                aside={s && (s.done ? <span className="tag tag-good">Logged</span>
                  : <button className="btn" disabled={!live} onClick={() => workouts.setDone(s.id, true)}>Mark done</button>)} />
            ))}
            <p className="coach-rest muted" hidden />
          </div>
        </Card>
      )}

      {progress && <Card title="Recorded by Garmin" aside={<span className="muted">Past 6 days</span>}>
        {!recorded.length ? <p className="muted">No runs, rides, swims or strength sessions recorded in the past few days.</p> : (
          <ul className="coach-list">
            {recorded.map(({ activity: a, session: s, date }) => (
              <li key={a.id}>
                <span className="grow">
                  <b>{KIND[a.sport]}</b> <span className="muted">{formatDate(date, { weekday: 'short' })}</span>
                  <span className="coach-vs">{formatMinutes(a.minutes)}{a.avgHr ? ` · ${a.avgHr} bpm` : ''}{s ? <> · planned {formatMinutes(s.planned)} <Diff planned={s.planned} actual={a.minutes} /></> : ' · not in the plan'}</span>
                </span>
                {s && (s.done ? <span className="tag tag-good">Logged</span>
                  : <button className="btn" disabled={!live} onClick={() => workouts.setDone(s.id, true)}>Mark done</button>)}
              </li>
            ))}
          </ul>
        )}
      </Card>}

      {garminRest !== null && !health.sample && garminRest !== tempoRest && (
        <Card title="Heart-rate zones">
          <p>Garmin’s resting heart rate has averaged <b>{garminRest} bpm</b> over two weeks{tempoRest ? `; Tempo uses ${tempoRest}` : ''}. Tempo’s zones are more accurate with it.</p>
          <div className="card-footer"><button className="btn" disabled={!live} onClick={() => workouts.app?.setSetting('restHR', String(garminRest))}>Use {garminRest} bpm</button></div>
        </Card>
      )}
    </aside>
  )
}

/**
 * Keeps the column beside Today inside the window, which it never scrolls past. When it's too tall, the workouts'
 * figures close up; then the longest lists give up their last ones for "+3" (hover for what they are), evenly, and at
 * the very end whole workouts do. Only whole lines go, so nothing is cut through.
 */
function useFit(ref: { current: HTMLElement | null }, on: boolean) {
  const fit = useRef(() => {})
  fit.current = () => {
    const column = ref.current
    if (!on || !column) return
    const all = [...column.querySelectorAll<HTMLElement>('.coach-activity')].map((el) => {
      const cells = [...el.querySelectorAll<HTMLElement>('.coach-facts > div:not(.coach-more)')]
      const more = el.querySelector<HTMLElement>('.coach-more')!
      const item = {
        el, n: cells.length,
        show(n: number) {
          item.n = n
          cells.forEach((c, i) => { c.hidden = i >= n })
          const left = cells.slice(n)
          more.hidden = !left.length || n === 0
          more.lastElementChild!.textContent = `+${left.length}`
          el.title = left.map((c) => `${c.firstElementChild!.textContent}: ${c.lastElementChild!.textContent}`).join('\n')
        },
      }
      el.hidden = false
      item.show(cells.length)
      return item
    })
    const rest = column.querySelector<HTMLElement>('.coach-rest')
    if (rest) rest.hidden = true
    delete column.dataset.tight
    // By layout, so cards still moving in don't count as too tall.
    const over = () => {
      const last = column.lastElementChild as HTMLElement | null
      return !!last && last.offsetTop + last.offsetHeight > column.clientHeight - parseFloat(getComputedStyle(column).paddingBottom) + 1
    }
    if (!all.length || !over()) return
    column.dataset.tight = ''
    while (over()) {
      const long = all.reduce((a, b) => (b.n >= a.n ? b : a))
      if (!long.n) break
      long.show(long.n - 1)
    }
    for (let i = all.length - 1; i > 0 && rest && over(); i--) {
      all[i]!.el.hidden = true
      rest.hidden = false
      rest.textContent = `and ${all.length - i} more`
    }
  }
  useLayoutEffect(() => fit.current())
  useLayoutEffect(() => {
    if (!on || !ref.current) return
    const watch = new ResizeObserver(() => fit.current())
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [on, ref])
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

/** One recorded workout: its name, when, and everything Garmin reported, against the planned time. */
export function Recording({ activity: a, session: s, yards, aside }: { activity: Activity; session: Workout | null; yards: boolean; aside?: ReactNode }) {
  return (
    <div className="coach-activity">
      <div className="coach-activity-head">
        <span className="grow">
          <b>{a.name || KIND[a.sport] || a.sport}</b>
          <span className="muted">{[a.startedAt ? new Date(a.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null, s?.title].filter(Boolean).join(' · ')}</span>
        </span>
        {aside}
      </div>
      <dl className="coach-facts">
        <div><dt>Time</dt><dd>{formatMinutes(a.minutes)}</dd></div>
        {s && <div className="coach-planned"><dt>Planned</dt><dd>{formatMinutes(s.planned)} <Diff planned={s.planned} actual={a.minutes} /></dd></div>}
        {facts(a, yards).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        <div className="coach-more" hidden><dt>More</dt><dd /></div>
      </dl>
    </div>
  )
}

/** Everything else Garmin reported about a workout, as label and value, the most telling first, leaving out what it didn't. */
function facts(a: Activity, yards: boolean): [string, string][] {
  const out: [string, string | null][] = [
    ['Moving', a.movingMinutes && a.movingMinutes < a.minutes - 1 ? formatMinutes(a.movingMinutes) : null],
    ['Distance', a.miles ? (a.sport === 'swim' ? `${Math.round(a.miles * (yards ? 1760 : 1609.344)).toLocaleString()} ${yards ? 'yd' : 'm'}` : `${a.miles.toFixed(2)} mi`) : null],
    [a.sport === 'bike' ? 'Speed' : 'Pace', a.miles ? pace(a.sport, a.movingMinutes ?? a.minutes, a.miles) : null],
    ['Avg heart rate', a.avgHr ? `${a.avgHr} bpm` : null],
    ['Max heart rate', a.maxHr ? `${a.maxHr} bpm` : null],
    ['Climb', a.elevationM ? `${Math.round(a.elevationM * 3.28084).toLocaleString()} ft` : null],
    ['Power', a.avgPower ? `${Math.round(a.avgPower)} W` : null],
    ['SWOLF', a.swolf ? String(Math.round(a.swolf)) : null],
    ['Calories', a.calories ? a.calories.toLocaleString() : null],
    ['Training load', a.trainingLoad ? String(a.trainingLoad) : null],
    ['Aerobic effect', a.aerobicEffect ? a.aerobicEffect.toFixed(1) : null],
  ]
  return out.filter((f): f is [string, string] => f[1] !== null)
}

/** Minutes per mile for runs and walks, miles per hour for rides; nothing for the rest. */
function pace(sport: string, minutes: number, miles: number): string | null {
  if (sport === 'bike') return `${(miles / (minutes / 60)).toFixed(1)} mph`
  if (sport !== 'run' && sport !== 'walk') return null
  const per = minutes / miles, m = Math.floor(per), sec = Math.round((per - m) * 60)
  return sec === 60 ? `${m + 1}:00 /mi` : `${m}:${String(sec).padStart(2, '0')} /mi`
}

function Diff({ planned, actual }: { planned: number; actual: number }) {
  const d = actual - planned
  if (Math.abs(d) < 3) return <span className="coach-diff" data-good="true">on target</span>
  return <span className="coach-diff">{d > 0 ? '+' : '−'}{formatMinutes(Math.abs(d))}</span>
}
