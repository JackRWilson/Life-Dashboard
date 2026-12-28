import '@/styles/base.css'
import '@/styles/shell.css'
import '@/styles/modules.css'
import '@/styles/glass.css'
import '@/app/soft-bars.css'
import '@/core/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from '@/app/router'
import { AuthProvider } from '@/core/auth'

import { HabitsProvider } from '@/modules/habits'
import { HealthProvider } from '@/modules/health'
import { MoodProvider } from '@/modules/mood'
import { MealsProvider } from '@/modules/plateful'
import { TasksProvider } from '@/modules/tally'
import { WorkoutsProvider } from '@/modules/tempo'

// A page change's animation is called off when the window changes size in the middle of it (a phone turning):
// the browser reports that as an error, but the new page is already in place.
addEventListener('unhandledrejection', (e) => {
  const err = e.reason as { name?: string; message?: string } | null
  if (err?.name === 'InvalidStateError' && /transition/i.test(err.message ?? '')) e.preventDefault()
})

// Lets Orbit open offline once installed on a phone (public/sw.js). Not while developing: it would serve old files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <HabitsProvider>
        <TasksProvider>
          <WorkoutsProvider>
            <MealsProvider>
              <HealthProvider>
                <MoodProvider>
                  <RouterProvider router={router} />
                </MoodProvider>
              </HealthProvider>
            </MealsProvider>
          </WorkoutsProvider>
        </TasksProvider>
      </HabitsProvider>
    </AuthProvider>
  </StrictMode>,
)
