import { ArrowDown, ArrowUp, Download, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { APPS, setApp, useApps, type AppId } from '@/core/apps'
import { useAuth } from '@/core/auth'
import { toKey, weekStartStore } from '@/core/dates'
import { MODULES, moduleById } from '@/core/modules'
import { localKeys, useStore } from '@/core/store'
import { isSupabaseConfigured } from '@/core/supabase'
import { BASES, baseOf, extrasStore, isSeasonal, themeFrom, themeStore } from '@/core/theme'
import { useLayout } from '@/modules/dashboard/widgets'
import { useHabits } from '@/modules/habits'
import { useHealth } from '@/modules/health'
import { useMeals } from '@/modules/plateful'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import { PlaceSearch } from '@/modules/weather/PlaceSearch'
import { useWeatherSettings, weatherStore } from '@/modules/weather/weather'
import { Card, Check, PageHeader, Segmented } from '@/ui/ui'
import { NotesSection, PlatefulSection, TallySection, TempoSection } from './AppSettings'
import { Row } from './Row'

type Section = 'general' | 'tally' | 'notes' | 'tempo' | 'plateful' | 'account' | 'data'
/** `app`: whose settings they are; they go when it's turned off. */
const ALL: { value: Section; label: string; app?: AppId }[] = [
  { value: 'general', label: 'General' }, { value: 'tally', label: 'Tally', app: 'tally' }, { value: 'notes', label: 'Notes', app: 'tally' },
  { value: 'tempo', label: 'Tempo', app: 'tempo' }, { value: 'plateful', label: 'Plateful', app: 'plateful' }, { value: 'account', label: 'Account' }, { value: 'data', label: 'Data' },
]

/** One place for every app's settings. The apps' own gears lead here, to their section. */
export default function SettingsPage() {
  const navigate = useNavigate()
  const { hash } = useLocation()
  const isOn = useApps()
  const SECTIONS = ALL.filter((s) => !s.app || isOn(s.app))
  const section = SECTIONS.find((s) => s.value === hash.slice(1))?.value ?? 'general'
  // Sections slide in from the side they sit on, like Orbit's tabs.
  const index = SECTIONS.findIndex((s) => s.value === section)
  const last = useRef(index)
  const from = index < last.current ? -1 : 1
  useEffect(() => { last.current = index }, [index])
  return (
    <>
      <PageHeader title="Settings" />
      <div className="settings" data-cols={section === 'general' || section === 'account' ? 2 : undefined} style={{ '--orbit-from': `${from * 18}px` } as CSSProperties}>
        <div className="scroll-tabs">
          <Segmented label="Section" value={section} options={SECTIONS} onChange={(s) => void navigate(`#${s}`, { replace: true })} />
        </div>
        {section === 'general' && <><Appearance /><Apps /><DashboardSettings /><About /></>}
        {section === 'tally' && <TallySection />}
        {section === 'notes' && <NotesSection />}
        {section === 'tempo' && <TempoSection />}
        {section === 'plateful' && <PlatefulSection />}
        {section === 'account' && <><Account /><Connections /></>}
        {section === 'data' && <Data />}
      </div>
    </>
  )
}

function Appearance() {
  const theme = useStore(themeStore)
  const weekStart = useStore(weekStartStore)
  return (
    <Card title="Everywhere">
      <ul className="rows settings-rows">
        <Row title="Theme" detail="For all of Orbit. Add the layers below on top of it in any mix.">
          <Segmented label="Theme" value={baseOf(theme)} onChange={(b) => themeStore.set(themeFrom(b, isSeasonal(theme)))} options={BASES} />
        </Row>
        <ThemeLayers />
        <Row title="Week starts on" detail="For Home, Habits, Insights and Plateful. Tally’s calendar always starts on Sunday.">
          <Segmented label="Week starts on" value={String(weekStart) as '0' | '1'} onChange={(d) => weekStartStore.set(d === '0' ? 0 : 1)}
            options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} />
        </Row>
        <WeatherRows />
      </ul>
    </Card>
  )
}

