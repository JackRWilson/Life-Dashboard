import { TallyStatus } from '@/app/PageStatus'
import { useEffect, useState } from 'react'
import { tallyBuddy, useLentToBar } from '@/app/OrbitBar'
import { hostApp, type HostedApp } from '@/core/hosted'
import { weekStartStore } from '@/core/dates'
import { useWide } from '@/core/useWide'
import { settingsLink } from '@/core/settingsLink'
import { getSupabase, isSupabaseConfigured, isSignedIn } from '@/core/supabase'
import { onThemeChange, tallyTheme, themeStore, type Theme } from '@/core/theme'
import { HostedView } from '@/ui/HostedView'
import './tally-host.css'

/** The same choice Tally makes for itself: phones get its phone page. */
const isPhone = () =>
  matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 && !localStorage.getItem('tally.desktopOnPhone')

let app: Promise<HostedApp> | undefined

async function load(): Promise<HostedApp> {
  const [page, client] = await Promise.all([
    isPhone() ? import('virtual:hosted/tally/mobile') : import('virtual:hosted/tally/tally'),
    isSupabaseConfigured ? getSupabase() : null,
  ])
  // Weeks start where Orbit's do (Settings, Week starts on): Tally reads this when it starts, and is told of changes.
  const weekStart = () => { localStorage.setItem('tally.weekStart', String(weekStartStore.get())); return weekStartStore.get() }
  weekStart()
  // Tally gets the dashboard's own connection, so signing in to one signs in to both.
  const hosted = hostApp(page, {
    ...(client && { supabase: { createClient: () => client } }),
    // Tally's buddy is Orbit's, on Orbit's bottom bar.
    OrbitBuddy: tallyBuddy,
    TALLY_HOST: {
      // Tally knows four themes; the season over "system" (or the sun, with the weather on) becomes one of them.
      theme: tallyTheme,
      setTheme: (t: Theme) => themeStore.set(t),
      onTheme: onThemeChange,
      // The dashboard's settings edit your account's Tally. Signed out, Tally shows its own.
      openSettings(page: string) {
        if (!isSignedIn()) return false
        settingsLink.open(page === 'notes' ? 'notes' : 'tally')
        return true
      },
    },
  })
  weekStartStore.subscribe(() => (hosted.exports.TallyApp as TallyApp | undefined)?.setWeekStart?.(weekStart()))
  return hosted
}

/** Started once and kept, so Tally is exactly as you left it when you come back. */
const startTally = () => (app ??= load().catch((e: unknown) => { app = undefined; throw e }))

/** What Tally offers the dashboard: `window.TallyApp` in its app.js and mobile.js. */
interface TallyApp {
  openTools(): void
  /** Scrolls the calendar to today, back from another month. False on its notes page. */
  showToday?(): boolean
  exportNotes?(): void
  /** Its task editor (a <dialog>), and opening it on one task. */
  taskEditor?: string
  editTask?(date: string, kind: 'task' | 'rec', id: string): Promise<boolean>
  /** Sunday (0) or Monday (1). */
  setWeekStart?(day: 0 | 1): void
}

let editing = false
/**
 * Opens Tally's own task editor over the page you're on: the dialog is lent out of Tally while it's
 * open, then put back. Resolves false if Tally can't (an older Tally, or the task isn't there).
 */
export async function editTallyTask(task: { date: string; kind: 'task' | 'rec'; id: string }): Promise<boolean> {
  if (editing) return true
  editing = true
  const layer = document.createElement('div')
  let giveBack = () => {}
  const done = () => { giveBack(); giveBack = () => {}; layer.remove(); editing = false }
  try {
    const app = await startTally()
    await app.start()
    const tally = app.exports.TallyApp as TallyApp | undefined
    if (!tally?.editTask || !tally.taskEditor) { done(); return false }
    // As inside Tally's page, so Orbit's theme reaches it (tally-host.css).
    layer.className = 'hosted tally-editor'
    document.body.append(layer)
    giveBack = app.lend(tally.taskEditor, layer)
    const wrap = layer.firstElementChild as HTMLElement | null
    const dialog = layer.querySelector('dialog')
    if (!wrap || !dialog) { done(); return false }
    // Tally's theme and month colors, as on its own page.
    const root = (app.exports.document as Document).documentElement
    for (const { name, value } of [...root.attributes]) if (name.startsWith('data-') && name !== 'data-hosted' || name === 'style') wrap.setAttribute(name, value)
    // After Tally's own close handlers have run.
    dialog.addEventListener('close', () => setTimeout(done), { once: true })
    const ok = await tally.editTask(task.date, task.kind, task.id).catch(() => false)
    if (!ok || !dialog.open) done()
    return ok
  } catch {
    done()
    return false
  }
}
let toolsWanted = false

/** Opens Tally's window with its tour, shortcuts and imports, once Tally is on screen. */
export const wantTallyTools = () => { toolsWanted = true }
export async function exportTallyNotes() {
  const app = await startTally()
  await app.start()
  ;(app.exports.TallyApp as TallyApp).exportNotes?.()
}
const onShow = (app: HostedApp) => {
  const tally = app.exports.TallyApp as TallyApp | undefined
  if (toolsWanted) { toolsWanted = false; tally?.openTools() }
  return tally?.showToday?.() ?? false
}

/** The real Tally app, running inside the dashboard. Its source is in vendor/tally. */
export default function TallyPage() {
  const [app, setApp] = useState<HostedApp | null>(null)
  useEffect(() => void startTally().then(setApp, () => {}), [])
  // Tally's own bottom bar becomes Orbit's while you're here.
  const lent = useLentToBar(app, 'footer.statusbar', useWide())
  return (
    <>
      {!lent && <TallyStatus />}
      <HostedView name="Tally" start={startTally} onShow={onShow} />
    </>
  )
}
