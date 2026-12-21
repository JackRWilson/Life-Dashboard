import { Check, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { shortDate, type DateKey } from '@/core/dates'
import { useHabits } from './HabitsProvider'
import { nextValue, statusOn, valueOn, type Habit } from './model'

const STATUS_TEXT = {
  done: 'done', missed: 'not done', clean: 'clean', slipped: 'slipped', pending: 'open', off: 'not tracked',
}

/** One habit on one day. Tap to count up; tap again when it is decided to clear it. */
export function HabitToggle({ habit, date, today }: { habit: Habit; date: DateKey; today: DateKey }) {
  const { logs, setValue } = useHabits()
  const status = statusOn(habit, logs, date, today)
  const value = valueOn(logs, habit.id, date)

  let content = null
  if (status === 'slipped') content = <X size={16} strokeWidth={2.6} aria-hidden />
  else if (status === 'done' || status === 'clean') content = <Check size={16} strokeWidth={2.6} aria-hidden />
  else if (value > 0 && status !== 'off') content = value

  const progress = habit.kind === 'build' && habit.target > 1 && status !== 'done' ? value / habit.target : 0
  const count = habit.target > 1 || value > 1 ? `, ${value} of ${habit.target}` : ''
  return (
    <button
      type="button"
      className="habit-toggle"
      data-status={status}
      data-kind={habit.kind}
      disabled={status === 'off'}
      style={{ '--progress': `${progress * 100}%` } as CSSProperties}
      aria-label={`${habit.name}, ${shortDate(date)}: ${STATUS_TEXT[status]}${count}`}
      onClick={() => setValue(habit.id, date, nextValue(habit, value))}
    >
      {content}
    </button>
  )
}
