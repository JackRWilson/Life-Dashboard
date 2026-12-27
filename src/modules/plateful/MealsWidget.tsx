import { Apple, Coffee, Sandwich, ShoppingBasket, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { addDays, formatMinutes, range, useToday, weekStart } from '@/core/dates'
import { Card } from '@/ui/ui'
import type { MealSlot, PlannedMeal } from './app'
import { useMeals, type MealsApi } from './MealsProvider'

const SLOTS: { slot: MealSlot; name: string; icon: LucideIcon }[] = [
  { slot: 'breakfast', name: 'Breakfast', icon: Coffee },
  { slot: 'lunch', name: 'Lunch', icon: Sandwich },
  { slot: 'dinner', name: 'Dinner', icon: UtensilsCrossed },
  { slot: 'snack', name: 'Snack', icon: Apple },
]
/** Tomorrow's pictures: one line of them. */
const TILES = 4

interface Place { key: string; label: string | null; icon: LucideIcon; meal: PlannedMeal | null }

/** A day's meals. A split day always has breakfast, lunch and dinner, planned or not. */
function placesOf(meals: PlannedMeal[], split: boolean): Place[] {
  const place = (meal: PlannedMeal, label: string | null, icon: LucideIcon): Place => ({ key: meal.id, label, icon, meal })
  if (!split) return meals.map((m) => place(m, null, UtensilsCrossed))
  return [
    ...SLOTS.flatMap(({ slot, name, icon }): Place[] => {
      const own = meals.filter((m) => m.slot === slot)
      return own.length || slot === 'snack' ? own.map((m) => place(m, name, icon)) : [{ key: slot, label: name, icon, meal: null }]
    }),
    ...meals.filter((m) => !m.slot).map((m) => place(m, 'Not sorted', UtensilsCrossed)),
  ]
}

/** The meal's photo, or an icon in its place. */
function Photo({ meal, icon: Icon, load }: { meal: PlannedMeal | null; icon: LucideIcon; load: MealsApi['photo'] }) {
  const id = meal?.photoId ?? null
  const [photo, setPhoto] = useState<{ id: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let left = false
    load(id).then((url) => { if (!left) setPhoto({ id, url }) }, () => {})
    return () => { left = true }
  }, [id, load])
  const url = photo?.id === id ? photo?.url : null
  return <span className="meal-photo" data-empty={!meal || undefined}>{url ? <img src={url} alt="" /> : <Icon aria-hidden />}</span>
}

export function MealsWidget() {
  const today = useToday()
  const { on, sample, status, error, split, photo, toBuy } = useMeals()
  const meals = on(today)
  const next = on(addDays(today, 1))
  const minutes = meals.reduce((sum, m) => sum + (m.minutes ?? 0), 0)
  const week = weekStart(today)
  const planned = range(week, 7).filter((d) => on(d).length).length
  const left = status === 'ready' ? toBuy(week) : 0
  const linkTo = (m: PlannedMeal | null) => (sample ? '/plateful' : m ? `/plateful#/meals/${m.id}` : '/plateful#/plan')
  const tomorrow = placesOf(next, split)
  const more = tomorrow.length - TILES

  return (
    <Card title="Meals" module="plateful" sample={sample} className="fill" aside={status === 'ready' && minutes > 0 && <span className="muted">{formatMinutes(minutes)} to make</span>}>
      {status === 'loading' ? <p className="muted">Loading meals…</p>
        : status === 'failed' ? <p className="error-text" role="alert">Plateful could not be loaded. {error ?? 'Reload to try again.'}</p>
        : status === 'empty' ? <p className="muted">There are no meals in this account yet. <Link to="/plateful#/meals" viewTransition>Add some in Plateful</Link>, or sign in there on the device that has them.</p>
        : <>
          {meals.length || split ? (
            <ul className="rows meals-today">
              {placesOf(meals, split).map(({ key, label, icon, meal }) => (
                <li key={key}>
                  <Link className="grow row-link" to={linkTo(meal)} viewTransition>
                    <Photo meal={meal} icon={icon} load={photo} />
                    <span className="grow">
                      {label && <span className="meal-slot">{label}</span>}
                      {meal ? <b>{meal.name}</b> : <span className="muted">Not planned</span>}
                    </span>
                  </Link>
                  {meal?.minutes && <span className="muted">{formatMinutes(meal.minutes)}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">Nothing is planned. <Link to="/plateful#/plan" viewTransition>Plan a meal</Link></p>}
          {error && <p className="error-text" role="alert">{error}</p>}
          <section className="meals-next">
            <h3>Tomorrow</h3>
            {next.length ? (
              <ul>
                {tomorrow.slice(0, TILES).map(({ key, label, icon, meal }) => (
                  <li key={key}>
                    <Link className="row-link" to={linkTo(meal)} viewTransition>
                      <Photo meal={meal} icon={icon} load={photo} />
                      {label && <span className="meal-slot">{label}</span>}
                      <span className={meal ? 'meal-name' : 'muted'}>{meal ? meal.name : 'Not planned'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Nothing yet. <Link to="/plateful#/plan" viewTransition>Plan tomorrow</Link></p>}
            {next.length > 0 && more > 0 && <p className="muted">And {more} more</p>}
          </section>
          <p className="card-footer muted">
            <span>{planned} of 7 days planned this week</span>
            {left > 0 && <Link className="row-link meals-buy" to="/plateful#/shop" viewTransition><ShoppingBasket size={15} aria-hidden />{left} to buy</Link>}
          </p>
        </>}
    </Card>
  )
}