/** Which apps Orbit has: one that's off has no tab, widget, figures or settings. */
function Apps() {
  const isOn = useApps()
  return (
    <Card title="Apps" className="settings-apps">
      <p className="muted">Turn off what you don’t use: its tab, its widget on Home and its settings go away. Nothing in it is deleted.</p>
      <ul className="rows settings-rows app-rows">
        {APPS.map(({ id, about }) => {
          const { name, icon: Icon } = moduleById(id)
          return (
            <Row key={id} title={<span className="app-name" data-module={id}><Icon size={17} className="card-icon" aria-hidden />{name}</span>} detail={about}>
              <Switch label={name} on={isOn(id)} onChange={(on) => setApp(id, on)} />
            </Row>
          )
        })}
      </ul>
    </Card>
  )
}

/** The layers that go on top of the base theme: the season, the live weather and holidays. */
function ThemeLayers() {
  const theme = useStore(themeStore)
  const extras = useStore(extrasStore)
  const { place } = useWeatherSettings()
  const set = (patch: Partial<typeof extras>) => extrasStore.set((x) => ({ ...x, ...patch }))
  return (
    <>
      <Row title="Seasonal colors" detail="Tints everything with the month’s color.">
        <Switch label="Seasonal colors" on={isSeasonal(theme)} onChange={(on) => themeStore.set(themeFrom(baseOf(theme), on))} />
      </Row>
      <Row title="Live weather" info="The sky follows the weather and the sun where you are: bright when it’s sunny, rain or snow falling behind the cards, snow on things when it’s freezing in winter, stars at night. With the System theme, Orbit is light by day and dark at night."
        detail={extras.weather && !place ? <span className="error-text">Choose a weather place below to see it.</span> : undefined}>
        <Switch label="Live weather" on={extras.weather} onChange={(weather) => set({ weather })} />
      </Row>
      <Row title="Holiday decorations" info="Wreaths and presents at Christmas, pumpkins at Halloween, hearts, clovers, eggs, fireworks, turkeys, and balloons on your own dates.">
        <Switch label="Holiday decorations" on={extras.holidays} onChange={(holidays) => set({ holidays })} />
      </Row>
      {extras.holidays && <OwnDates />}
    </>
  )
}

/** Birthdays and other days of your own, celebrated every year. */
function OwnDates() {
  const { dates } = useStore(extrasStore)
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const add = () => {
    if (!name.trim() || !date) return
    extrasStore.set((x) => ({ ...x, dates: [...x.dates, { name: name.trim(), day: date.slice(5) }].sort((a, b) => a.day.localeCompare(b.day)) }))
    setName(''); setDate('')
  }
  const label = (day: string) => new Date(2024, Number(day.slice(0, 2)) - 1, Number(day.slice(3))).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
  return (
    <li className="own-dates">
      <div className="grow">
        <b>Your dates</b>
        <div className="muted">Birthdays and other days, celebrated every year.</div>
        {dates.length > 0 && (
          <ul className="own-date-list">
            {dates.map((d, i) => (
              <li key={`${d.day}${d.name}`}>
                <span>🎈 {d.name}</span><span className="muted">{label(d.day)}</span>
                <button className="icon-btn" aria-label={`Remove ${d.name}`} onClick={() => extrasStore.set((x) => ({ ...x, dates: x.dates.filter((_, j) => j !== i) }))}><X size={16} /></button>
              </li>
            ))}
          </ul>
        )}
        <form className="own-date-form" onSubmit={(e) => { e.preventDefault(); add() }}>
          <input aria-label="Name" placeholder="Mom’s birthday" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <input aria-label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="btn" disabled={!name.trim() || !date}>Add</button>
        </form>
      </div>
    </li>
  )
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange(on: boolean): void }) {
  return <button type="button" role="switch" className="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>
}

