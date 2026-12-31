/** Pearson correlation, or null when it is undefined (too few points or no variation). */
export function correlation(points: { x: number; y: number }[]): number | null {
  const n = points.length
  if (n < 3) return null
  const mx = points.reduce((s, p) => s + p.x, 0) / n
  const my = points.reduce((s, p) => s + p.y, 0) / n
  let [xy, xx, yy] = [0, 0, 0]
  for (const p of points) {
    xy += (p.x - mx) * (p.y - my)
    xx += (p.x - mx) ** 2
    yy += (p.y - my) ** 2
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : null
}

export function describeCorrelation(r: number): string {
  const size = Math.abs(r)
  if (size < 0.1) return 'No visible relationship'
  const strength = size < 0.3 ? 'Weak' : size < 0.5 ? 'Moderate' : 'Strong'
  return `${strength} relationship: when one is higher, the other tends to be ${r > 0 ? 'higher' : 'lower'}`
}

export interface DayFigures { mood: number | null; habits: number | null; tasks: { done: number; total: number } }

/**
 * The best and the toughest of these days. The day's average mood decides, as the Mood tab shows it; habits and
 * tasks only settle a tie. With mood logged on fewer than three of the days, habits and tasks decide.
 */
export function bestAndToughest(days: string[], of: (day: string) => DayFigures): { best: string; toughest: string; byMood: boolean } | null {
  const all = days.map((day) => {
    const { mood, habits, tasks } = of(day)
    const parts = [habits, tasks.total ? tasks.done / tasks.total : null].filter((v) => v !== null)
    return { day, mood, rest: parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null }
  })
  const felt = all.filter((d) => d.mood !== null), byMood = felt.length >= 3
  const list = byMood ? felt : all.filter((d) => d.rest !== null)
  if (list.length < 3) return null
  list.sort((a, b) => (byMood ? b.mood! - a.mood! : 0) || (b.rest ?? 0.5) - (a.rest ?? 0.5))
  return { best: list[0]!.day, toughest: list.at(-1)!.day, byMood }
}
