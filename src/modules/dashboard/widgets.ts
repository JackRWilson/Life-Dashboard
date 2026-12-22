import { syncSetting } from '@/core/settingsSync'
import type { ComponentType } from 'react'
import { arrayOf, createStore, isRecord, isString, useStore } from '@/core/store'
import { HabitsWidget } from '@/modules/habits'
import { HealthWidget } from '@/modules/health'
import { MoodWidget } from '@/modules/mood'
import { NewsWidget } from '@/modules/news/NewsWidget'
import { MealsWidget } from '@/modules/plateful'
import { TasksWidget } from '@/modules/tally'
import { WorkoutWidget } from '@/modules/tempo'
import { WeatherWidget } from '@/modules/weather/WeatherWidget'
import { WeekWidget } from './WeekWidget'

export interface Widget {
  id: string
  name: string
  /** Columns taken in the three-column grid. */
  span: 1 | 2 | 3
  component: ComponentType
}

/** To add a widget, add it here. The order is the default layout. */
export const WIDGETS: Widget[] = [
  { id: 'tasks', name: 'Tasks', span: 1, component: TasksWidget },
  { id: 'habits', name: 'Habits', span: 1, component: HabitsWidget },
  { id: 'workout', name: 'Workout', span: 1, component: WorkoutWidget },
  { id: 'week', name: 'This week', span: 3, component: WeekWidget },
  { id: 'meals', name: 'Meals', span: 1, component: MealsWidget },
  { id: 'health', name: 'Health', span: 2, component: HealthWidget },
  { id: 'mood', name: 'Mood', span: 1, component: MoodWidget },
  { id: 'weather', name: 'Weather', span: 1, component: WeatherWidget },
  { id: 'news', name: 'News', span: 1, component: NewsWidget },
]

interface Layout { order: string[]; hidden: string[] }
const DEFAULT: Layout = { order: WIDGETS.map((w) => w.id), hidden: [] }
const store = syncSetting('dashboard', createStore<Layout>('dashboard', () => DEFAULT,
  (v) => isRecord(v) && arrayOf(isString)(v.order) && arrayOf(isString)(v.hidden)))

/** Moves an item to the position of another one. */
export function reorder(order: string[], id: string, target: string): string[] {
  const to = order.indexOf(target)
  if (id === target || to < 0) return order
  const rest = order.filter((x) => x !== id)
  return [...rest.slice(0, to), id, ...rest.slice(to)]
}

export function useLayout() {
  const { order, hidden } = useStore(store)
  // Widgets added in later versions go last; removed ones are dropped.
  const all = [
    ...order.flatMap((id) => WIDGETS.find((w) => w.id === id) ?? []),
    ...WIDGETS.filter((w) => !order.includes(w.id)),
  ]
  const ids = all.map((w) => w.id)
  const visible = all.filter((w) => !hidden.includes(w.id))
  return {
    all,
    visible,
    hidden: all.filter((w) => hidden.includes(w.id)),
    isVisible: (id: string) => !hidden.includes(id),
    setVisible: (id: string, show: boolean) =>
      store.set({ order: ids, hidden: show ? hidden.filter((x) => x !== id) : [...new Set([...hidden, id])] }),
    moveTo: (id: string, target: string) => store.set({ order: reorder(ids, id, target), hidden }),
    /** Swaps places with the visible neighbor. */
    step: (id: string, by: -1 | 1) => {
      const target = visible[visible.findIndex((w) => w.id === id) + by]
      if (target) store.set({ order: reorder(ids, id, target.id), hidden })
    },
    reset: () => store.set(DEFAULT),
  }
}
