import { useEffect, useRef, useState } from 'react'
import { hostApp, type HostedApp } from '@/core/hosted'
import { getSupabase, isSupabaseConfigured } from '@/core/supabase'
import './tally-host.css'

/** The same choice Tally makes for itself: phones get its phone page. */
const isPhone = () =>
  matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 && !localStorage.getItem('tally.desktopOnPhone')

let app: Promise<HostedApp> | undefined

/** Started once and kept, so Tally is exactly as you left it when you come back. */
async function start(): Promise<HostedApp> {
  const [page, client] = await Promise.all([
    isPhone() ? import('virtual:hosted/tally/mobile') : import('virtual:hosted/tally/tally'),
    isSupabaseConfigured ? getSupabase() : null,
  ])
  // Tally gets the dashboard's own connection, so signing in to one signs in to both.
  return hostApp(page, client ? { supabase: { createClient: () => client } } : {})
}

/** The real Tally app, running inside the dashboard. Its source is in vendor/tally. */
export default function TallyPage() {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let shown: HostedApp | undefined
    let left = false
    app ??= start()
    app.then((tally) => {
      if (left || !ref.current) return
      shown = tally
      tally.show(ref.current)
    }).catch((e: unknown) => {
      console.error(e)
      app = undefined
      setFailed(true)
    })
    return () => {
      left = true
      shown?.hide()
    }
  }, [])

  if (failed) {
    return (
      <div className="empty">
        <h1>Tally did not load</h1>
        <p>Check your connection, then reload.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
  return <div ref={ref} className="hosted" />
}
