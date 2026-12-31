import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { InsightsStatus } from '@/app/PageStatus'
import { useApps } from '@/core/apps'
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
import { bestAndToughest, correlation, describeCorrelation } from './stats'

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
  const isOn = useApps()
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
  // The last one is still going, so its totals grow until it's over.
  const labels = weeks.map((w, i) => (i === weeks.length - 1 ? 'This week' : shortDate(w[0]!)))

  const training = weeks.map((w) => w.flatMap(trainedOn))
  // Steps and stress are only complete once a day is over; a night's figures are there in the morning.
  const weekly = (pick: (h: HealthDay) => number | null, whole = false) => weeks.map((w) => average(w.filter((d) => !whole || d < today).map((d) => pick(health.on(d)))))
  // Tempo plans runs and rides by time, so real distances come from Garmin.
  const miles = (w: DateKey[], sport: string) => sum(health.sample
    ? w.flatMap(trainedOn).filter((t) => t.kind === sport).map((t) => t.miles ?? 0)
    : w.flatMap(health.activitiesOn).filter((a) => a.sport === sport).map((a) => a.miles ?? 0))
  // Today is left out of habit rates until it is over.
  const kept = weeks.map((w) => { const r = keptRate(habits, logs, w.filter((d) => d < today), today); return r === null ? null : r * 100 })

  const sources = [
    { name: 'tasks', on: isOn('tally'), sample: taskList.sample }, { name: 'workouts', on: isOn('tempo'), sample: workouts.sample },
    { name: 'meals', on: isOn('plateful'), sample: meals.sample }, { name: 'habits', on: isOn('habits'), sample },
    { name: 'moods', on: isOn('mood'), sample: mood.sample }, { name: 'Garmin data', on: true, sample: health.sample },
  ].filter((s) => s.on)
  const own = sources.filter((s) => !s.sample).map((s) => s.name), allOwn = own.length === sources.length
  const list = own.length > 1 ? `${own.slice(0, -1).join(', ')} and ${own.at(-1)}` : own[0] ?? ''
  const days = weeks.flat()
  // Rates and trends go by days that are over, against the same number of days just before them.
  const finished = days.filter((d) => d < today)
  const before = range(addDays(days[0]!, -finished.length), finished.length)
  // A trend needs figures from the start of that earlier stretch: an app you only began using then isn't "up 300%".
  const early = range(addDays(before[0]!, -21), 28)
  const since = (has: (d: DateKey) => boolean) => early.some(has)
  const doneIn = (ds: DateKey[]) => sum(ds.map((d) => taskList.counts(d).done))
  const plannedIn = (ds: DateKey[]) => sum(ds.map((d) => taskList.counts(d).total))
  const keptIn = (ds: DateKey[]) => keptRate(habits, logs, ds.filter((d) => d < today), today)
  const sleptIn = (ds: DateKey[]) => average(ds.map((d) => health.on(d).sleepMinutes))
  const trainedIn = (ds: DateKey[]) => ds.flatMap(trainedOn)
  const [done, planned, overall, slept, sessions] = [doneIn(days), plannedIn(finished), keptIn(days), sleptIn(days), trainedIn(days)]
  const share = planned ? doneIn(finished) / planned : null
  const [doneB, overallB, sleptB, sessionsB] = [doneIn(before), keptIn(before), sleptIn(before), trainedIn(before)]
  const pct = (now: number, was: number) => {
    if (!was) return null
    const p = Math.round(((now - was) / was) * 100)
    return { by: p, text: p ? `${p > 0 ? '+' : '−'}${Math.abs(p)}%` : 'same' }
  }
  const facts: Fact[] = [
    isOn('tally') && { label: 'Tasks completed', value: done.toLocaleString(), note: share === null ? 'none planned' : `${percent(share * 100)} of planned`,
      trend: since((d) => taskList.counts(d).total > 0) ? pct(doneIn(finished), doneB) : null },
    isOn('habits') && { label: 'Habits kept', value: overall === null ? '–' : percent(overall * 100), note: `${current.length} tracked`,
      trend: overall === null || overallB === null || !since((d) => keptIn([d]) !== null) ? null : { by: overall - overallB, text: `${overall >= overallB ? '+' : '−'}${Math.abs(Math.round((overall - overallB) * 100))} pts` } },
    isOn('tempo') && { label: 'Workouts done', value: String(sessions.length), note: formatMinutes(sum(sessions.map((t) => t.minutes))),
      trend: since((d) => workouts.on(d).length > 0) ? pct(trainedIn(finished).length, sessionsB.length) : null },
    { label: 'Average sleep', value: slept === null ? '–' : formatMinutes(slept), note: 'per night',
      trend: slept === null || sleptB === null || !since((d) => health.on(d).sleepMinutes !== null) ? null : { by: slept - sleptB, text: `${slept >= sleptB ? '+' : '−'}${formatMinutes(Math.abs(Math.round(slept - sleptB)))}` } },
  ].filter((f) => f !== false)
  const title = [isOn('tally') && `${done.toLocaleString()} tasks done`, isOn('tempo') && `${sessions.length} workout${sessions.length === 1 ? '' : 's'}`].filter(Boolean).join(', ')

  // Each day's figures for the cards that look for links between them; null where there is nothing to go by.
  // Days before the plan began, or without anything planned, say nothing about training or tasks.
  const planFrom = days.find((d) => workouts.on(d).length > 0)
  const daily = {
    health: health.on,
    mood: (d: DateKey) => (isOn('mood') ? meanScore(mood.on(d)) : null),
    trainingMinutes: (d: DateKey) => (isOn('tempo') && planFrom && d >= planFrom ? sum(trainedOn(d).map((t) => t.minutes)) : null),
    tasksDone: (d: DateKey) => (isOn('tally') && taskList.counts(d).total ? taskList.counts(d).done : null),
    habitRate: (d: DateKey) => { const r = isOn('habits') ? keptIn([d]) : null; return r === null ? null : r * 100 },
  }
  const sports = SPORTS.filter((s) => training.some((w) => w.some((t) => t.kind === s.id)))
  const distances = SPORTS.slice(0, 2).map((s) => ({ ...s, values: weeks.map((w) => miles(w, s.id)) })).filter((s) => sum(s.values) > 0)

  return (
    <>
      <InsightsStatus />
      <PageHeader title="Insights" headline={`Last ${span} weeks`} actions={wide && <Segmented label="Time range" value={span} onChange={setSpan} options={SPANS} />}>
        {allOwn ? 'How your weeks have been going, across every app.' : <><SampleTag /> {own.length ? `Your ${list} are real. The rest is sample data for now.` : 'All charts use sample data for now.'}</>}
      </PageHeader>

      {!wide && <BottomTabs label="Time range" value={span} onChange={setSpan}
        options={SPANS.map((o) => ({ ...o, label: 'weeks', top: o.value, name: o.label }))} />}

      <div className="stack">
        <Hero
          visual={isOn('tally') && <Ring value={share} color="var(--app)" label={share === null ? 'No tasks planned' : `${percent(share * 100)} of planned tasks done`}>{share === null ? '–' : percent(share * 100)}</Ring>}
          eyebrow={facts.some((f) => f.trend) ? `Last ${span} weeks, against the ${span} before` : `Last ${span} weeks`}
          title={title || 'Your weeks'}
          sub={[isOn('habits') && overall !== null && `habits kept ${percent(overall * 100)} of the time`, slept !== null && `${formatMinutes(slept)} of sleep a night`].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())}
          facts={facts}
        />

        <h2 className="section-title">Highlights</h2>
        <div className="chart-grid">
          <StandOut days={finished} sample={!allOwn} {...daily} />
          <BestDays today={today} mood={daily.mood} tasks={isOn('tally') ? taskList.counts : () => ({ done: 0, total: 0 })} habit={(d) => (isOn('habits') ? keptIn([d]) : null)}
            workouts={isOn('tempo') ? trainedOn : () => []} sleep={(d) => health.on(d).sleepMinutes} />
        </div>

        <Compare days={finished} own={{ tasks: !taskList.sample, habits: !sample, training: !workouts.sample, mood: !mood.sample, garmin: !health.sample }}
          off={[!isOn('tally') && 'tasks', !isOn('habits') && 'habits', !isOn('tempo') && 'training', !isOn('mood') && 'mood'].filter((x) => x !== false)} {...daily} />

        {/* Grouped by what they are, as Tempo's Progress is: training, then the rest of the day, then health */}
        {isOn('tempo') && (sports.length > 0 || distances.length > 0) && <>
          <h2 className="section-title">Training</h2>
          <div className="chart-grid">
            {sports.length > 0 && <ColumnChart title="Training time" subtitle="Minutes per week of the workouts done in Tempo" labels={labels}
              series={sports.map((s) => ({ name: s.name, color: s.color, values: training.map((w) => sum(w.filter((t) => t.kind === s.id).map((t) => t.minutes))) }))} />}
            {(!health.sample || workouts.sample) && distances.length > 0 && <ColumnChart title="Mileage" subtitle={`${distances.map((s) => (s.id === 'run' ? 'Running' : 'Cycling')).join(' and ').replace('and C', 'and c')}, miles per week${health.sample ? '' : ' recorded by Garmin'}`} labels={labels} series={distances} />}
          </div>
        </>}

        {(isOn('tally') || isOn('habits') || isOn('plateful') || isOn('mood')) && <>
        <h2 className="section-title">Day to day</h2>
        <div className="chart-grid">
          {isOn('tally') && <ColumnChart title="Tasks completed" subtitle="Per week" labels={labels} series={[{ name: 'Completed', color: TALLY, values: weeks.map(doneIn) }]} />}
          {isOn('habits') && <LineChart title="Habits kept" subtitle="Share of scheduled habits, per week" labels={labels} format={percent} series={[{ name: 'Kept', color: HABITS, values: kept }]} />}
          {isOn('plateful') && <ColumnChart title="Meal planning" subtitle="Days with a planned meal, per week" labels={labels} series={[{ name: 'Days planned', color: PLATEFUL, values: weeks.map((w) => w.filter((d) => meals.on(d).length).length) }]} />}
          {isOn('mood') && <LineChart title="Mood" subtitle="Average per week, from -3 to +3" labels={labels} format={(v) => `${moodOf(v).label} (${signed(v)})`} formatTick={signed} connect
            series={[{ name: 'Mood', color: 'var(--app-mood)', gradient: MOOD_GRADIENT, pointColor: (v) => moodOf(v).color, values: weeks.map((w) => meanScore(w.flatMap(mood.on))) }]} />}
        </div>
        </>}

        <h2 className="section-title">Health</h2>
        <div className="chart-grid three">
          {([
            ['Sleep', 'Average per night', (h) => h.sleepMinutes && h.sleepMinutes / 60, (v) => `${v.toFixed(1)} h`],
            ['HRV', 'Average, ms', (h) => h.hrv],
            ['Resting heart rate', 'Average, bpm', (h) => h.restingHr],
            ['Steps', 'Average per day', (h) => h.steps, (v) => Math.round(v).toLocaleString(), true],
            ['Weight', 'Average, lb', (h) => h.weightLb],
            ['Stress', 'Average level', (h) => h.stress, undefined, true],
          ] as [string, string, (h: HealthDay) => number | null, ((v: number) => string)?, boolean?][]).map(([title, subtitle, pick, format, whole]) => (
            <LineChart key={title} title={title} subtitle={subtitle} height={160} labels={labels} format={format} series={[{ name: title, color: HEALTH, values: weekly(pick, whole) }]} />
          ))}
        </div>
      </div>
    </>
  )
}

