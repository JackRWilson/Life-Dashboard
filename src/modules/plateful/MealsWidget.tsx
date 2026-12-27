import { Link } from 'react-router'
import { addDays, formatMinutes, useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { useMeals } from './MealsProvider'
import { SlotHeading } from './slots'

export function MealsWidget() {
  const today = useToday()
  const { on, sample, status, error } = useMeals()
  const meals = on(today)
  const next = on(addDays(today, 1)).map((m) => m.name).join(', ')
  return (
    <Card title="Meals" module="plateful" sample={sample} className="fill">
      {status === 'loading' ? <p className="muted">Loading meals…</p>
        : status === 'failed' ? <p className="error-text" role="alert">Plateful could not be loaded. {error ?? 'Reload to try again.'}</p>
        : status === 'empty' ? <p className="muted">There are no meals in this account yet. <Link to="/plateful#/meals" viewTransition>Add some in Plateful</Link>, or sign in there on the device that has them.</p>
        : <>
          {meals.length ? (
            <ul className="rows">
              {meals.map((m, i) => (
                <li key={m.id}>
                  <Link className="grow row-link" to={sample ? '/plateful' : `/plateful#/meals/${m.id}`} viewTransition>
                    <SlotHeading meals={meals} i={i} />
                    {m.name}
                  </Link>
                  {m.minutes && <span className="muted">{formatMinutes(m.minutes)}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">Nothing is planned. <Link to="/plateful#/plan" viewTransition>Plan a meal</Link></p>}
          {error && <p className="error-text" role="alert">{error}</p>}
          {next && <p className="card-footer muted">Tomorrow: {next}</p>}
        </>}
    </Card>
  )
}
