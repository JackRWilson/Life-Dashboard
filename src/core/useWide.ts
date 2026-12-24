import { useSyncExternalStore } from 'react'

/** Whether a media query matches, kept up to date. */
export const useMedia = (media: string) => useSyncExternalStore(
  (fn) => { const q = matchMedia(media); q.addEventListener('change', fn); return () => q.removeEventListener('change', fn) },
  () => matchMedia(media).matches,
)

/** Wider than a phone: Orbit has its sidebar and bottom bar. */
export const useWide = () => useMedia('(min-width: 821px) and (pointer: fine), (min-width: 821px) and (min-height: 501px)')
