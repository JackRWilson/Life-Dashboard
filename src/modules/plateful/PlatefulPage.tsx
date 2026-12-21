import { formatDate, range, useToday, weekStart } from '@/core/dates'
import { AppPending } from '@/ui/AppPending'
import { Card, PageHeader } from '@/ui/ui'
import { MealList } from './MealsWidget'
import { useMeals } from './meals'

export default function PlatefulPage() {
  const today = useToday()
  const { on } = useMeals()
  return (
    <>
      <PageHeader title="Plateful">Weekly meal planning and shopping lists.</PageHeader>
      <AppPending app="plateful">
        This is a preview of the week with sample meals. Your real recipes, plan and shopping list are still in the Plateful app.
      </AppPending>
      <div className="day-grid">
        {range(weekStart(today), 7).map((d) => (
          <Card key={d} title={formatDate(d, { weekday: 'long' })} className={d === today ? 'is-today' : ''}
            aside={<span className="muted">{formatDate(d, { month: 'short', day: 'numeric' })}</span>}>
            <MealList meals={on(d)} />
          </Card>
        ))}
      </div>
    </>
  )
}
