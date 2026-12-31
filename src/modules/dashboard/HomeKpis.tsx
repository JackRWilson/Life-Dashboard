import { useNavigate } from 'react-router'
import { useApps, type AppId } from '@/core/apps'
import { addDays, formatMinutes, range, useToday } from '@/core/dates'
import { outcome, statusOn, useHabits } from '@/modules/habits'
import { useHealth } from '@/modules/health'
import { meanScore, moodOf, useMood } from '@/modules/mood'
import { useMeals } from '@/modules/plateful'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { describe, useForecast } from '@/modules/weather/weather'
import { CountUp } from '@/ui/CountUp'

/** Today at a glance, under the date on Home. Each figure opens the app it comes from. */
export function HomeKpis() {
  const today = useToday()
  const navigate = useNavigate()
  const tasksApi = useTasks(), tasks = tasksApi.counts(today)
  const { habits, logs, loading: habitsLoading } = useHabits()
  const workoutsApi = useWorkouts(), workouts = workoutsApi.on(today)
  const mood = useMood()
  const health = useHealth()
  const mealsApi = useMeals(), meals = mealsApi.on(today)
  const { forecast, place } = useForecast()

  const due = habits.filter((h) => statusOn(h, logs, today, today) !== 'off')
  const kept = due.filter((h) => { const s = statusOn(h, logs, today, today); return outcome(s) === true || (h.kind === 'break' && s === 'pending') }).length
  const trained = workouts.filter((w) => w.done)
  const moodToday = meanScore(mood.on(today))
  const moodWeek = meanScore(range(addDays(today, -6), 7).flatMap((d) => mood.on(d)))
  const body = health.on(today)
  const days = forecast?.days[0]

  // A figure waits for its data, so it counts up once from the real total instead of from 0/0.
  const loading: Record<string, boolean> = {
    Tasks: tasksApi.status === 'loading', Habits: habitsLoading, Training: workoutsApi.status === 'loading',
    Mood: mood.loading, Sleep: health.loading, 'Body Battery': health.loading, Weather: !forecast && Boolean(place), Meals: mealsApi.status === 'loading',
  }

  const isOn = useApps()
  const all: { label: string; value: string; sub?: string; to: string; app?: AppId }[] = [
    { label: 'Tasks', value: `${tasks.done}/${tasks.total}`, sub: tasks.total ? `${tasks.total - tasks.done} left today` : 'Nothing due today', to: '/tally', app: 'tally' },
    { label: 'Habits', value: `${kept}/${due.length}`, sub: due.length ? (kept === due.length ? 'All kept' : `${due.length - kept} to go`) : 'None today', to: '/habits', app: 'habits' },
    { label: 'Training', value: workouts.length ? `${trained.length}/${workouts.length}` : 'Rest', sub: workouts.length ? workouts.map((w) => w.title).join(', ') : 'Rest day', to: '/tempo', app: 'tempo' },
    { label: 'Mood', value: moodToday !== null ? moodOf(moodToday).label : '–', sub: moodWeek !== null ? `Last 7 days: ${moodOf(moodWeek).label.toLowerCase()}` : 'No check-ins yet', to: '/mood', app: 'mood' },
    { label: 'Sleep', value: body.sleepMinutes !== null ? formatMinutes(body.sleepMinutes) : '–', sub: body.sleepScore !== null ? `Score ${body.sleepScore}` : 'From Garmin', to: isOn('insights') ? '/insights' : '/' },
    { label: 'Body Battery', value: body.bodyBattery !== null ? String(body.bodyBattery) : '–', sub: body.steps !== null ? `${body.steps.toLocaleString()} steps` : 'From Garmin', to: isOn('insights') ? '/insights' : '/' },
    { label: 'Weather', value: forecast ? `${Math.round(forecast.now.temp)}°` : '–', sub: forecast ? `${describe(forecast.now.code, forecast.now.day).label}${days ? ` · ${Math.round(days.high)}° / ${Math.round(days.low)}°` : ''}` : place ? 'Loading' : 'No city set', to: '/' },
    { label: 'Meals', value: meals.length ? `${meals.length} planned` : 'None planned', sub: meals.length ? meals.map((m) => m.name).join(', ') : 'Plan some in Plateful', to: '/plateful', app: 'plateful' },
  ]
  const tiles = all.filter((t) => !t.app || isOn(t.app))

  return (
    <section className="home-kpis" aria-label="Today at a glance">
      {tiles.map((t, i) => (
        <button key={t.label} style={{ '--i': i } as React.CSSProperties} type="button" className="home-kpi" onClick={() => t.to !== '/' && void navigate(t.to, { viewTransition: true })} disabled={t.to === '/'}>
          <span className="kpi-label">{t.label}</span>
          {loading[t.label] ? <>
            <b className="kpi-value kpi-wait" aria-label="Loading">{'\u00a0'}</b>
            <span className="kpi-sub kpi-wait">{'\u00a0'}</span>
          </> : <>
            <b className="kpi-value"><CountUp value={t.value} /></b>
            {t.sub && <span className="kpi-sub">{t.sub}</span>}
          </>}
        </button>
      ))}
    </section>
  )
}
