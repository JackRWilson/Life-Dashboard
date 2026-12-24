import { useState } from 'react'
import { useAuth } from '@/core/auth'
import { isSupabaseConfigured } from '@/core/supabase'
import { Dialog } from '@/ui/ui'

/** Set once the prompt has been answered (or you've signed in), so it's only offered the first time. */
const ASKED = 'life.signinAsked'
const asked = () => { try { return localStorage.getItem(ASKED) !== null } catch { return true } }
const remember = () => { try { localStorage.setItem(ASKED, '1') } catch { /* private mode: asks again next time */ } }

/** The first time Orbit opens signed out: an offer to sign in, instead of hunting for it in Settings. */
export function SignInPrompt() {
  const auth = useAuth()
  const [closed, setClosed] = useState(asked)
  if (!isSupabaseConfigured || closed) return null
  if (auth.status === 'signed-in') { remember(); return null }
  if (auth.status !== 'signed-out') return null
  const close = () => { remember(); setClosed(true) }
  return (
    <Dialog title="Welcome to Orbit" onClose={close}>
      <p className="muted">Sign in to see your tasks, workouts and meals, and keep your habits and moods in sync on every device.</p>
      {auth.error && <p className="error-text" role="alert">{auth.error}</p>}
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={close}>Not now</button>
        <button type="button" className="btn primary" onClick={() => { remember(); void auth.signIn() }}>Sign in with Google</button>
      </div>
      <p className="muted small">You can sign in later from Settings, under Account.</p>
    </Dialog>
  )
}
