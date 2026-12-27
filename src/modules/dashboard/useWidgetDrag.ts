import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sideAt, type Side } from './lines'

/** How far the pointer moves before a press becomes a drag. */
const START = 4
/** Within this many pixels of the window's top or bottom, the page scrolls along. */
const EDGE = 70

interface Point { x: number; y: number }
interface Drag {
  id: string
  pointer: Point
  /** Where on the widget it was picked up, as a share of its size. */
  grab: Point
}
/** Where it would land: at a side of another widget, and the mark that shows it. */
export interface Drop { target: string; side: Side; mark: { left: number; top: number; width: number; height: number } }

/**
 * Dragging Home's widgets, with a mouse from anywhere on them or by touch from their title strip. The others stay
 * where they are, with a mark where the widget will land, and move over once it is dropped. Escape calls it off.
 */
export function useWidgetDrag({ layoutKey, columns, lineOf, onDrop }: {
  /** Changes whenever widgets move. */
  layoutKey: string
  columns: number
  lineOf(id: string, target: string): { alone: boolean; room: boolean }
  onDrop(id: string, target: string, side: Side): void
}) {
  const grid = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const landing = useRef<Drop | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const places = useRef(new Map<string, Point>())
  const shownKey = useRef('')
  const [dragging, setDragging] = useState<string | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const calls = useRef({ columns, lineOf, onDrop })
  useEffect(() => { calls.current = { columns, lineOf, onDrop } })
  useEffect(() => () => stop.current?.(), [])

  // Widgets that changed place glide there from where they were on screen. Every render notes where they are.
  const key = `${layoutKey} ${dragging ?? ''}`
  useLayoutEffect(() => {
    const before = places.current, now = new Map<string, Point>(), moved = shownKey.current !== key
    for (const el of widgetsIn(grid.current)) {
      const id = el.dataset.id!, to = { x: el.offsetLeft, y: el.offsetTop }, from = before.get(id)
      now.set(id, to)
      if (moved && from && id !== drag.current?.id) glide(el, from.x - to.x, from.y - to.y)
    }
    places.current = now
    shownKey.current = key
  })

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>, id: string) => {
    const from = e.target as Element
    if (stop.current || e.button !== 0 || from.closest('button')) return
    // A finger on the widget itself scrolls the page, so touch drags by the strip on top.
    if (e.pointerType !== 'mouse' && !from.closest('.widget-tools')) return
    const el = e.currentTarget, pointerId = e.pointerId, start = { x: e.clientX, y: e.clientY }
    const box = el.getBoundingClientRect()
    const grab = { x: (start.x - box.left) / box.width, y: (start.y - box.top) / box.height }
    let frame = 0

    const tick = () => {
      const d = drag.current, root = grid.current
      if (!d || !root) return
      const { y } = d.pointer
      const scroll = y < EDGE ? y - EDGE : y > innerHeight - EDGE ? y - innerHeight + EDGE : 0
      if (scroll) window.scrollBy({ top: Math.max(-EDGE, Math.min(EDGE, scroll)) / 5, behavior: 'instant' })
      // Places in the grid, which leave out anything still gliding.
      const origin = root.getBoundingClientRect(), at = { x: d.pointer.x - origin.left, y: d.pointer.y - origin.top }
      el.style.translate = `${at.x - d.grab.x * el.offsetWidth - el.offsetLeft}px ${at.y - d.grab.y * el.offsetHeight - el.offsetTop}px`
      const next = landingAt(root, id, at, calls.current)
      const last = landing.current
      if (next?.target !== last?.target || next?.side !== last?.side) { landing.current = next; setDrop(next) }
      frame = requestAnimationFrame(tick)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const pointer = { x: ev.clientX, y: ev.clientY }
      if (drag.current) { drag.current.pointer = pointer; return }
      if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < START) return
      drag.current = { id, pointer, grab }
      el.style.transformOrigin = `${grab.x * 100}% ${grab.y * 100}%`
      setDragging(id)
      frame = requestAnimationFrame(tick)
    }
    const end = (dropped: boolean) => {
      stop.current?.()
      if (!drag.current) return
      const to = landing.current
      drag.current = landing.current = null
      setDragging(null)
      setDrop(null)
      // Where it is let go counts as its place, so it glides from there.
      const [x = 0, y = 0] = el.style.translate.split(' ').map(parseFloat)
      el.style.translate = ''
      places.current.set(id, { x: el.offsetLeft + x, y: el.offsetTop + y })
      if (dropped && to) calls.current.onDrop(id, to.target, to.side)
    }
    const up = (ev: PointerEvent) => { if (ev.pointerId === pointerId) end(true) }
    const cancel = (ev: PointerEvent) => { if (ev.pointerId === pointerId) end(false) }
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') end(false) }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', cancel)
    addEventListener('keydown', key)
    stop.current = () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', cancel)
      removeEventListener('keydown', key)
      stop.current = null
    }
  }, [])

  return { grid, dragging, drop, onPointerDown }
}

const widgetsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll<HTMLElement>(':scope > [data-id]') ?? [])]

/** Where a widget would land from a point on the grid: by the nearest widget, and the side of it the point is on. */
function landingAt(root: HTMLElement, id: string, at: Point, { columns, lineOf }: { columns: number; lineOf(id: string, target: string): { alone: boolean; room: boolean } }): Drop | null {
  let near: HTMLElement | null = null, least = Infinity
  for (const w of widgetsIn(root)) {
    const dx = Math.max(w.offsetLeft - at.x, 0, at.x - w.offsetLeft - w.offsetWidth)
    const dy = Math.max(w.offsetTop - at.y, 0, at.y - w.offsetTop - w.offsetHeight)
    if (Math.hypot(dx, dy) < least) { least = Math.hypot(dx, dy); near = w }
  }
  const target = near?.dataset.id
  if (!near || !target || target === id) return null
  const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = near
  const side = sideAt((at.x - x) / w, (at.y - y) / h, columns, lineOf(id, target))
  const gap = parseFloat(getComputedStyle(root).rowGap) || 0, thick = 4, off = (gap + thick) / 2
  const mark = side === 'left' || side === 'right'
    ? { left: side === 'left' ? x - off : x + w + off - thick, top: y, width: thick, height: h }
    : { left: 0, top: side === 'above' ? y - off : y + h + off - thick, width: root.clientWidth, height: thick }
  return { target, side, mark }
}

const running = new WeakMap<HTMLElement, Animation>()

/** Slides an element to its place from `x`, `y` away, taking over from a slide that is still going. */
function glide(el: HTMLElement, x: number, y: number) {
  if (!x && !y) return
  const old = running.get(el)
  if (old?.playState === 'running') {
    const [dx = 0, dy = 0] = getComputedStyle(el).translate.split(' ').map((v) => parseFloat(v) || 0)
    x += dx
    y += dy
  }
  old?.cancel()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  running.set(el, el.animate({ translate: [`${x}px ${y}px`, '0px 0px'] }, { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }))
}
