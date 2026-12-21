import type { SupabaseClient } from '@supabase/supabase-js'
import type { DateKey } from '@/core/dates'
import type { Habit, HabitsData, Logs } from './model'

/** Supabase storage for habits. Row level security limits every query to the signed-in user. */

const PAGE = 1000 // PostgREST returns at most this many rows per request

interface HabitRow {
  id: string
  name: string
  kind: Habit['kind']
  days: number[]
  target: number
  unit: string
  started_on: DateKey
}

const toRow = (h: Habit): HabitRow => ({
  id: h.id, name: h.name, kind: h.kind, days: h.days, target: h.target, unit: h.unit, started_on: h.startedOn,
})
const fromRow = ({ started_on, ...row }: HabitRow): Habit => ({ ...row, startedOn: started_on })

export async function loadHabits(sb: SupabaseClient): Promise<HabitsData> {
  const { data, error } = await sb
    .from('habits')
    .select('id, name, kind, days, target, unit, started_on')
    .order('created_at')
    .order('id')
  if (error) throw error

  const logs: Logs = {}
  for (let from = 0; ; from += PAGE) {
    const { data: rows, error } = await sb
      .from('habit_logs')
      .select('habit_id, date, value')
      .order('date')
      .order('habit_id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    for (const r of rows) (logs[r.habit_id] ??= {})[r.date] = r.value
    if (rows.length < PAGE) break
  }
  return { habits: (data as HabitRow[]).map(fromRow), logs }
}

export async function saveHabit(sb: SupabaseClient, habit: Habit) {
  const { error } = await sb.from('habits').upsert(toRow(habit))
  if (error) throw error
}

/** Its logs are removed with it by the foreign key. */
export async function deleteHabit(sb: SupabaseClient, id: string) {
  const { error } = await sb.from('habits').delete().eq('id', id)
  if (error) throw error
}

export async function saveValue(sb: SupabaseClient, id: string, date: DateKey, value: number) {
  const { error } = value > 0
    ? await sb.from('habit_logs').upsert({ habit_id: id, date, value }, { onConflict: 'habit_id,date' })
    : await sb.from('habit_logs').delete().eq('habit_id', id).eq('date', date)
  if (error) throw error
}

/** Copies habits made before signing in. Safe to repeat: rows keep their ids. */
export async function importHabits(sb: SupabaseClient, { habits, logs }: HabitsData) {
  const { error } = await sb.from('habits').upsert(habits.map(toRow))
  if (error) throw error
  const rows = habits.flatMap((h) =>
    Object.entries(logs[h.id] ?? {}).map(([date, value]) => ({ habit_id: h.id, date, value })),
  )
  for (let i = 0; i < rows.length; i += PAGE) {
    const { error } = await sb.from('habit_logs').upsert(rows.slice(i, i + PAGE), { onConflict: 'habit_id,date' })
    if (error) throw error
  }
}
