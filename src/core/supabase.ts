import type { SupabaseClient } from '@supabase/supabase-js'

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
/** Only the origin: the dashboard also shows a REST address ending in /rest/v1/, which breaks sign-in. */
const url = rawUrl && URL.canParse(rawUrl) ? new URL(rawUrl).origin : undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Without a project configured, the app still works and keeps data in this browser. */
export const isSupabaseConfigured = Boolean(url && key)

let client: Promise<SupabaseClient> | undefined

/** Loaded on demand so the library never slows the first paint. */
export const TALLY_SAVED = 'life:tally-saved'

/** Announces every save to Tally's table, whether by the dashboard or by the Tally app inside it. */
const watchedFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init)
  if (init?.method === 'PATCH' && String(input).includes('/tally_data')) window.dispatchEvent(new Event(TALLY_SAVED))
  return response
}

/** Whether this browser has a sign-in, for code outside React. */
export const isSignedIn = () => localStorage.getItem('life.auth') !== null

export function getSupabase(): Promise<SupabaseClient> {
  if (!url || !key) return Promise.reject(new Error('Supabase is not configured'))
  return (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { flowType: 'pkce', storageKey: 'life.auth' }, global: { fetch: watchedFetch } }),
  ))
}
