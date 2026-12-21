import { HostedView } from '@/ui/HostedView'
import { startPlateful } from './app'

const start = () => startPlateful().then((p) => p.app)

/** The real Plateful app, running inside the dashboard. Its source is in vendor/plateful. */
export default function PlatefulPage() {
  return <HostedView name="Plateful" start={start} />
}
