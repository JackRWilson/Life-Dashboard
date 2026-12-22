import { TallyStatus } from '@/app/PageStatus'
import { useEffect, useState } from 'react'
import { tallyBuddy, useLentToBar } from '@/app/OrbitBar'
import { hostApp, type HostedApp } from '@/core/hosted'
import { useWide } from '@/core/useWide'
import { settingsLink } from '@/core/settingsLink'
import { getSupabase, isSupabaseConfigured, isSignedIn } from '@/core/supabase'
import { themeStore, type Theme } from '@/core/theme'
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
  return hostApp(page, {
    ...(client && { supabase: { createClient: () => client } }),
    // Tally's buddy is Orbit's, on Orbit's bottom bar.
    OrbitBuddy: tallyBuddy,
    TALLY_HOST: {
      theme: themeStore.get,
      setTheme: (t: Theme) => themeStore.set(t),
      onTheme: themeStore.subscribe,
      // The dashboard's settings edit your account's Tally. Signed out, Tally shows its own.
      openSettings(page: string) {
        if (!isSignedIn()) return false
        settingsLink.open(page === 'notes' ? 'notes' : 'tally')
        return true
      },
    },
  })
}

/** Started once and kept, so Tally is exactly as you left it when you come back. */
const startTally = () => (app ??= load().catch((e: unknown) => { app = undefined; throw e }))

/** What Tally offers the dashboard's settings: `window.TallyApp` in its app.js and mobile.js. */
interface TallyApp { openTools(): void; exportNotes?(): void }
let toolsWanted = false

/** Opens Tally's window with its tour, shortcuts and imports, once Tally is on screen. */
export const wantTallyTools = () => { toolsWanted = true }
export async function exportTallyNotes() {
  const app = await startTally()
  await app.start()
  ;(app.exports.TallyApp as TallyApp).exportNotes?.()
}
const onShow = () => {
  if (!toolsWanted) return
  toolsWanted = false
  void startTally().then((app) => (app.exports.TallyApp as TallyApp).openTools())
}

/** The real Tally app, running inside the dashboard. Its source is in vendor/tally. */
export default function TallyPage() {
  const [app, setApp] = useState<HostedApp | null>(null)
  useEffect(() => void startTally().then(setApp, () => {}), [])
  // Tally's own bottom bar becomes Orbit's while you're here.
  const lent = useLentToBar(app, 'footer.statusbar', useWide())
  return (
    <>
      {!lent && <TallyStatus />}
      <HostedView name="Tally" start={startTally} onShow={onShow} />
    </>
  )
}
