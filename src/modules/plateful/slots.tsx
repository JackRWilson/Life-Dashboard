import type { PlannedMeal } from './app'

/** The part of the day above a meal in a list, where it changes. Nothing when no meal is sorted. */
export function SlotHeading({ meals, i }: { meals: PlannedMeal[]; i: number }) {
  if (!meals.some((m) => m.slot)) return null
  const name = (m?: PlannedMeal) => m && (m.slot ?? 'not sorted')
  return name(meals[i]) === name(meals[i - 1]) ? null : <span className="meal-slot">{name(meals[i])}</span>
}
