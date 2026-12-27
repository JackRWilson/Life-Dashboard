import { useLayoutEffect, useRef, type ReactNode } from 'react'

const MOST = 1.9

/**
 * Text that grows to use the room its card has left over, up to about twice its size. An unseen copy at the normal
 * size holds the height, so larger text never makes the card, and with it the whole line of widgets, taller.
 */
export function FitText({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const outer = box.current, inner = text.current
    if (!outer || !inner) return
    const fit = () => {
      let size = 1
      for (let next = MOST; next > 1; next -= 0.05) {
        inner.style.fontSize = `${next}em`
        if (inner.offsetHeight <= outer.clientHeight * 0.92 && inner.scrollWidth <= outer.clientWidth) { size = next; break }
      }
      inner.style.fontSize = `${size}em`
    }
    const watch = new ResizeObserver(fit)
    watch.observe(outer)
    fit()
    return () => watch.disconnect()
  }, [children])
  return (
    <div className="fit" ref={box}>
      <div className="daily fit-base" aria-hidden>{children}</div>
      <div className="fit-shown"><div className="daily" ref={text}>{children}</div></div>
    </div>
  )
}
