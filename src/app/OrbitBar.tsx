import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { hostApp, type HostedApp } from '@/core/hosted'
import { useApps } from '@/core/apps'
import { toKey } from '@/core/dates'
import { milestoneOf, streak, useHabits } from '@/modules/habits'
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
  const cheer = useStreakCheers()
  return (
    <>
      <div ref={ref} className="orbit-bar" />
      {cheer && <div className="milestone-toast" role="status">{cheer}</div>}
    </>
  )
}

/** A streak reaching 7, 14, 30… days gets a cheer from the buddy and a word on screen, once, as it happens. */
function useStreakCheers() {
  const { habits, logs, loading, sample } = useHabits()
  const on = useApps()('habits')
  const today = toKey(new Date())
  const [message, setMessage] = useState<string | null>(null)
  const was = useRef<Map<string, number> | null>(null)
  const runs = loading ? null : habits.map((h) => [h.id, h.name, streak(h, logs, today)] as const)
  const key = runs?.map((r) => r[2]).join(',')
  useEffect(() => {
    if (!runs) return
    const before = was.current
    was.current = new Map(runs.map(([id, , n]) => [id, n]))
    if (!before || sample || !on) return
    const hit = runs.find(([id, , n]) => { const m = milestoneOf(n); return m !== null && n === m && (before.get(id) ?? 0) < m })
    if (!hit) return
    buddy()?.play('cheer')
    setMessage(`${hit[2]}-day streak: ${hit[1]}!`)
    // runs is rebuilt each render; key holds what matters in it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, sample, on])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(timer)
  }, [message])
  return message
}

const TYPED = 'textarea, [contenteditable=""], [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="button"], [type="submit"], [type="file"])'

const SETTLED = 500

/**
 * Whether a touch screen's keyboard is up, or about to be. iPhones slide the page and its fixed bars about while it
 * is, above all when scrolling, so the buddy steps out, and the bars at the bottom hide (data-keyboard on <html>,
 * orbit-bar.css), until the keyboard is gone and everything is back in place.
 */
function useKeyboardUp() {
  const [up, setUp] = useState(false)
  useEffect(() => {
    const view = window.visualViewport
    const root = document.documentElement
    const touch = matchMedia('(pointer: coarse)')
    let timer = 0
    let typing = false // in a field that brings up the keyboard
    let shrunk = false // the keyboard is really there: a field can have the focus without it
    // Against the tallest it has been at this width: innerHeight shrinks along with the keyboard on some iPhones.
    let width = 0, tallest = 0
    const update = () => {
      if (view) {
        const w = Math.round(view.width * view.scale), h = view.height * view.scale
        if (Math.abs(w - width) > 1) { width = w; tallest = 0 }
        tallest = Math.max(tallest, h, window.innerHeight)
        const small = touch.matches && h < tallest * 0.8
        if (shrunk && !small) typing = false // Android can put the keyboard away and leave the field focused
        shrunk = small
      }
      clearTimeout(timer)
      if (shrunk) root.dataset.keyboard = ''
      if (typing || shrunk) setUp(true)
      else timer = window.setTimeout(() => { delete root.dataset.keyboard; setUp(false) }, SETTLED)
    }
    const into = (e: FocusEvent) => {
      typing = touch.matches && e.target instanceof Element && e.target.matches(TYPED)
      update()
    }
    const out = () => { typing = false; update() }
    document.addEventListener('focusin', into)
    document.addEventListener('focusout', out)
    view?.addEventListener('resize', update)
    view?.addEventListener('scroll', update)
    update()
    return () => {
      clearTimeout(timer)
      delete root.dataset.keyboard
      document.removeEventListener('focusin', into)
      document.removeEventListener('focusout', out)
      view?.removeEventListener('resize', update)
      view?.removeEventListener('scroll', update)
    }
  }, [])
  return up
}

/** Tally's buddy setting counts everywhere; it's this month's character; it cheers when today's tasks are done. */
function useBuddy() {
  const { pathname } = useLocation()
  const tasks = useTasks()
  const typing = useKeyboardUp()
  // Tally's, like its switch in Settings: with Tally turned off it leaves too.
  const on = useApps()('tally') && tasks.settings?.buddy !== false && !typing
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
