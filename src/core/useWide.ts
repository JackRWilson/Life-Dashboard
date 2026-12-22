import { useSyncExternalStore } from 'react'

const query = () => matchMedia('(min-width: 821px)')
/** Wider than a phone: Orbit has its sidebar and bottom bar. */
export const useWide = () => useSyncExternalStore(
  (fn) => { const q = query(); q.addEventListener('change', fn); return () => q.removeEventListener('change', fn) },
  () => query().matches,
)
