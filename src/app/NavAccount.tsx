import { Settings, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/core/auth'

/**
 * The foot of the sidebar: who's signed in (opening the account settings), Settings as an icon,
 * and Orbit's version. Buttons, not links, so no address pops up over the bottom bar on hover.
 */
export function NavAccount() {
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const [broken, setBroken] = useState(false)
  const meta = (user?.user_metadata ?? {}) as { avatar_url?: string; picture?: string; full_name?: string; name?: string }
  const picture = meta.avatar_url ?? meta.picture
  const name = meta.full_name ?? meta.name ?? user?.email ?? ''
  const go = (to: string) => void navigate(to, { viewTransition: true })
  const inSettings = pathname === '/settings'

  return (
    <div className="nav-account">
      <div className="account-row">
        <button type="button" className="account" aria-current={inSettings && hash === '#account' ? 'page' : undefined}
          title={status === 'signed-in' ? `${name}: account settings` : 'Sign in'} onClick={() => go('/settings#account')}>
          <span className="avatar" aria-hidden>
            {status === 'signed-in' && picture && !broken
              ? <img src={picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
              : status === 'signed-in' && name ? name[0]!.toUpperCase() : <UserRound size={16} />}
          </span>
          <span className="account-text">
            {status === 'signed-in' ? <><b>{meta.full_name ?? meta.name ?? 'Account'}</b>{user?.email && <small>{user.email}</small>}</>
              : <b>{status === 'loading' ? 'Account' : 'Sign in'}</b>}
          </span>
        </button>
        <button type="button" className="icon-btn account-gear" aria-label="Settings" title="Settings"
          aria-current={inSettings ? 'page' : undefined} onClick={() => go('/settings')}>
          <Settings size={18} strokeWidth={1.9} aria-hidden />
        </button>
      </div>
      <p className="nav-version" title={`Orbit version ${__ORBIT_VERSION__}`}>Orbit v{__ORBIT_VERSION__}</p>
    </div>
  )
}
