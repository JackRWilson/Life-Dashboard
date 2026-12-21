import { hostApp, type HostedApp } from '@/core/hosted'
import { getSupabase, isSupabaseConfigured } from '@/core/supabase'
import { HostedView } from '@/ui/HostedView'
import './tally-host.css'

/** The same choice Tally makes for itself: phones get its phone page. */
const isPhone = () =>
  matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 && !localStorage.getItem('tally.desktopOnPhone')

let app: Promise<HostedApp> | undefined

async function load(): Promise<HostedApp> {
  const [page, client] = await Promise.all([
    isPhone() ? import('virtual:hosted/tally/mobile') : import('virtual:hosted/tally/tally'),
    isSupabaseConfigured ? getSupabase() : null,
  ])
  // Tally gets the dashboard's own connection, so signing in to one signs in to both.
  return hostApp(page, client ? { supabase: { createClient: () => client } } : {})
}

/** Started once and kept, so Tally is exactly as you left it when you come back. */
const start = () => (app ??= load().catch((e: unknown) => { app = undefined; throw e }))

/** The real Tally app, running inside the dashboard. Its source is in vendor/tally. */
export default function TallyPage() {
  return <HostedView name="Tally" start={start} />
}
