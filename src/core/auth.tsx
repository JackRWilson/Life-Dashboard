import type { User } from '@supabase/supabase-js'
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getSupabase, isSupabaseConfigured } from './supabase'

interface Auth {
  status: 'loading' | 'signed-out' | 'signed-in'
  user: User | null
  error: string | null
  signIn(): Promise<void>
  signOut(): Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let cancelled = false
    let unsubscribe = () => {}
    getSupabase()
      .then((sb) => {
        if (cancelled) return
        // Fires once with the stored session, then on every change.
        const { data } = sb.auth.onAuthStateChange((_event, session) => {
          // Token refreshes keep the same user object, so consumers don't reload.
          setUser((prev) => (prev?.id === session?.user.id ? prev : (session?.user ?? null)))
          setLoading(false)
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch(() => {
        if (cancelled) return
        setError('Could not reach the sign-in service.')
        setLoading(false)
      })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const value = useMemo<Auth>(
    () => ({
      status: loading ? 'loading' : user ? 'signed-in' : 'signed-out',
      user,
      error,
      async signIn() {
        setError(null)
        try {
          const sb = await getSupabase()
          const { error } = await sb.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: location.origin + import.meta.env.BASE_URL },
          })
          if (error) throw error
        } catch {
          setError('Sign-in did not start. Check your connection and try again.')
        }
      },
      async signOut() {
        const sb = await getSupabase()
        // "local" leaves other devices, and Tally, signed in.
        await sb.auth.signOut({ scope: 'local' })
      },
    }),
    [user, loading, error],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const auth = use(AuthContext)
  if (!auth) throw new Error('useAuth needs AuthProvider')
  return auth
}
