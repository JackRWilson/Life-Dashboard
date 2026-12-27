import { syncSetting } from '@/core/settingsSync'
import { arrayOf, createStore, isString } from '@/core/store'

const KEPT = 200

/** What the bell has already shown you, on any device, so its count only stands for what's new. */
export const seenStore = syncSetting('notifications.seen', createStore<string[]>('notifications.seen', () => [], arrayOf(isString)))

export function markSeen(keys: string[]) {
  const seen = seenStore.get()
  const fresh = keys.filter((k) => !seen.includes(k))
  if (fresh.length) seenStore.set([...seen, ...fresh].slice(-KEPT))
}