function WeatherRows() {
  const { place, units } = useWeatherSettings()
  const [changing, setChanging] = useState(false)
  return (
    <>
      <Row title="Weather place" info="Forecasts come from Open-Meteo, which only learns this city." detail={<>{place ? <>{place.name}{place.region && `, ${place.region}`}</> : 'Not chosen yet.'}{(changing || !place) && <PlaceSearch onDone={() => setChanging(false)} />}</>}>
        {place && <button className="btn" onClick={() => setChanging(!changing)}>{changing ? 'Cancel' : 'Change'}</button>}
      </Row>
      <Row title="Temperatures">
        <Segmented label="Temperatures" value={units} onChange={(u) => weatherStore.set((s) => ({ ...s, units: u }))} options={[{ value: 'f', label: '°F' }, { value: 'c', label: '°C' }]} />
      </Row>
    </>
  )
}

function DashboardSettings() {
  const { all, isVisible, setVisible, canStep, step, reset } = useLayout()
  return (
    <Card title="Dashboard widgets" className="settings-tall" aside={<button className="btn quiet" onClick={reset}>Reset layout</button>}>
      <ul className="rows">
        {all.map((w) => {
          return (
            <li key={w.id}>
              <Check checked={isVisible(w.id)} label={`Show ${w.name}`} onChange={() => setVisible(w.id, !isVisible(w.id))} />
              <span className="grow">{w.name}</span>
              <button className="icon-btn" aria-label={`Move ${w.name} up`} disabled={!isVisible(w.id) || !canStep(w.id, -1)} onClick={() => step(w.id, -1)}><ArrowUp size={16} /></button>
              <button className="icon-btn" aria-label={`Move ${w.name} down`} disabled={!isVisible(w.id) || !canStep(w.id, 1)} onClick={() => step(w.id, 1)}><ArrowDown size={16} /></button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function Account() {
  const auth = useAuth()
  return (
    <Card title="Account">
      <ul className="rows settings-rows">
        {!isSupabaseConfigured ? (
          <Row title="Sign-in is not set up" detail="Your habits are saved in this browser only. Add a Supabase project to sync them between devices; the README has the steps." />
        ) : auth.status === 'signed-in' ? (
          <Row title={auth.user?.email ?? 'Signed in'} detail="Your habits, tasks, workouts and meals sync to your account.">
            <button className="btn" onClick={auth.signOut}>Sign out</button>
          </Row>
        ) : (
          <Row title="Not signed in" detail="Sign in to see your tasks, workouts and meals and sync your habits.">
            <button className="btn primary" disabled={auth.status === 'loading'} onClick={auth.signIn}>Sign in with Google</button>
          </Row>
        )}
      </ul>
      {auth.error && <p className="error-text" role="alert">{auth.error}</p>}
    </Card>
  )
}

function Connections() {
  const isOn = useApps()
  const tasks = useTasks()
  const workouts = useWorkouts()
  const meals = useMeals()
  const detail = (id: string) => {
    if (id === 'tempo') {
      if (workouts.sample) return 'Sign in to see your workouts here.'
      if (workouts.status === 'setup') return 'No Tempo plan in this account yet.'
      if (workouts.error) return workouts.error
      return workouts.status === 'ready' ? 'Connected. Workouts sync both ways.' : workouts.status === 'failed' ? 'Could not be loaded.' : 'Connecting…'
    }
    if (id === 'plateful') {
      if (meals.sample) return 'Sign in to see your meals here.'
      if (meals.status === 'empty') return 'No meals in this account yet.'
      if (meals.error) return meals.error
      return meals.status === 'ready' ? 'Connected. Meals and lists sync both ways.' : meals.status === 'failed' ? 'Could not be loaded.' : 'Connecting…'
    }
    if (tasks.sample) return 'Sign in to see your Tally tasks here.'
    if (tasks.status === 'missing') return 'No Tally data in this account yet.'
    return tasks.status === 'ready' ? 'Connected. Tasks sync both ways.' : tasks.status === 'failed' ? 'Could not be reached.' : 'Connecting…'
  }
  return (
    <Card title="Connected apps">
      <ul className="rows settings-rows">
        {MODULES.filter((m) => m.standaloneUrl && isOn(m.id)).map((m) => (
          <Row key={m.id} title={m.name} detail={<>{detail(m.id)}</>} />
        ))}
        <Garmin />
      </ul>
    </Card>
  )
}

function Garmin() {
  const { sync, sample, lastSync, error, syncNow } = useHealth()
  const { user } = useAuth()
  const [copied, setCopied] = useState(false)
  if (sync === 'off') return <Row title="Garmin" detail="Sign in to see your health data and recorded activities here." />
  if (sync === 'setup') {
    return (
      <Row title="Garmin" info={<>The import has to be switched on in Supabase once: publish the garmin-sync function and set its two secrets. The README has the steps. GARMIN_OWNER is your account id (Copy account id).</>}
        detail={error ? <span className="error-text">{error}</span> : <>Not switched on yet.</>}>
        <div className="actions">
          <button className="btn" onClick={() => void navigator.clipboard.writeText(user?.id ?? '').then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy account id'}</button>
          <button className="btn" onClick={() => syncNow()}>Try again</button>
        </div>
      </Row>
    )
  }
  const last = lastSync && new Date(lastSync).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return (
    <Row title="Garmin" detail={sync === 'busy' ? <>Importing from Garmin…</> : <>{sync === 'failed' && error ? <span className="error-text">{error} </span> : null}{last ? `Last synced ${last}.` : sample ? 'Nothing imported yet.' : ''}</>}>
      <div className="actions">
        <button className="btn" disabled={sync === 'busy'} onClick={() => syncNow(365)}>Import a year</button>
        <button className="btn" disabled={sync === 'busy'} onClick={() => syncNow()}>Sync now</button>
      </div>
    </Row>
  )
}

/** Which version of Orbit, and of the apps it hosts, this is. */
function About() {
  return (
    <Card title="About">
      <ul className="rows settings-rows">
        <Row title="Orbit"><span className="tag">v{__ORBIT_VERSION__}</span></Row>
        <Row title="Tally"><span className="tag">v{__TALLY_VERSION__}</span></Row>
        <Row title="Tempo"><span className="tag">v{__TEMPO_VERSION__}</span></Row>
        <Row title="Plateful"><span className="tag">v{__PLATEFUL_VERSION__}</span></Row>
      </ul>
    </Card>
  )
}

function Data() {
  const { all: habits, logs, sample } = useHabits()
  const [confirming, setConfirming] = useState(false)

  const download = () => {
    const local = Object.fromEntries(localKeys().map((k) => [k, JSON.parse(localStorage.getItem(k) ?? 'null') as unknown]))
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), habits, logs, local }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: `orbit-${toKey(new Date())}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const reset = () => {
    for (const k of localKeys()) localStorage.removeItem(k)
    location.reload()
  }

  return (
    <Card title="Data">
      <ul className="rows settings-rows">
        <Row title="Export" detail={`A JSON file with your ${sample ? 'sample ' : ''}habits, their history and your settings.`}>
          <button className="btn" onClick={download}><Download size={16} aria-hidden />Download</button>
        </Row>
        <Row title="Reset this browser" info="Start over with the sample data and the default layout."
          detail={confirming && <>This deletes the settings, sample tasks and habits saved in this browser. Habits and tasks in your account stay there. Tally, Tempo and Plateful are not affected.</>}>
          {confirming ? (
            <div className="actions">
              <button className="btn" onClick={() => setConfirming(false)}>Cancel</button>
              <button className="btn danger" onClick={reset}>Reset</button>
            </div>
          ) : <button className="btn" onClick={() => setConfirming(true)}>Reset</button>}
        </Row>
      </ul>
    </Card>
  )
}
