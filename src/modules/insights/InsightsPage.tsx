import { useMemo, useState } from 'react'
import { InsightsStatus } from '@/app/PageStatus'
import { addDays, formatMinutes, range, shortDate, useToday, weekStart, type DateKey } from '@/core/dates'
import { keptRate, useHabits } from '@/modules/habits'
import { average, useHealth, type HealthDay } from '@/modules/health'
import { meanScore, moodOf, useMood } from '@/modules/mood'
import { useMeals } from '@/modules/plateful'
import { useTasks } from '@/modules/tally'
import { useWorkouts, type Workout } from '@/modules/tempo'
import { ColumnChart, LineChart, ScatterChart, type Point } from '@/ui/charts'
import { useWide } from '@/core/useWide'
import { BottomTabs, PageHeader, SampleTag, Segmented } from '@/ui/ui'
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
const BLUE = 'var(--series-1)'
const percent = (v: number) => `${Math.round(v)}%`
const hours = (min: number) => `${(min / 60).toFixed(1)} h`
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`

export default function InsightsPage() {
  const today = useToday()
  const { habits, logs, sample } = useHabits()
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
  const slept = average(days.map((d) => health.on(d).sleepMinutes))
  const overall = keptRate(habits, logs, days.filter((d) => d < today), today)
  const totals = [
    { label: 'Tasks completed', value: sum(tasks.map((t) => t.done)).toLocaleString(), note: `${percent((sum(tasks.map((t) => t.done)) / Math.max(1, sum(tasks.map((t) => t.total)))) * 100)} of planned` },
    { label: 'Habits kept', value: overall === null ? '–' : percent(overall * 100), note: `${habits.length} tracked` },
    { label: 'Workouts', value: String(training.flat().length), note: formatMinutes(sum(training.flat().map((t) => t.minutes))) },
    { label: 'Average sleep', value: slept === null ? '–' : formatMinutes(slept), note: 'per night' },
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
        <section className="card stats" aria-label="Totals">
          {totals.map((t) => (
            <div key={t.label} className="stat"><h3>{t.label}</h3><p className="stat-value">{t.value}</p><p className="muted">{t.note}</p></div>
          ))}
        </section>

        <Compare days={days} own={{ tasks: !taskList.sample, habits: !sample, training: !workouts.sample, mood: !mood.sample, garmin: !health.sample }}
          health={health.on} mood={(d) => meanScore(mood.on(d))} trainingMinutes={(d) => sum(trainedOn(d).map((t) => t.minutes))} tasksDone={(d) => taskList.counts(d).done} habitRate={(d) => { const r = d < today ? keptRate(habits, logs, [d], today) : null; return r === null ? null : r * 100 }} />

        <h2 className="section-title">Your apps</h2>
        <div className="chart-grid">
          <ColumnChart title="Tasks completed" subtitle="Per week" labels={labels} series={[{ name: 'Completed', color: BLUE, values: tasks.map((t) => t.done) }]} />
          <LineChart title="Habits kept" subtitle="Share of scheduled habits, per week" labels={labels} format={percent} series={[{ name: 'Kept', color: BLUE, values: kept }]} />
          <ColumnChart title="Training time" subtitle="Minutes per week" labels={labels}
            series={SPORTS.map((s) => ({ name: s.name, color: s.color, values: training.map((w) => sum(w.filter((t) => t.kind === s.id).map((t) => t.minutes))) }))} />
          {(!health.sample || workouts.sample) && <ColumnChart title="Mileage" subtitle="Running and cycling, miles per week" labels={labels}
            series={SPORTS.slice(0, 2).map((s) => ({ name: s.name, color: s.color, values: weeks.map((w) => miles(w, s.id)) }))} />}
          <ColumnChart title="Meal planning" subtitle="Days with a planned meal, per week" labels={labels} series={[{ name: 'Days planned', color: BLUE, values: weeks.map((w) => w.filter((d) => meals.on(d).length).length) }]} />
          <LineChart title="Mood" subtitle="Average per week, from -3 to +3" labels={labels} format={(v) => `${moodOf(v).label} (${signed(v)})`} formatTick={signed} connect
            series={[{ name: 'Mood', color: BLUE, values: weeks.map((w) => meanScore(w.flatMap(mood.on))) }]} />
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
            <LineChart key={title} title={title} subtitle={subtitle} height={160} labels={labels} format={format} series={[{ name: title, color: BLUE, values: weekly(pick) }]} />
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
