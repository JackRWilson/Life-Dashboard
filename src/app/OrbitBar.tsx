import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { hostApp, type HostedApp } from '@/core/hosted'
import { toKey } from '@/core/dates'
import { useTasks } from '@/modules/tally'
import './orbit-bar.css'

/**
 * Orbit's bottom bar, on every page, with Tally's buddy standing on it.
 *
 * The buddy is Tally's own code (vendor/tally/assets/buddy.js), run once for all of Orbit
 * (build/hosted-app.ts). Each page puts its own details in the bar with <BarContent>.
 */
export interface Buddy {
  setEnabled(on: boolean): void
  setMonth(month: number): void
  celebrate(): void
  walkTo(x: number): boolean
  played(): boolean
  status(): { mode: string; act: string }
  play(name: string): void
  acts(): { specials: string[]; idle: string[]; away: string[] }
}

let bar: HostedApp | undefined
export const buddy = () => bar?.exports.TallyBuddy as Buddy | undefined

/** What Tally gets as its TallyBuddy: Orbit's buddy, once it's there. */
export const tallyBuddy = new Proxy({} as Buddy, {
  get(_, key) {
    const b = buddy() as unknown as Record<PropertyKey, unknown> | undefined
    const value = b?.[key]
    return typeof value === 'function' ? value.bind(b) : (value ?? (() => undefined))
  },
})

const SlotContext = createContext<HTMLElement | null>(null)
export const BarSlotProvider = SlotContext.Provider
export const useBarSlot = () => useContext(SlotContext)

/** A page's own details in the bottom bar. */
export function BarContent({ children }: { children: ReactNode }) {
  const slot = useBarSlot()
  return slot ? createPortal(children, slot) : null
}

/**
 * Lends the bar an element of a hosted app (Tally's and Tempo's own bars). Returns whether it's there yet:
 * the app may still be starting, and the page shows its own summary until then.
 */
export function useLentToBar(app: HostedApp | null, selector: string, when = true) {
  const slot = useBarSlot()
  const [lent, setLent] = useState(false)
  useEffect(() => {
    if (!app || !slot || !when) return
    const giveBack = app.lend(selector, slot)
    setLent(true)
    return () => { giveBack(); setLent(false) }
  }, [app, slot, selector, when])
  return lent
}

export function OrbitBar({ onSlot }: { onSlot(slot: HTMLElement | null): void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let left = false
    void import('virtual:hosted/tally/buddy').then((page) => {
      if (left || !ref.current) return
      bar ??= hostApp(page, {}, { takeFocus: false })
      bar.show(ref.current)
      onSlot(ref.current.querySelector<HTMLElement>('.sb-app'))
    })
    return () => {
      left = true
      bar?.hide()
      onSlot(null)
    }
  }, [onSlot])
  useBuddy()
  return <div ref={ref} className="orbit-bar" />
}

/** Tally's buddy setting counts everywhere; it's this month's character; it cheers when today's tasks are done. */
function useBuddy() {
  const { pathname } = useLocation()
  const tasks = useTasks()
  const on = tasks.settings?.buddy !== false
  const inTally = pathname.startsWith('/tally')
  useEffect(() => {
    let tries = 0
    const timer = setInterval(() => {
      const b = buddy()
      if (!b && ++tries < 100) return
      clearInterval(timer)
      if (!b) return
      b.setEnabled(on)
      // Tally picks the month it shows.
      if (!inTally) b.setMonth(new Date().getMonth())
    }, 100)
    return () => clearInterval(timer)
  }, [on, inTally])

  const today = toKey(new Date())
  const { done, total } = tasks.counts(today)
  const loaded = tasks.settings !== null
  const all = loaded && total > 0 && done === total
  // It cheers when the last task gets checked off, not when the app opens with them already done
  // (and the buddy itself cheers once a day at most).
  const was = useRef<boolean | null>(null)
  useEffect(() => {
    if (!loaded) return
    if (all && was.current === false && !inTally) buddy()?.celebrate()
    was.current = all
  }, [all, loaded, inTally])
}
