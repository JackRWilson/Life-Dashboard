import type { ComponentType } from 'react'
import { createBrowserRouter, Link, useRouteError } from 'react-router'
import { DashboardPage } from '@/modules/dashboard/DashboardPage'
import { appsOffStore } from '@/core/apps'
import { Shell } from './Shell'

// Each app is its own chunk. All of them are fetched once the dashboard is idle,
// so moving between apps never waits on the network.
const pages: Record<string, () => Promise<{ default: ComponentType }>> = {
  tally: () => import('@/modules/tally/TallyPage'),
  tempo: () => import('@/modules/tempo/TempoPage'),
  plateful: () => import('@/modules/plateful/PlatefulPage'),
  habits: () => import('@/modules/habits/HabitsPage'),
  mood: () => import('@/modules/mood/MoodPage'),
  insights: () => import('@/modules/insights/InsightsPage'),
  settings: () => import('@/modules/settings/SettingsPage'),
}

export function prefetchPages() {
  const off = appsOffStore.get()
  for (const [id, load] of Object.entries(pages)) if (!off.includes(id)) load().catch(() => {})
}

function NotFound() {
  return (
    <div className="empty">
      <h1>Page not found</h1>
      <p>There is nothing at this address.</p>
      <Link className="btn" to="/">Go to Home</Link>
    </div>
  )
}

function RouteError() {
  console.error(useRouteError())
  return (
    <div className="empty">
      <h1>This page did not load</h1>
      <p>A new version may have been published, or the connection dropped. Reloading usually fixes it.</p>
      <button className="btn" onClick={() => location.reload()}>Reload</button>
    </div>
  )
}

export const router = createBrowserRouter(
  [
    {
      element: <Shell />,
      errorElement: <RouteError />,
      HydrateFallback: () => null,
      children: [
        {
          errorElement: <RouteError />,
          children: [
            { index: true, element: <DashboardPage /> },
            ...Object.entries(pages).map(([path, load]) => ({
              path,
              lazy: async () => ({ Component: (await load()).default }),
            })),
            { path: '*', element: <NotFound /> },
          ],
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
)