interface Metric { id: string; name: string; value(d: DateKey): number | null; format?(v: number): string }

/** Any two daily numbers against each other, on the same day or the day after. */
function Compare({ days, own: known, off, health, mood, tasksDone, habitRate, trainingMinutes }: {
  days: DateKey[]
  /** Which metrics are the user's real data, by id. */
  own: Record<string, boolean>
  /** The ones of apps that are turned off. */
  off: string[]
  health(d: DateKey): HealthDay
  mood(d: DateKey): number | null
  tasksDone(d: DateKey): number | null
  habitRate(d: DateKey): number | null
  trainingMinutes(d: DateKey): number | null
}) {
  const all: Metric[] = [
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
  const metrics = all.filter((m) => !off.includes(m.id))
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
  tasksDone(d: DateKey): number | null
  habitRate(d: DateKey): number | null
  trainingMinutes(d: DateKey): number | null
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

/** The month's best and toughest days (bestAndToughest). Today isn't over, so it isn't judged yet. */
function BestDays({ today, mood, tasks, habit, workouts, sleep }: {
  today: DateKey
  mood(d: DateKey): number | null
  tasks(d: DateKey): { done: number; total: number }
  habit(d: DateKey): number | null
  workouts(d: DateKey): Workout[]
  sleep(d: DateKey): number | null
}) {
  const find = (days: DateKey[]) => bestAndToughest(days, (d) => ({ mood: mood(d), habits: habit(d), tasks: tasks(d) }))
  const first = `${today.slice(0, 7)}-01`, lastMonth = addDays(first, -1)
  const now = find(range(first, Number(today.slice(8)) - 1))
  // In a month's first days there is little to compare: last month's stay up until then.
  const then = now ? null : find(range(`${lastMonth.slice(0, 7)}-01`, Number(lastMonth.slice(8))))
  const found = now ?? then
  const pick = found ? [{ title: 'Best day', d: found.best }, { title: 'Toughest day', d: found.toughest }] : []
  return (
    <Card title={then ? formatDate(lastMonth, { month: 'long' }) : `${formatDate(today, { month: 'long' })} so far`} aside={found && <span className="muted">{found.byMood ? 'By each day’s average mood' : 'By habits and tasks'}</span>}>
      {!pick.length ? <p className="muted">Check back in a few days.</p> : (
        <div className="best-days">
          {pick.map(({ title, d }) => {
            const m = mood(d), h = habit(d), t = tasks(d), w = workouts(d), s = sleep(d)
            return (
              <div key={title} className="best-day">
                {m !== null && <MoodFace score={m} size={44} />}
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
