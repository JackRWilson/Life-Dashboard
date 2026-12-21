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
