import { useLayoutEffect, useMemo, useRef, useState } from 'react'

const NUMBER = /\d[\d,]*(?:\.\d+)?/g
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Writes n the way the original figure was written: its decimals, its commas, its leading zeros. */
function like(original: string, n: number) {
  const decimals = original.split('.')[1]?.length ?? 0
  const text = n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: original.includes(',') })
  return /^0\d/.test(original) ? text.padStart(original.length, '0') : text
}

/**
 * Counts every number in a figure up from zero when it first shows ("3/5", "7 h 20 min", "72°"), and from
 * the old value when it changes. Words are left alone. Screen readers get the final figure only.
 */
export function CountUp({ value, duration = 900 }: { value: string; duration?: number }) {
  const parts = useMemo(() => value.split(NUMBER), [value])
  const numbers = useMemo(() => value.match(NUMBER) ?? [], [value])
  // What is on screen now, so a change mid-count carries on from there (and StrictMode's second run still counts).
  const shown = useRef<number[]>([])
  const [frame, setFrame] = useState<number[] | null>(null)

  useLayoutEffect(() => {
    const to = numbers.map((n) => Number(n.replace(/,/g, '')))
    // A total ("of 5" in "3/5") is shown as it is; only what's done counts up toward it.
    const from = to.map((t, i) => (parts[i]!.endsWith('/') ? t : shown.current[i] ?? 0))
    if (reduced() || to.every((t, i) => t === from[i])) { shown.current = to; setFrame(null); return }
    setFrame(from)
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration), eased = 1 - (1 - p) ** 3
      shown.current = to.map((t, i) => from[i]! + (t - from[i]!) * eased)
      setFrame(p < 1 ? shown.current : null)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [numbers, parts, duration])

  if (!frame || !numbers.length) return <>{value}</>
  const text = parts.map((p, i) => i < numbers.length ? p + like(numbers[i]!, frame[i] ?? 0) : p).join('')
  return <><span aria-hidden className="count-up">{text}</span><span className="sr-only">{value}</span></>
}

/** A figure as text if it is only text and numbers ({done}/{total} included), so it can count up; else null. */
export function figureText(node: React.ReactNode): string | null {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node) && node.every((n) => typeof n === 'string' || typeof n === 'number')) return node.join('')
  return null
}

/** Counts up when it can, shows the node as it is when it can't (a mood dot and its word). */
export function Figure({ children }: { children: React.ReactNode }) {
  const text = figureText(children)
  return text === null ? <>{children}</> : <CountUp value={text} />
}
