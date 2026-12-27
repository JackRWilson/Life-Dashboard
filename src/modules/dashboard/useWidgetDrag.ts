import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** How far the pointer moves before a press becomes a drag. */
const START = 4
/** Within this many pixels of the window's top or bottom, the page scrolls along. */
const EDGE = 70

interface Point { x: number; y: number }
interface Drag {
  id: string
  pointer: Point
  /** Where on the widget it was picked up, as a share of its size: the size changes with its place. */
  grab: Point
  /** The widget under the pointer that has already been acted on. */
  over: string | null
  /** The others have just moved: whatever is under the pointer now got there by itself. */
  settling: boolean
}

/**
 * Dragging Home's widgets, with a mouse from anywhere on them or by touch from their title strip. The picked-up
 * widget follows the pointer while the others make room; Escape puts everything back.
 */
export function useWidgetDrag({ layoutKey, onOver, onDrop, onCancel }: {
  /** Changes whenever widgets move. */
  layoutKey: string
  /** The dragged widget is over another one. */
  onOver(id: string, target: string): void
  onDrop(): void
  onCancel(): void
}) {
  const grid = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const places = useRef(new Map<string, Point>())
  const [dragging, setDragging] = useState<string | null>(null)
  const calls = useRef({ onOver, onDrop, onCancel })
  useEffect(() => { calls.current = { onOver, onDrop, onCancel } })
  useEffect(() => () => stop.current?.(), [])

  // Widgets that changed place glide there from where they were on screen.
  useLayoutEffect(() => {
    const before = places.current, now = new Map<string, Point>()
    for (const el of widgetsIn(grid.current)) {
      const id = el.dataset.id!, to = { x: el.offsetLeft, y: el.offsetTop }, from = before.get(id)
      now.set(id, to)
      if (from && id !== drag.current?.id) glide(el, from.x - to.x, from.y - to.y)
    }
    places.current = now
    if (drag.current) drag.current.settling = true
  }, [layoutKey])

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
      const over = widgetsIn(root).find((w) => at.x >= w.offsetLeft && at.x <= w.offsetLeft + w.offsetWidth && at.y >= w.offsetTop && at.y <= w.offsetTop + w.offsetHeight)?.dataset.id ?? null
      if (over !== d.over) {
        d.over = over
        if (over && over !== id && !d.settling) calls.current.onOver(id, over)
      }
      d.settling = false
      frame = requestAnimationFrame(tick)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const pointer = { x: ev.clientX, y: ev.clientY }
      if (drag.current) { drag.current.pointer = pointer; return }
      if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < START) return
      drag.current = { id, pointer, grab, over: id, settling: false }
      setDragging(id)
      frame = requestAnimationFrame(tick)
    }
    const end = (dropped: boolean) => {
      stop.current?.()
      if (!drag.current) return
      drag.current = null
      setDragging(null)
      // Where it is let go counts as its place, so it glides from there.
      const [x = 0, y = 0] = el.style.translate.split(' ').map(parseFloat)
      el.style.translate = ''
      places.current.set(id, { x: el.offsetLeft + x, y: el.offsetTop + y })
      glide(el, x, y)
      if (dropped) calls.current.onDrop()
      else calls.current.onCancel()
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

  return { grid, dragging, onPointerDown }
}

const widgetsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll<HTMLElement>(':scope > [data-id]') ?? [])]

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
