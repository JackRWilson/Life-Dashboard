import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { BarContent, useLentToBar } from '@/app/OrbitBar'
import { Version } from '@/app/PageStatus'
import type { HostedApp } from '@/core/hosted'
import { useMedia, useWide } from '@/core/useWide'
import { HostedView } from '@/ui/HostedView'
import { startTempo } from './app'
import { TempoCoach } from './TempoCoach'

const start = () => startTempo().then((t) => t.app)

/** The real Tempo app, running inside the dashboard. Its source is in vendor/tempo. */
export default function TempoPage() {
  const [app, setApp] = useState<HostedApp | null>(null)
  useEffect(() => void start().then(setApp, () => {}), [])
  // Tempo's status line (and its workout clock) goes in Orbit's bottom bar.
  useLentToBar(app, '#status', useWide())
  // Garmin's advice beside Today and Progress, where there's room for it.
  const { hash } = useLocation()
  const coach = useMedia('(min-width: 1200px)') && ['', '#today', '#progress'].includes(hash)
  // Widgets may have changed it while it was off screen.
  return (
    <>
      <BarContent><Version app="Tempo" version={__TEMPO_VERSION__} /></BarContent>
      <div className={coach ? 'tempo-layout with-coach' : 'tempo-layout'}>
        <HostedView name="Tempo" start={start} onShow={() => void startTempo().then((t) => t.api.redraw())} />
        {coach && <TempoCoach />}
      </div>
    </>
  )
}
