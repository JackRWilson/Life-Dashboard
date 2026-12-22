import { syncSetting } from '@/core/settingsSync'
import { useEffect, useState } from 'react'
import { createStore, oneOf, useStore } from '@/core/store'
import { getSupabase, isSupabaseConfigured } from '@/core/supabase'
import { useAuth } from '@/core/auth'

/** As the news function returns them (supabase/functions/news). */
export interface Story { title: string; link: string; source: string; published: string | null; summary: string; image: string | null }
export type Topic = 'world' | 'technology' | 'space' | 'sports'
export const TOPICS: { value: Topic; label: string }[] = [
  { value: 'world', label: 'World' }, { value: 'technology', label: 'Tech' }, { value: 'space', label: 'Space' }, { value: 'sports', label: 'Sports' },
]
export const topicStore = syncSetting('newsTopic', createStore<Topic>('newsTopic', () => 'world', oneOf(...TOPICS.map((t) => t.value))))
export const useTopic = () => useStore(topicStore)

/** Only well-formed stories with web links are shown. */
export const isStory = (s: unknown): s is Story => {
  const x = s as Story | null
  return !!x && typeof x.title === 'string' && typeof x.source === 'string' && typeof x.summary === 'string' && typeof x.link === 'string' && /^https?:\/\//.test(x.link)
    && (x.image === null || (typeof x.image === 'string' && x.image.startsWith('https://'))) && (x.published === null || typeof x.published === 'string')
}

/** "5 min ago", "3 h ago", "2 days ago". */
export function age(published: string | null, now = Date.now()): string {
  if (!published) return ''
  const minutes = Math.max(0, Math.round((now - Date.parse(published)) / 60_000))
  if (minutes < 60) return minutes < 2 ? 'just now' : `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

const FRESH_MS = 10 * 60_000
const cache = new Map<Topic, { at: number; stories: Story[] }>()

export type NewsState = { status: 'off' } | { status: 'loading' } | { status: 'ready'; stories: Story[]; failed: string[] } | { status: 'failed'; error: string }

export function useNews(topic: Topic): NewsState {
  const { status: auth } = useAuth()
  const on = isSupabaseConfigured && auth === 'signed-in'
  const [state, setState] = useState<{ topic: Topic; value: NewsState } | null>(null)
  useEffect(() => {
    if (!on) return
    let stopped = false
    const hit = cache.get(topic)
    if (hit && Date.now() - hit.at < FRESH_MS) { setState({ topic, value: { status: 'ready', stories: hit.stories, failed: [] } }); return }
    void (async () => {
      const sb = await getSupabase()
      const { data, error } = await sb.functions.invoke<{ stories: Story[]; failed: string[] }>(`news?topic=${topic}`, { method: 'GET' })
      if (stopped) return
      if (error || !Array.isArray(data?.stories)) {
        const missing = (error as { context?: Response } | null)?.context?.status === 404
        setState({ topic, value: { status: 'failed', error: missing ? 'The news function is not published yet. The README has the steps.' : 'The news could not be loaded.' } })
        return
      }
      const stories = data.stories.filter(isStory)
      cache.set(topic, { at: Date.now(), stories })
      setState({ topic, value: { status: 'ready', stories, failed: Array.isArray(data.failed) ? data.failed.map(String) : [] } })
    })()
    return () => { stopped = true }
  }, [on, topic])
  if (!on) return { status: 'off' }
  return state?.topic === topic ? state.value : { status: 'loading' }
}
