import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { HostedApp } from '@/core/hosted'
import './hosted.css'

/** Where each app was scrolled to, so flipping to another tab and back returns to the same place. */
const scrolled = new Map<string, number>()
/** Longer than the last card's entrance (hosted.css), so later changes in the app never replay it. */
const ENTRANCE_MS = 1400

/** Shows an existing app (src/core/hosted.ts) as the whole page. `start` returns the same app every time.
 *  `onShow` returns true if the app scrolls itself, rather than back to where you left it. */
export function HostedView({ name, start, onShow }: { name: string; start(): Promise<HostedApp>; onShow?(app: HostedApp): boolean | void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [app, setApp] = useState<HostedApp | null>(null)
  const [failed, setFailed] = useState(false)
  const { hash } = useLocation()
  const navigate = useNavigate()
  const latest = useRef({ hash, onShow })
  latest.current = { hash, onShow }

  useEffect(() => {
    let left = false
    let shown: HostedApp | undefined
    let entrance: ReturnType<typeof setTimeout> | undefined
    let stopKeeping = () => {}
    start().then((ready) => {
      if (left || !ref.current) return
      shown = ready
      ready.onHash = (next, replace) => navigate({ hash: next }, { replace, preventScrollReset: true })
      // An address with a page in it wins; otherwise the app is where you left it.
      if (latest.current.hash) ready.hash = latest.current.hash
      else if (ready.hash) navigate({ hash: ready.hash }, { replace: true, preventScrollReset: true })
      const host = ref.current
      ready.show(host)
      const placed = latest.current.onShow?.(ready)
      setApp(ready)
      // Its cards rise in as Home's do, this once.
      host.dataset.entering = ''
      entrance = setTimeout(() => delete host.dataset.entering, ENTRANCE_MS)
      // After the router's own scroll to the top: back to where it was. Noted while scrolling, as by the time
      // this page is gone the router has already scrolled the next one to the top.
      const y = scrolled.get(name)
      if (y && !placed) requestAnimationFrame(() => window.scrollTo(0, y))
      const path = window.location.pathname
      const keep = () => { if (window.location.pathname === path) scrolled.set(name, window.scrollY) }
      window.addEventListener('scroll', keep, { passive: true })
      stopKeeping = () => window.removeEventListener('scroll', keep)
    }).catch((e: unknown) => {
      console.error(e)
      setFailed(true)
    })
    return () => {
      left = true
      clearTimeout(entrance)
      stopKeeping()
      if (shown) shown.onHash = null
      shown?.hide()
    }
  }, [start, navigate, name])

  // Back, forward, and clicking the app's tab again.
  const first = useRef(true)
  useEffect(() => {
    if (!app) return
    if (first.current) first.current = false
    else app.hash = hash
  }, [app, hash])

  if (failed) {
    return (
      <div className="empty">
        <h1>{name} did not load</h1>
        <p>Check your connection, then reload.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
  return <div ref={ref} className="hosted" />
}
