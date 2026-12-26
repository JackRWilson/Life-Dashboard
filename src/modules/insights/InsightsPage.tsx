import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { InsightsStatus } from '@/app/PageStatus'
import { addDays, formatDate, formatMinutes, range, shortDate, useToday, weekStart, type DateKey } from '@/core/dates'
import { keptRate, useHabits } from '@/modules/habits'
import { average, useHealth, type HealthDay } from '@/modules/health'
import { meanScore, MoodFace, moodOf, SCALE, useMood } from '@/modules/mood'
import { useMeals } from '@/modules/plateful'
import { useTasks } from '@/modules/tally'
import { useWorkouts, type Workout } from '@/modules/tempo'
import { ColumnChart, LineChart, ScatterChart, type Point } from '@/ui/charts'
import { useWide } from '@/core/useWide'
import { Hero, type Fact } from '@/ui/Hero'
import { Ring } from '@/ui/mini'
import { BottomTabs, Card, PageHeader, SampleTag, Segmented } from '@/ui/ui'
import { correlation, describeCorrelation } from './stats'

const SPORTS: { id: Workout['kind']; name: string; color: string }[] = [
  { id: 'run', name: 'Run', color: 'var(--series-1)' },
  { id: 'bike', name: 'Bike', color: 'var(--series-2)' },
  { id: 'swim', name: 'Swim', color: 'var(--series-3)' },
  { id: 'strength', name: 'Strength', color: 'var(--series-4)' },
  { id: 'mobility', name: 'Mobility', color: 'var(--series-5)' },
]
type Span = '4' | '12' | '26'
const SPANS: { value: Span; label: string }[] = [{ value: '4', label: '4 weeks' }, { value: '12', label: '12 weeks' }, { value: '26', label: '26 weeks' }]
// Each chart in the color of the app its data comes from.
const TALLY = 'var(--app-tally)', HABITS = 'var(--app-habits)', PLATEFUL = 'var(--app-plateful)', HEALTH = 'var(--app-health)'
const MOOD_GRADIENT = SCALE.map((s) => ({ value: s.score, color: s.color }))
const percent = (v: number) => `${Math.round(v)}%`
const hours = (min: number) => `${(min / 60).toFixed(1)} h`
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`

export default function InsightsPage() {
  const today = useToday()
  const { all: habits, habits: current, logs, sample } = useHabits()
  const taskList = useTasks()
  const workouts = useWorkouts()
  const meals = useMeals()
  const health = useHealth()
  const mood = useMood()
  const trainedOn = (d: DateKey) => workouts.on(d).filter((w) => w.done)
  const [span, setSpan] = useState<Span>('12')
  const wide = useWide()

  // Whole weeks, ending with the current one. Days that haven't happened are left out.
  const weeks = useMemo(() => {
    const first = addDays(weekStart(today), -7 * (Number(span) - 1))
    return range(first, Number(span) * 7).reduce<DateKey[][]>((all, d, i) => {
      if (i % 7 === 0) all.push([])
      if (d <= today) all.at(-1)!.push(d)
      return all
    }, [])
  }, [today, span])
  const labels = weeks.map((w) => shortDate(w[0]!))

  const tasks = weeks.map((w) => {
    const counts = w.map(taskList.counts)
    return { done: sum(counts.map((c) => c.done)), total: sum(counts.map((c) => c.total)) }
  })
  const training = weeks.map((w) => w.flatMap(trainedOn))
  const weekly = (pick: (h: HealthDay) => number | null) => weeks.map((w) => average(w.map((d) => pick(health.on(d)))))
  // Tempo plans runs and rides by time, so real distances come from Garmin.
  const miles = (w: DateKey[], sport: string) => sum(health.sample
    ? w.flatMap(trainedOn).filter((t) => t.kind === sport).map((t) => t.miles ?? 0)
    : w.flatMap(health.activitiesOn).filter((a) => a.sport === sport).map((a) => a.miles ?? 0))
  // Today is left out of habit rates until it is over.
  const kept = weeks.map((w) => { const r = keptRate(habits, logs, w.filter((d) => d < today), today); return r === null ? null : r * 100 })

  const own = [!taskList.sample && 'tasks', !workouts.sample && 'workouts', !meals.sample && 'meals', !sample && 'habits', !mood.sample && 'moods', !health.sample && 'Garmin data'].filter((x) => x !== false)
  const list = own.length > 1 ? `${own.slice(0, -1).join(', ')} and ${own.at(-1)}` : own[0] ?? ''
  const days = weeks.flat()
  // The same number of days just before, for the trend arrows.
  const before = range(addDays(days[0]!, -days.length), days.length)
  const doneIn = (ds: DateKey[]) => sum(ds.map((d) => taskList.counts(d).done))
  const plannedIn = (ds: DateKey[]) => sum(ds.map((d) => taskList.counts(d).total))
  const keptIn = (ds: DateKey[]) => keptRate(habits, logs, ds.filter((d) => d < today), today)
  const sleptIn = (ds: DateKey[]) => average(ds.map((d) => health.on(d).sleepMinutes))
  const trainedIn = (ds: DateKey[]) => ds.flatMap(trainedOn)
  const [done, planned, overall, slept, sessions] = [doneIn(days), plannedIn(days), keptIn(days), sleptIn(days), trainedIn(days)]
  const [doneB, overallB, sleptB, sessionsB] = [doneIn(before), keptIn(before), sleptIn(before), trainedIn(before)]
  const pct = (now: number, was: number) => {
    if (!was) return null
    const p = Math.round(((now - was) / was) * 100)
    return { by: p, text: p ? `${p > 0 ? '+' : '−'}${Math.abs(p)}%` : 'same' }
  }
  const facts: Fact[] = [
    { label: 'Tasks completed', value: done.toLocaleString(), note: `${percent((done / Math.max(1, planned)) * 100)} of planned`, trend: pct(done, doneB) },
    { label: 'Habits kept', value: overall === null ? '–' : percent(overall * 100), note: `${current.length} tracked`,
      trend: overall === null || overallB === null ? null : { by: overall - overallB, text: `${overall >= overallB ? '+' : '−'}${Math.abs(Math.round((overall - overallB) * 100))} pts` } },
    { label: 'Workouts', value: String(sessions.length), note: formatMinutes(sum(sessions.map((t) => t.minutes))), trend: pct(sessions.length, sessionsB.length) },
    { label: 'Average sleep', value: slept === null ? '–' : formatMinutes(slept), note: 'per night',
      trend: slept === null || sleptB === null ? null : { by: slept - sleptB, text: `${slept >= sleptB ? '+' : '−'}${formatMinutes(Math.abs(Math.round(slept - sleptB)))}` } },
  ]

  return (
    <>
      <InsightsStatus />
      <PageHeader title="Insights" headline={`Last ${span} weeks`} actions={wide && <Segmented label="Time range" value={span} onChange={setSpan} options={SPANS} />}>
        {own.length === 6 ? 'How your weeks have been going, across every app.' : <><SampleTag /> {own.length ? `Your ${list} are real. The rest is sample data for now.` : 'All charts use sample data for now.'}</>}
      </PageHeader>

      {!wide && <BottomTabs label="Time range" value={span} onChange={setSpan}
        options={SPANS.map((o) => ({ ...o, label: 'weeks', top: o.value, name: o.label }))} />}

      <div className="stack">
        <Hero
          visual={<Ring value={planned ? done / planned : null} color="var(--app)" label={`${percent((done / Math.max(1, planned)) * 100)} of planned tasks done`}>{percent((done / Math.max(1, planned)) * 100)}</Ring>}
          eyebrow={`Last ${span} weeks, against the ${span} before`}
          title={`${done.toLocaleString()} tasks done, ${sessions.length} workouts`}
          sub={[overall !== null && `habits kept ${percent(overall * 100)} of the time`, slept !== null && `${formatMinutes(slept)} of sleep a night`].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())}
          facts={facts}
        />

        <h2 className="section-title">Highlights</h2>
        <div className="chart-grid">
          <StandOut days={days} sample={own.length < 6} health={health.on} mood={(d) => meanScore(mood.on(d))} trainingMinutes={(d) => sum(trainedOn(d).map((t) => t.minutes))}
            tasksDone={(d) => taskList.counts(d).done} habitRate={(d) => { const r = d < today ? keptRate(habits, logs, [d], today) : null; return r === null ? null : r * 100 }} />
          <BestDays today={today} mood={(d) => meanScore(mood.on(d))} tasks={taskList.counts} habit={(d) => keptRate(habits, logs, [d], today)}
            workouts={trainedOn} sleep={(d) => health.on(d).sleepMinutes} />
        </div>

        <Compare days={days} own={{ tasks: !taskList.sample, habits: !sample, training: !workouts.sample, mood: !mood.sample, garmin: !health.sample }}
          health={health.on} mood={(d) => meanScore(mood.on(d))} trainingMinutes={(d) => sum(trainedOn(d).map((t) => t.minutes))} tasksDone={(d) => taskList.counts(d).done} habitRate={(d) => { const r = d < today ? keptRate(habits, logs, [d], today) : null; return r === null ? null : r * 100 }} />

        {/* Grouped by what they are, as Tempo's Progress is: training, then the rest of the day, then health */}
        <h2 className="section-title">Training</h2>
        <div className="chart-grid">
          <ColumnChart title="Training time" subtitle="Minutes per week" labels={labels}
            series={SPORTS.map((s) => ({ name: s.name, color: s.color, values: training.map((w) => sum(w.filter((t) => t.kind === s.id).map((t) => t.minutes))) }))} />
          {(!health.sample || workouts.sample) && <ColumnChart title="Mileage" subtitle="Running and cycling, miles per week" labels={labels}
            series={SPORTS.slice(0, 2).map((s) => ({ name: s.name, color: s.color, values: weeks.map((w) => miles(w, s.id)) }))} />}
        </div>

        <h2 className="section-title">Day to day</h2>
        <div className="chart-grid">
          <ColumnChart title="Tasks completed" subtitle="Per week" labels={labels} series={[{ name: 'Completed', color: TALLY, values: tasks.map((t) => t.done) }]} />
          <LineChart title="Habits kept" subtitle="Share of scheduled habits, per week" labels={labels} format={percent} series={[{ name: 'Kept', color: HABITS, values: kept }]} />
          <ColumnChart title="Meal planning" subtitle="Days with a planned meal, per week" labels={labels} series={[{ name: 'Days planned', color: PLATEFUL, values: weeks.map((w) => w.filter((d) => meals.on(d).length).length) }]} />
          <LineChart title="Mood" subtitle="Average per week, from -3 to +3" labels={labels} format={(v) => `${moodOf(v).label} (${signed(v)})`} formatTick={signed} connect
            series={[{ name: 'Mood', color: 'var(--app-mood)', gradient: MOOD_GRADIENT, pointColor: (v) => moodOf(v).color, values: weeks.map((w) => meanScore(w.flatMap(mood.on))) }]} />
        </div>

        <h2 className="section-title">Health</h2>
        <div className="chart-grid three">
          {([
            ['Sleep', 'Average per night', (h) => h.sleepMinutes && h.sleepMinutes / 60, (v) => `${v.toFixed(1)} h`],
            ['HRV', 'Average, ms', (h) => h.hrv],
            ['Resting heart rate', 'Average, bpm', (h) => h.restingHr],
            ['Steps', 'Average per day', (h) => h.steps, (v) => Math.round(v).toLocaleString()],
            ['Weight', 'Average, lb', (h) => h.weightLb],
            ['Stress', 'Average level', (h) => h.stress],
          ] as [string, string, (h: HealthDay) => number | null, ((v: number) => string)?][]).map(([title, subtitle, pick, format]) => (
            <LineChart key={title} title={title} subtitle={subtitle} height={160} labels={labels} format={format} series={[{ name: title, color: HEALTH, values: weekly(pick) }]} />
          ))}
        </div>
      </div>
    </>
  )
}

interface Metric { id: string; name: string; value(d: DateKey): number | null; format?(v: number): string }

/** Any two daily numbers against each other, on the same day or the day after. */
function Compare({ days, own: known, health, mood, tasksDone, habitRate, trainingMinutes }: {
  days: DateKey[]
  /** Which metrics are the user's real data, by id. */
  own: Record<string, boolean>
  health(d: DateKey): HealthDay
  mood(d: DateKey): number | null
  tasksDone(d: DateKey): number
  habitRate(d: DateKey): number | null
  trainingMinutes(d: DateKey): number
}) {
  const metrics: Metric[] = [
    { id: 'sleep', name: 'Sleep', value: (d) => health(d).sleepMinutes, format: hours },
    { id: 'score', name: 'Sleep score', value: (d) => health(d).sleepScore },
    { id: 'hrv', name: 'HRV (ms)', value: (d) => health(d).hrv },
    { id: 'rhr', name: 'Resting heart rate (bpm)', value: (d) => health(d).restingHr },
    { id: 'stress', name: 'Stress', value: (d) => health(d).stress },
    { id: 'steps', name: 'Steps', value: (d) => health(d).steps },
    { id: 'mood', name: 'Mood', value: mood, format: signed },
    { id: 'training', name: 'Training minutes', value: trainingMinutes },
    { id: 'tasks', name: 'Tasks completed', value: tasksDone },
    { id: 'habits', name: 'Habits kept', value: habitRate, format: percent },
  ]
  // Everything that is not an app of its own comes from Garmin.
  const own = (id: string) => known[id in known ? id : 'garmin']
  const [xId, setX] = useState('score')
  const [chosen, setY] = useState<string | null>(null)
  const yId = chosen ?? (days.some((d) => mood(d) !== null) ? 'mood' : 'hrv')
  const [lag, setLag] = useState<'0' | '1'>('0')
  const x = metrics.find((m) => m.id === xId)!
  const y = metrics.find((m) => m.id === yId)!
  const last = days.at(-1)!

  const points = days.flatMap((d): Point[] => {
    const other = addDays(d, Number(lag))
    if (other > last) return []
    const [vx, vy] = [x.value(d), y.value(other)]
    return vx === null || vy === null ? [] : [{ label: shortDate(d), x: vx, y: vy }]
  })
  const r = correlation(points)
  const select = (label: string, value: string, set: (id: string) => void) => (
    <label>{label}<select value={value} onChange={(e) => set(e.target.value)}>{metrics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
  )

  return (
    <div className="compare">
      <div className="filters">
        {select('Compare', xId, setX)}
        {select('with', yId, setY)}
        <Segmented label="Day offset" value={lag} onChange={setLag} options={[{ value: '0', label: 'Same day' }, { value: '1', label: 'Day after' }]} />
      </div>
      <ScatterChart
        title={`${x.name} and ${y.name}${lag === '1' ? ' the day after' : ''}`}
        subtitle={r === null ? 'Not enough data to compare yet.' : `${describeCorrelation(r)}. r = ${r.toFixed(2)} over ${points.length} days.${own(xId) && own(yId) ? '' : ' Includes sample data.'}`}
        points={points} xName={x.name} yName={y.name} formatX={x.format} formatY={y.format}
      />
    </div>
  )
}

interface Signal {
  id: string
  name: string
  value(d: DateKey): number | null
  format(v: number): string
  /** "On days {when}": the higher half, given the median. */
  when(median: number): string
}

const median = (values: number[]) => { const s = [...values].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]! }

/** The few strongest links in these weeks, in a sentence each, so there's no need to hunt for them. */
function StandOut({ days, sample, health, mood, tasksDone, habitRate, trainingMinutes }: {
  days: DateKey[]
  sample: boolean
  health(d: DateKey): HealthDay
  mood(d: DateKey): number | null
  tasksDone(d: DateKey): number
  habitRate(d: DateKey): number | null
  trainingMinutes(d: DateKey): number
}) {
  const causes: Signal[] = [
    { id: 'sleep', name: 'Sleep', value: (d) => health(d).sleepMinutes, format: (v) => formatMinutes(Math.round(v)), when: (m) => `you slept more than ${formatMinutes(Math.round(m))}` },
    { id: 'hrv', name: 'HRV', value: (d) => health(d).hrv, format: (v) => `${Math.round(v)} ms`, when: (m) => `your HRV was above ${Math.round(m)} ms` },
    { id: 'stress', name: 'Stress', value: (d) => health(d).stress, format: (v) => String(Math.round(v)), when: (m) => `your stress was above ${Math.round(m)}` },
    { id: 'steps', name: 'Steps', value: (d) => health(d).steps, format: (v) => Math.round(v).toLocaleString(), when: (m) => `you walked more than ${Math.round(m).toLocaleString()} steps` },
    { id: 'training', name: 'Training', value: trainingMinutes, format: (v) => `${Math.round(v)} min`, when: (m) => (m > 0 ? `you trained more than ${Math.round(m)} min` : 'you trained') },
    { id: 'habits', name: 'Habits kept', value: habitRate, format: percent, when: (m) => `you kept more than ${Math.round(m)}% of your habits` },
  ]
  const effects: Signal[] = [
    { id: 'mood', name: 'Mood', value: mood, format: (v) => `${moodOf(v).label.toLowerCase()} (${signed(v)})`, when: () => '' },
    { id: 'tasks', name: 'Tasks done', value: tasksDone, format: (v) => v.toFixed(1), when: () => '' },
    { id: 'habits', name: 'Habits kept', value: habitRate, format: percent, when: () => '' },
  ]
  const found = causes.flatMap((x) => effects.filter((y) => y.id !== x.id).flatMap((y) => {
    const pairs = days.flatMap((d) => { const [a, b] = [x.value(d), y.value(d)]; return a === null || b === null ? [] : [{ x: a, y: b }] })
    const r = correlation(pairs)
    if (r === null || pairs.length < 14 || Math.abs(r) < 0.2) return []
    const m = median(pairs.map((p) => p.x))
    const high = pairs.filter((p) => p.x > m), low = pairs.filter((p) => p.x <= m)
    if (high.length < 4 || low.length < 4) return []
    const [hi, lo] = [sum(high.map((p) => p.y)) / high.length, sum(low.map((p) => p.y)) / low.length]
    // A difference too small to notice isn't worth a sentence.
    if (y.id === 'mood' ? Math.abs(hi - lo) < 0.25 : Math.abs(hi - lo) < 0.05 * Math.max(Math.abs(lo), 1)) return []
    return [{ key: `${x.id}-${y.id}`, r, text: <>On days {x.when(m)}, {y.name.toLowerCase()} averaged <b>{y.format(hi)}</b>, against {y.format(lo)} otherwise.</>, up: hi > lo }]
  })).sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 4)
  return (
    <Card title="What stands out" aside={sample && <SampleTag />}>
      {!found.length ? <p className="muted">Nothing stands out yet. Links show here once there are a few weeks of data.</p> : (
        <ul className="rows stand-out">
          {found.map((f) => <li key={f.key}>{f.up ? <ArrowUpRight size={16} aria-label="higher" /> : <ArrowDownRight size={16} aria-label="lower" />}<span>{f.text}</span></li>)}
        </ul>
      )}
      <p className="muted stand-note">The strongest links in these weeks. They show what tends to go together, not what causes what.</p>
    </Card>
  )
}

/** This month's best and toughest days, by mood first, then habits and tasks. */
function BestDays({ today, mood, tasks, habit, workouts, sleep }: {
  today: DateKey
  mood(d: DateKey): number | null
  tasks(d: DateKey): { done: number; total: number }
  habit(d: DateKey): number | null
  workouts(d: DateKey): Workout[]
  sleep(d: DateKey): number | null
}) {
  const days = range(`${today.slice(0, 7)}-01`, Number(today.slice(8))).filter((d) => d < today || mood(d) !== null)
  const score = (d: DateKey) => {
    const t = tasks(d)
    return (mood(d) ?? 0) + (habit(d) ?? 0.5) * 1.5 + (t.total ? t.done / t.total : 0.5)
  }
  const ranked = days.filter((d) => mood(d) !== null || habit(d) !== null).sort((a, b) => score(b) - score(a))
  const pick = ranked.length >= 2 ? [{ title: 'Best day', d: ranked[0]! }, { title: 'Toughest day', d: ranked.at(-1)! }] : []
  return (
    <Card title={`${formatDate(today, { month: 'long' })} so far`}>
      {!pick.length ? <p className="muted">Check back in a few days.</p> : (
        <div className="best-days">
          {pick.map(({ title, d }) => {
            const m = mood(d), h = habit(d), t = tasks(d), w = workouts(d), s = sleep(d)
            return (
              <div key={title} className="best-day">
                <MoodFace score={m} size={44} />
                <div>
                  <p className="best-title">{title}</p>
                  <p className="best-date">{formatDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                  <ul className="best-facts">
                    {m !== null && <li>{moodOf(m).label} mood</li>}
                    {h !== null && <li>{percent(h * 100)} of habits kept</li>}
                    {t.total > 0 && <li>{t.done} of {t.total} tasks done</li>}
                    {w.length > 0 && <li>{w.map((x) => x.title).join(', ')}</li>}
                    {s !== null && <li>{formatMinutes(s)} of sleep</li>}
                  </ul>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
