import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { setApp, useApps, type AppId } from '@/core/apps'
import { MODULES, moduleByPath, type ModuleInfo } from '@/core/modules'
import { settingsLink } from '@/core/settingsLink'
import { useSettingsSync } from '@/core/settingsSync'
// Their settings follow the account (useSettingsSync), so they register before it starts.
import '@/modules/dashboard/seen'
import '@/modules/dashboard/widgets'
import '@/modules/news/news'
import '@/modules/weather/weather'
import { OrbitLogo } from '@/ui/OrbitLogo'
import { NavAccount } from './NavAccount'
import { BarSlotProvider, OrbitBar } from './OrbitBar'
import { prefetchPages } from './router'
import { SeasonFx } from './SeasonFx'
import { WeatherFx } from './WeatherFx'
import { SignInPrompt } from './SignInPrompt'
import { AutoLog } from '@/modules/tempo/AutoLog'

/**
 * A button, not a link: a link makes the browser show its address in the bottom-left corner on hover,
 * over the bottom bar and the version.
 */
function NavItem({ item }: { item: ModuleInfo }) {
  const Icon = item.icon
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const active = item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`)
  return (
    <button type="button" className={active ? 'nav-item active' : 'nav-item'} aria-current={active ? 'page' : undefined}
      data-module={item.id} title={item.name} onClick={() => void navigate(item.path, { viewTransition: true })}>
      <Icon size={17} strokeWidth={1.9} aria-hidden />
      <span>{item.name}</span>
    </button>
  )
}

/** An address (a bookmark, a link) of an app that's turned off. */
function AppOff({ app }: { app: ModuleInfo }) {
  return (
    <div className="empty">
      <app.icon size={34} strokeWidth={1.6} aria-hidden />
      <h1>{app.name} is turned off</h1>
      <p>Everything in it is still saved. You can turn it off again in Settings.</p>
      <button className="btn primary" onClick={() => setApp(app.id as AppId, true)}>Turn on {app.name}</button>
    </div>
  )
}

const pick = (...ids: string[]) => MODULES.filter((m) => ids.includes(m.id))

export function Shell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => { settingsLink.open = (section) => void navigate(`/settings#${section}`, { viewTransition: true }) }, [navigate])
  const current = moduleByPath(pathname)
  const isOn = useApps()
  const apps = pick('tally', 'tempo', 'plateful', 'habits', 'mood').filter((m) => isOn(m.id))
  useSettingsSync()
  const index = current ? MODULES.indexOf(current) : 0
  const previous = useRef(index)

  // Runs inside the view transition's DOM update, before its animations are chosen.
  useLayoutEffect(() => {
    document.documentElement.dataset.nav = index < previous.current ? 'back' : 'forward'
    previous.current = index
    document.title = 'Orbit'
  }, [index, current])

  useEffect(() => {
    const timer = setTimeout(prefetchPages, 1500)
    return () => clearTimeout(timer)
  }, [])

  const [slot, setSlot] = useState<HTMLElement | null>(null)

  // Phones: what sits just above the tab bar (Tempo's and Plateful's tabs, Tally's) goes by its real height,
  // which a phone can make taller than planned (the home bar, larger text, labels on two lines).
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = nav.current, root = document.documentElement
    if (!el) return
    const phone = matchMedia('(max-width: 820px) and (min-height: 501px), (max-width: 820px) and (pointer: fine)')
    const sync = () => {
      if (phone.matches && el.offsetHeight > 0) root.style.setProperty('--nav-h', `${el.offsetHeight}px`)
      else root.style.removeProperty('--nav-h')
    }
    const watch = new ResizeObserver(sync)
    watch.observe(el, { box: 'border-box' }) // the home bar's room is padding: it counts too
    phone.addEventListener('change', sync)
    sync()
    return () => { watch.disconnect(); phone.removeEventListener('change', sync); root.style.removeProperty('--nav-h') }
  }, [])

  return (
    <BarSlotProvider value={slot}>
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <nav className="nav" aria-label="Main" ref={nav}>
        <div className="nav-brand"><OrbitLogo size={26} /><span>Orbit</span></div>
        <div className="nav-group">{pick('home').map((m) => <NavItem key={m.id} item={m} />)}</div>
        {apps.length > 0 && (
          <div className="nav-group nav-apps">
            <h2>Apps</h2>
            {apps.map((m) => <NavItem key={m.id} item={m} />)}
          </div>
        )}
        <div className="nav-group nav-more">
          {pick('insights').filter((m) => isOn(m.id)).map((m) => <NavItem key={m.id} item={m} />)}
        </div>
        <div className="nav-group nav-end">
          {/* Settings, then your account. On phones the account is in Settings. */}
          {pick('settings').map((m) => <NavItem key={m.id} item={m} />)}
          <NavAccount />
        </div>
      </nav>
      <main id="main" className="page" data-module={current?.id} tabIndex={-1}>
        {current && !isOn(current.id) ? <AppOff app={current} /> : <Outlet />}
      </main>
      <OrbitBar onSlot={setSlot} />
      <SeasonFx />
      <WeatherFx />
      {isOn('tempo') && <AutoLog />}
      <SignInPrompt />
      <ScrollRestoration />
    </div>
    </BarSlotProvider>
  )
}
