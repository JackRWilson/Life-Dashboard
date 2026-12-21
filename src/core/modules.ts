import {
  ChartLine, House, ListTodo, Repeat2, Settings, Smile, Dumbbell, UtensilsCrossed, type LucideIcon,
} from 'lucide-react'

export type ModuleId = 'home' | 'tally' | 'tempo' | 'plateful' | 'habits' | 'mood' | 'insights' | 'settings'

export interface ModuleInfo {
  id: ModuleId
  path: string
  name: string
  icon: LucideIcon
  /** The original app, which keeps working on its own. */
  standaloneUrl?: string
}

/** Navigation order. The slide direction between pages follows it too. */
export const MODULES: ModuleInfo[] = [
  { id: 'home', path: '/', name: 'Home', icon: House },
  { id: 'tally', path: '/tally', name: 'Tally', icon: ListTodo, standaloneUrl: 'https://jackrwilson.github.io/Tally/' },
  { id: 'tempo', path: '/tempo', name: 'Tempo', icon: Dumbbell, standaloneUrl: 'https://jackrwilson.github.io/Tempo/' },
  { id: 'plateful', path: '/plateful', name: 'Plateful', icon: UtensilsCrossed, standaloneUrl: 'https://jackrwilson.github.io/Plateful/' },
  { id: 'habits', path: '/habits', name: 'Habits', icon: Repeat2 },
  { id: 'mood', path: '/mood', name: 'Mood', icon: Smile },
  { id: 'insights', path: '/insights', name: 'Insights', icon: ChartLine },
  { id: 'settings', path: '/settings', name: 'Settings', icon: Settings },
]

export const moduleById = (id: ModuleId) => MODULES.find((m) => m.id === id)!
export const moduleByPath = (path: string) => MODULES.find((m) => m.path === '/' + (path.split('/')[1] ?? ''))
