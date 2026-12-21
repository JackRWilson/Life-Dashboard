import '@fontsource-variable/figtree'
import '@/styles/base.css'
import '@/styles/shell.css'
import '@/styles/modules.css'
import '@/core/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from '@/app/router'
import { AuthProvider } from '@/core/auth'
import { HabitsProvider } from '@/modules/habits'
import { MealsProvider } from '@/modules/plateful'
import { TasksProvider } from '@/modules/tally'
import { WorkoutsProvider } from '@/modules/tempo'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <HabitsProvider>
        <TasksProvider>
          <WorkoutsProvider>
            <MealsProvider>
              <RouterProvider router={router} />
            </MealsProvider>
          </WorkoutsProvider>
        </TasksProvider>
      </HabitsProvider>
    </AuthProvider>
  </StrictMode>,
)
