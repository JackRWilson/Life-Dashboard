import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { useLentToBar } from '@/app/OrbitBar'
import { TempoStatus } from '@/app/PageStatus'
import type { HostedApp } from '@/core/hosted'
import { useMedia, useWide } from '@/core/useWide'
import { HostedView } from '@/ui/HostedView'
import { startTempo, tempoRendered } from './app'
import { DayRecordings } from './DayRecordings'
import { TempoCoach } from './TempoCoach'

const start = () => startTempo().then((t) => t.app)

/** The real Tempo app, running inside the dashboard. Its source is in vendor/tempo. */
export default function TempoPage() {
  const [app, setApp] = useState<HostedApp | null>(null)
  useEffect(() => void start().then(setApp, () => {}), [])
  // Tempo's status line (and its workout clock) goes in Orbit's bottom bar.
  const wide = useWide()
  const lent = useLentToBar(app, '#status', wide)
  // During a workout, what it is stays in the bar under its clock.
  useLentToBar(app, '#status-sum', wide)
  // Garmin's advice beside Today, where there's room for it...
  const { hash } = useLocation()
  const coach = useMedia('(min-width: 1360px)') && ['', '#today'].includes(hash)
  // ...and on Progress, a row of the page itself, in the place Tempo leaves for it (#host-progress), so it scrolls
  // with the rest. Tempo draws its pages afresh, so the row goes back in each time it does.
  const progress = hash === '#progress'
  const [row] = useState(() => {
    const el = Object.assign(document.createElement('div'), { className: 'coach-inline' })
    el.dataset.orbit = '' // Orbit's styles, not Tempo's (build/scope-css.ts)
    return el
  })
  useEffect(() => {
    if (!progress) return
    const place = () => {
      const slot = document.querySelector('[data-hosted="tempo"] #host-progress')
      if (slot && row.parentElement !== slot) slot.append(row)
    }
    place()
    const frame = requestAnimationFrame(place)
    tempoRendered.add(place)
    return () => { tempoRendered.delete(place); cancelAnimationFrame(frame); row.remove() }
  }, [progress, row])
  // Widgets may have changed it while it was off screen.
  return (
    <>
      {!lent && <TempoStatus />}
      <div className={coach ? 'tempo-layout with-coach' : 'tempo-layout'}>
        <HostedView name="Tempo" start={start} onShow={() => void startTempo().then((t) => t.api.redraw())} />
        {coach && <TempoCoach />}
      </div>
      {/^#day-\d{4}-\d\d-\d\d$/.test(hash) && <DayRecordings day={hash.slice(5)} />}
      {progress && createPortal(<TempoCoach inline />, row)}
    </>
  )
}
