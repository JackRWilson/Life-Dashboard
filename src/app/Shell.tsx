import { useEffect, useLayoutEffect, useRef } from 'react'
import { NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { MODULES, moduleByPath, type ModuleInfo } from '@/core/modules'
import { settingsLink } from '@/core/settingsLink'
import { prefetchPages } from './router'

function NavItem({ item }: { item: ModuleInfo }) {
  const Icon = item.icon
  return (
    <NavLink to={item.path} end={item.path === '/'} viewTransition className="nav-item" data-module={item.id} title={item.name}>
      <Icon size={17} strokeWidth={1.9} aria-hidden />
      <span>{item.name}</span>
    </NavLink>
  )
}

const pick = (...ids: string[]) => MODULES.filter((m) => ids.includes(m.id))

export function Shell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => { settingsLink.open = (section) => void navigate(`/settings#${section}`, { viewTransition: true }) }, [navigate])
  const current = moduleByPath(pathname)
  const index = current ? MODULES.indexOf(current) : 0
  const previous = useRef(index)

  // Runs inside the view transition's DOM update, before its animations are chosen.
  useLayoutEffect(() => {
    document.documentElement.dataset.nav = index < previous.current ? 'back' : 'forward'
    previous.current = index
    document.title = current && current.id !== 'home' ? `${current.name} · Life Dashboard` : 'Life Dashboard'
  }, [index, current])

  useEffect(() => {
    const timer = setTimeout(prefetchPages, 1500)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <nav className="nav" aria-label="Main">
        <div className="nav-group">{pick('home').map((m) => <NavItem key={m.id} item={m} />)}</div>
        <div className="nav-group nav-apps">
          <h2>Apps</h2>
          {pick('tally', 'tempo', 'plateful', 'habits', 'mood').map((m) => <NavItem key={m.id} item={m} />)}
        </div>
        <div className="nav-group nav-more">
          {pick('insights', 'settings').map((m) => <NavItem key={m.id} item={m} />)}
        </div>
      </nav>
      <main id="main" className="page" data-module={current?.id} tabIndex={-1}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  )
}
