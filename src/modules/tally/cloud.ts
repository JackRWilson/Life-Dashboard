import { getSupabase } from '@/core/supabase'
import type { TallyState } from './core'
import type { Transport } from './sync'

/** Tally's own table: one row per user, holding everything, with a version for safe saving. */
export function cloudTransport(userId: string): Transport {
  const table = async () => (await getSupabase()).from('tally_data')
  return {
    async version() {
      const { data, error } = await (await table()).select('version').eq('user_id', userId).maybeSingle()
      if (error) throw error
      return data ? Number(data.version) : 0
    },
    async load() {
      const { data, error } = await (await table()).select('data, version').eq('user_id', userId).maybeSingle()
      if (error) throw error
      return data && { version: Number(data.version), state: data.data as TallyState }
    },
    async save(state, version) {
      const { data, error } = await (await table())
        .update({ data: state, version: version + 1, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('version', version)
        .select('version')
      if (error) throw error
      return data.length > 0
    },
  }
}
