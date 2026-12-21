import { weekday, type DateKey } from '@/core/dates'
import { hash } from '@/core/random'

/**
 * Placeholder meal plan. Replace this file's data source when Plateful is integrated.
 * Like Plateful's own plan, a meal belongs to a day but has no time or slot.
 */
export interface PlannedMeal {
  id: string
  name: string
  minutes: number
  servings: number
}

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

export const mealsOn = (date: DateKey) => WEEK[weekday(date)]!

/** Was anything planned that day? Older days use sample history. */
export const wasPlanned = (date: DateKey) => hash(date + 'meals') < 0.8

export const useMeals = () => ({ sample: true, on: mealsOn })
