import { addDays, formatMinutes, useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { useMeals, type PlannedMeal } from './meals'

export function MealList({ meals }: { meals: PlannedMeal[] }) {
  if (!meals.length) return <p className="muted">Nothing is planned.</p>
  return (
    <ul className="rows">
      {meals.map((m) => (
        <li key={m.id}><span className="grow">{m.name}</span><span className="muted">{formatMinutes(m.minutes)}</span></li>
      ))}
    </ul>
  )
}

export function MealsWidget() {
  const today = useToday()
  const { on, sample } = useMeals()
  const next = on(addDays(today, 1)).at(-1)
  return (
    <Card title="Meals" module="plateful" sample={sample} className="fill">
      <MealList meals={on(today)} />
      {next && <p className="card-footer muted">Tomorrow: {next.name}</p>}
    </Card>
  )
}
