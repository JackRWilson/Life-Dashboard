import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { HostedApp } from '@/core/hosted'
import './hosted.css'

/** Shows an existing app (src/core/hosted.ts) as the whole page. `start` returns the same app every time. */
export function HostedView({ name, start, onShow }: { name: string; start(): Promise<HostedApp>; onShow?(): void }) {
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
    start().then((ready) => {
      if (left || !ref.current) return
      shown = ready
      ready.onHash = (next, replace) => navigate({ hash: next }, { replace, preventScrollReset: true })
      // An address with a page in it wins; otherwise the app is where you left it.
      if (latest.current.hash) ready.hash = latest.current.hash
      else if (ready.hash) navigate({ hash: ready.hash }, { replace: true, preventScrollReset: true })
      ready.show(ref.current)
      latest.current.onShow?.()
      setApp(ready)
    }).catch((e: unknown) => {
      console.error(e)
      setFailed(true)
    })
    return () => {
      left = true
      if (shown) shown.onHash = null
      shown?.hide()
    }
  }, [start, navigate])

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
