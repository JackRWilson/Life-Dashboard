import { syncSetting } from '@/core/settingsSync'
import { useMemo, type ComponentType } from 'react'
import { arrayOf, createStore, isRecord, isString, useStore } from '@/core/store'
import { useMedia, useWide } from '@/core/useWide'
import { FactWidget, WordWidget } from '@/modules/daily/DailyWidgets'
import { HabitsWidget } from '@/modules/habits'
import { HealthWidget } from '@/modules/health'
import { MoodWidget } from '@/modules/mood'
import { NewsWidget } from '@/modules/news/NewsWidget'
import { MealsWidget } from '@/modules/plateful'
import { TasksWidget } from '@/modules/tally'
import { WorkoutWidget } from '@/modules/tempo'
import { WeatherWidget } from '@/modules/weather/WeatherWidget'
import { arrange } from './arrange'
import { WeekWidget } from './WeekWidget'

export interface Widget {
  id: string
  name: string
  /** Columns it would like. A line's widgets grow or shrink from there to fill it (arrange.ts). */
  span: 1 | 2 | 3
  /** A few lines of text: two of these can share a column, one above the other. */
  short?: boolean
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
  { id: 'word', name: 'Word of the day', span: 1, short: true, component: WordWidget },
  { id: 'fact', name: 'Fun fact', span: 1, short: true, component: FactWidget },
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

/** How many columns Home has room for: one on phones, up to four on big screens. */
function useColumns() {
  const wide = useWide(), three = useMedia('(min-width: 1101px)'), four = useMedia('(min-width: 1760px)')
  return !wide ? 1 : four ? 4 : three ? 3 : 2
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
    ids,
    hidden: all.filter((w) => hidden.includes(w.id)),
    isVisible: (id: string) => !hidden.includes(id),
    setVisible: (id: string, show: boolean) =>
      store.set({ order: ids, hidden: show ? hidden.filter((x) => x !== id) : [...new Set([...hidden, id])] }),
    /** Swaps places with the visible neighbor. */
    step: (id: string, by: -1 | 1) => {
      const target = visible[visible.findIndex((w) => w.id === id) + by]
      if (target) store.set({ order: reorder(ids, id, target.id), hidden })
    },
    reset: () => store.set(DEFAULT),
  }
}

/** The visible widgets placed on Home's grid, and moving them there. `draft` is an order to show without saving it. */
export function useArranged(draft: string[] | null) {
  const layout = useLayout()
  const columns = useColumns()
  const { ids } = layout
  const saved = layout.visible
  const visible = draft ? draft.flatMap((id) => saved.find((w) => w.id === id) ?? []) : saved
  const key = visible.map((w) => w.id).join()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `visible` is a new list each render; `key` is what's in it
  const placed = useMemo(() => arrange(visible, columns), [key, columns])
  const save = (next: string[]) => {
    // Hidden widgets keep their places among the others.
    const queue = [...next]
    const shown = new Set(next)
    store.set({ order: ids.map((x) => (shown.has(x) ? queue.shift()! : x)), hidden: layout.hidden.map((w) => w.id) })
  }
  return {
    ...layout,
    placed,
    save,
    /** The order, from the saved one, that puts a widget where another is shown now. */
    dropOn: (id: string, target: string) => dropAt(saved, columns, id, placed.findIndex((p) => p.item.id === target)),
    /** Moves a widget one place earlier or later as shown, which can differ a little from the saved order. */
    step: (id: string, by: -1 | 1) => {
      const next = stepShown(visible, columns, id, by)
      if (next) save(next)
    },
  }
}

/** The order that shows a widget at an index, or as near to it as full lines allow. */
export function dropAt(visible: Pick<Widget, 'id' | 'span' | 'short'>[], columns: number, id: string, index: number): string[] {
  const shown = arrange(visible, columns).map((p) => p.item)
  const item = shown.find((w) => w.id === id)
  const rest = shown.filter((w) => w !== item)
  let best = shown.map((w) => w.id), off = Infinity
  if (!item) return best
  for (let to = 0; to <= rest.length; to++) {
    const result = arrange([...rest.slice(0, to), item, ...rest.slice(to)], columns).map((p) => p.item.id)
    // Between equals, the one that asked for this very place.
    const distance = Math.abs(result.indexOf(id) - index) + Math.abs(to - index) / 100
    if (distance < off) { best = result; off = distance }
  }
  return best
}

/** The order after moving a widget one place as shown, or further if arranging would undo that; null if it can't move. */
export function stepShown(visible: Pick<Widget, 'id' | 'span' | 'short'>[], columns: number, id: string, by: -1 | 1): string[] | null {
  const shown = arrange(visible, columns).map((p) => p.item)
  const ids = shown.map((w) => w.id)
  const from = ids.indexOf(id)
  for (let to = from + by; from >= 0 && to >= 0 && to < ids.length; to += by) {
    const next = reorder(ids, id, ids[to]!)
    const result = arrange(next.map((x) => shown.find((w) => w.id === x)!), columns).map((p) => p.item.id)
    if ((result.indexOf(id) - from) * by > 0) return result
  }
  return null
}
