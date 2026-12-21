import { HostedView } from '@/ui/HostedView'
import { startTempo } from './app'

const start = () => startTempo().then((t) => t.app)

/** The real Tempo app, running inside the dashboard. Its source is in vendor/tempo. */
export default function TempoPage() {
  // Widgets may have changed it while it was off screen.
  return <HostedView name="Tempo" start={start} onShow={() => void startTempo().then((t) => t.api.redraw())} />
}
