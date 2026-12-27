export interface Sized { id: string; span: number; short?: boolean }
/** An item's place on a grid of twelve columns (or the only one, on phones); `row` and `col` count from 1. */
export interface Placed<T> { item: T; row: number; rows: number; col: number; cols: number }

const GRID = 12

/** A column of a line: one item, or two stacked. */
type Cell<T> = T[]
interface Plan<T> { cost: number; lines: Cell<T>[][] }

/**
 * Places items in lines that are always full, so nothing leaves a gap or ends up on a line of its own unless it
 * is wide enough to want one. Keeps the given order, except that a full-width item may move past a few others.
 */
export function arrange<T extends Sized>(items: T[], columns: number): Placed<T>[] {
  if (columns <= 1) return items.map((item, i) => ({ item, row: i + 1, rows: 1, col: 1, cols: 1 }))
  let best: Plan<T> | null = null
  for (const { order, moved } of orders(items, columns)) {
    // The orders come least moved first, so from here on moving alone costs more than the best.
    if (best && moved * 1.5 >= best.cost) break
    const plan = split(order, columns)
    const cost = plan.cost + moved * 1.5
    if (!best || cost < best.cost) best = { cost, lines: plan.lines }
  }

  const placed: Placed<T>[] = []
  let row = 1
  for (const line of best?.lines ?? []) {
    const rows = Math.max(...line.map((cell) => cell.length))
    const widths = share(line.map((cell) => spanOf(cell, columns)), columns)
    let col = 1
    line.forEach((cell, i) => {
      const cols = widths[i]!
      cell.forEach((item, j) => placed.push({ item, row: row + j, rows: cell.length === 1 ? rows : 1, col, cols }))
      col += cols
    })
    row += rows
  }
  return placed
}

const spanOf = (cell: Cell<Sized>, columns: number) => Math.min(columns, Math.max(...cell.map((x) => x.span)))

/** The order as given, and those with the full-width items moved. */
function orders<T extends Sized>(items: T[], columns: number) {
  let list = [{ order: items, moved: 0 }]
  for (const wide of items.filter((x) => x.span >= columns)) {
    list = list.flatMap(({ order, moved }) => {
      const at = order.indexOf(wide), rest = order.filter((x) => x !== wide)
      return order.map((_, to) => ({ order: [...rest.slice(0, to), wide, ...rest.slice(to)], moved: moved + Math.abs(to - at) }))
    })
  }
  // The least changed first: it wins a tie.
  return list.sort((a, b) => a.moved - b.moved)
}

/** The best way to cut an order into lines. */
function split<T extends Sized>(items: T[], columns: number): Plan<T> {
  // plans[i] is the best plan for the items from i on.
  const plans: Plan<T>[] = []
  plans[items.length] = { cost: 0, lines: [] }
  for (let start = items.length - 1; start >= 0; start--) {
    let best: Plan<T> = { cost: Infinity, lines: [] }
    const extend = (line: Cell<T>[], next: number) => {
      if (line.length) {
        const rest = plans[next]!
        const cost = lineCost(line, columns) + rest.cost
        if (cost < best.cost) best = { cost, lines: [line, ...rest.lines] }
      }
      if (line.length === columns || next === items.length) return
      const a = items[next]!, b = items[next + 1]
      extend([...line, [a]], next + 1)
      if (b && a.span === 1 && b.span === 1) extend([...line, [a, b]], next + 2)
    }
    extend([], start)
    plans[start] = best
  }
  return plans[0]!
}

/** How far a line is from ideal: stretched a little is fine, squeezed less so, and one alone is a last resort. */
function lineCost(line: Cell<Sized>[], columns: number) {
  const total = line.reduce((sum, cell) => sum + spanOf(cell, columns), 0)
  const stacks = line.reduce((sum, cell) => sum + (cell.length === 1 ? 0 : cell.every((x) => x.short) ? 0.5 : 6), 0)
  const alone = line.length === 1 && total < columns ? 100 : 0
  return stacks + alone + (total <= columns ? (columns - total) ** 2 : (total - columns) * 10)
}

/** Divides the twelve columns by span, with a usable width for each. */
export function share(spans: number[], columns: number): number[] {
  const widths = spans.map(() => GRID / columns)
  for (let left = GRID - widths.length * (GRID / columns); left > 0; left--) {
    let to = 0
    spans.forEach((span, i) => { if (span / widths[i]! > spans[to]! / widths[to]!) to = i })
    widths[to]!++
  }
  return widths
}
