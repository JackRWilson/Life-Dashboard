import { syncSetting } from '@/core/settingsSync'
import { useMemo, type ComponentType } from 'react'
import { useApps, type AppId } from '@/core/apps'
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
import { dropInLines, hasRoom, placeLines, shownLines, stepInLines, withHidden, type Lines, type Side } from './lines'
import { WeekWidget } from './WeekWidget'

export interface Widget {
  id: string
  name: string
  /** Columns it would like. A line's widgets grow or shrink from there to fill it (arrange.ts). */
  span: 1 | 2 | 3
  /** A few lines of text: two of these can share a column, one above the other. */
  short?: boolean
  /** The app it shows: turned off in Settings, the widget goes too. */
  app?: AppId
  component: ComponentType
}

/** To add a widget, add it here, and to DEFAULT_ROWS where it should start out. */
export const WIDGETS: Widget[] = [
  { id: 'tasks', name: 'Tasks', span: 1, app: 'tally', component: TasksWidget },
  { id: 'habits', name: 'Habits', span: 1, app: 'habits', component: HabitsWidget },
  { id: 'workout', name: 'Workout', span: 1, app: 'tempo', component: WorkoutWidget },
  { id: 'week', name: 'This week', span: 3, component: WeekWidget },
  { id: 'meals', name: 'Meals', span: 1, app: 'plateful', component: MealsWidget },
  { id: 'health', name: 'Health', span: 2, component: HealthWidget },
  { id: 'mood', name: 'Mood', span: 1, app: 'mood', component: MoodWidget },
  { id: 'weather', name: 'Weather', span: 1, component: WeatherWidget },
  { id: 'news', name: 'News', span: 1, component: NewsWidget },
  { id: 'word', name: 'Word of the day', span: 1, short: true, component: WordWidget },
  { id: 'fact', name: 'Fun facts', span: 1, short: true, component: FactWidget },
]

/** Home on a computer until you change it: the day's widgets, the week, then the rest. */
export const DEFAULT_ROWS: Lines = [['tasks', 'habits', 'workout'], ['week'], ['weather', 'meals', 'mood'], ['news', 'health'], ['word', 'fact']]

/** `rows` are the lines on a computer; `order` is for phones and narrow windows, which have their own. */
interface Layout { order: string[]; hidden: string[]; rows?: Lines }
const DEFAULT: Layout = { order: DEFAULT_ROWS.flat(), hidden: [], rows: DEFAULT_ROWS }
const store = syncSetting('dashboard', createStore<Layout>('dashboard', () => DEFAULT,
  (v) => isRecord(v) && arrayOf(isString)(v.order) && arrayOf(isString)(v.hidden) && (v.rows === undefined || arrayOf(arrayOf(isString))(v.rows))))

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

const widget = (id: string) => WIDGETS.find((w) => w.id === id)
const isWide = (id: string) => widget(id)?.span === 3

/** Known ids once each, and the ones a saved layout doesn't have (added in later versions) at the end. */
function complete(rows: Lines): Lines {
  const left = new Set(WIDGETS.map((w) => w.id))
  const out = rows.map((row) => row.filter((id) => left.delete(id))).filter((row) => row.length)
  return left.size ? [...out, [...left]] : out
}

const WEEK_APPS: AppId[] = ['tally', 'tempo', 'plateful', 'habits', 'mood']

/** Home's widgets as placed on this screen, and changing that. Each kind of screen keeps its own arrangement. */
export function useLayout() {
  const layout = useStore(store)
  const columns = useColumns()
  const appOn = useApps()
  const { hidden } = layout
  // Widgets of apps that are off are left out altogether; the saved layout keeps their places for when they're back.
  const off = WIDGETS.filter((w) => (w.app ? !appOn(w.app) : w.id === 'week' && !WEEK_APPS.some(appOn))).map((w) => w.id).join()
  const lined = columns > 2
  const { placed, lines, order, rows } = useMemo(() => {
    const show = (id: string) => !layout.hidden.includes(id) && !off.split(',').includes(id)
    const order = complete([layout.order]).flat()
    const rows = complete(layout.rows ?? DEFAULT_ROWS)
    const lines = shownLines(rows, order.filter(show), isWide)
    return {
      order, rows, lines,
      placed: lined ? placeLines(lines.map((l) => l.map((id) => widget(id)!))) : arrange(order.filter(show).map((id) => widget(id)!), columns),
    }
  }, [layout, columns, lined, off])
  const visible = placed.map((p) => p.item)
  const gone = WIDGETS.filter((w) => hidden.includes(w.id) && !off.split(',').includes(w.id))

  const saveLines = (next: Lines) => store.set({ order, hidden, rows: withHidden(next, rows) })
  const saveOrder = (next: string[]) => {
    // Hidden widgets keep their places among the others.
    const queue = [...next], shown = new Set(next)
    store.set({ ...layout, order: order.map((x) => (shown.has(x) ? queue.shift()! : x)) })
  }
  const stepped = (id: string, by: -1 | 1) => (lined ? stepInLines(lines, id, by, isWide) : stepShown(visible, columns, id, by))
  return {
    /** Every widget, the hidden ones last. */
    all: [...visible, ...gone],
    visible,
    hidden: gone,
    placed,
    columns,
    isVisible: (id: string) => !hidden.includes(id),
    setVisible: (id: string, show: boolean) =>
      store.set({ ...layout, hidden: show ? hidden.filter((x) => x !== id) : [...new Set([...hidden, id])] }),
    reset: () => store.set(DEFAULT),
    canStep: (id: string, by: -1 | 1) => stepped(id, by) !== null,
    step: (id: string, by: -1 | 1) => {
      const next = stepped(id, by)
      if (!next) return
      if (lined) saveLines(next as Lines)
      else saveOrder(next as string[])
    },
    /** What a widget dragged over another needs to know (sideAt). */
    lineOf: (id: string, target: string) => {
      const line = lined ? lines.find((l) => l.includes(target)) ?? [] : visible.map((w) => w.id)
      return { alone: line.length === 1, room: !lined || hasRoom(line, id) }
    },
    drop: (id: string, target: string, side: Side) => {
      if (lined) return saveLines(dropInLines(lines, id, target, side))
      const rest = visible.map((w) => w.id).filter((x) => x !== id)
      saveOrder(dropAt(visible, columns, id, rest.indexOf(target) + (side === 'right' || side === 'below' ? 1 : 0)))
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
