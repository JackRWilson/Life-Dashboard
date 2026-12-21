import { toKey, weekday, type DateKey } from '@/core/dates'
import { hash } from '@/core/random'
import type { PlannedMeal } from './app'

/** Placeholder meal plan, shown while signed out. */
const M = (name: string, minutes: number, servings: number): PlannedMeal => ({ id: name, name, minutes, servings })
const WEEK: PlannedMeal[][] = [
  /* Sun */ [M('Overnight oats', 10, 4), M('Sheet-pan chicken and vegetables', 50, 4)],
  /* Mon */ [M('Greek yogurt and berries', 5, 1), M('Turkey and avocado wrap', 10, 1), M('Salmon rice bowls', 30, 2)],
  /* Tue */ [M('Overnight oats', 5, 1), M('Black bean tacos', 25, 3)],
  /* Wed */ [M('Leftover black bean tacos', 5, 1), M('Pesto pasta with peas', 20, 3)],
  /* Thu */ [M('Egg and spinach scramble', 10, 1), M('Beef and broccoli stir-fry', 25, 3)],
  /* Fri */ [M('Leftover stir-fry', 5, 1), M('Homemade pizza', 45, 3)],
  /* Sat */ [M('Banana pancakes', 20, 2), M('Lentil soup', 40, 4)],
]

/** Some past days have nothing, as in real life. */
export const sampleOn = (date: DateKey): PlannedMeal[] =>
  date < toKey(new Date()) && hash(date + 'meals') >= 0.8 ? [] : WEEK[weekday(date)]!
