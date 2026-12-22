import { useEffect, useState } from 'react'
import { useLentToBar } from '@/app/OrbitBar'
import type { HostedApp } from '@/core/hosted'
import { useWide } from '@/core/useWide'
import { HostedView } from '@/ui/HostedView'
import { startTempo } from './app'

const start = () => startTempo().then((t) => t.app)

/** The real Tempo app, running inside the dashboard. Its source is in vendor/tempo. */
export default function TempoPage() {
  const [app, setApp] = useState<HostedApp | null>(null)
  useEffect(() => void start().then(setApp, () => {}), [])
  // Tempo's status line (and its workout clock) goes in Orbit's bottom bar.
  useLentToBar(app, '#status', useWide())
  // Widgets may have changed it while it was off screen.
  return <HostedView name="Tempo" start={start} onShow={() => void startTempo().then((t) => t.api.redraw())} />
}
