import { expect, it } from 'vitest'
import { arrange, type Sized } from './arrange'
import { dropAt, stepShown, WIDGETS } from './widgets'

const COLUMNS = [2, 3, 4]
/** Every choice of visible widgets. */
const choices = Array.from({ length: 2 ** WIDGETS.length - 1 }, (_, n) => WIDGETS.filter((_, i) => (n + 1) & (1 << i)))

it('fills the grid exactly, whichever widgets are shown', () => {
  for (const columns of COLUMNS) for (const shown of choices) {
    const placed = arrange(shown, columns)
    expect(placed.map((p) => p.item.id).sort()).toEqual(shown.map((w) => w.id).sort())
    const cells = new Set(placed.flatMap((p) => Array.from({ length: p.rows * p.cols }, (_, i) => `${p.row + Math.floor(i / p.cols)}:${p.col + (i % p.cols)}`)))
    const area = placed.reduce((sum, p) => sum + p.rows * p.cols, 0)
    const rows = Math.max(...placed.map((p) => p.row + p.rows - 1))
    if (cells.size !== area || area !== rows * 12 || placed.some((p) => p.col + p.cols > 13)) throw new Error(`${columns} columns: ${shown.map((w) => w.id)}`)
  }
}, 60_000)

it('leaves no widget alone on a line unless it is that wide by design, or the only one', () => {
  for (const columns of COLUMNS) for (const shown of choices) {
    const alone = arrange(shown, columns).filter((p) => p.cols === 12 && p.item.span < columns)
    if (shown.length > 1 && alone.length) throw new Error(`${columns} columns: ${alone.map((p) => p.item.id)} of ${shown.map((w) => w.id)}`)
  }
}, 60_000)

it('keeps the order when it already fits, and moves only a full-width item when it does not', () => {
  const one = (id: string): Sized => ({ id, span: 1 }), week = { id: 'week', span: 3 }
  const ids = (items: Sized[], columns: number) => arrange(items, columns).map((p) => p.item.id).join('')
  expect(ids([one('a'), one('b'), one('c'), one('d'), one('e')], 3)).toBe('abcde')
  expect(ids([one('a'), week, one('b')], 3)).toBe('weekab')
})

it('an arrow moves a widget as shown, or does nothing at the ends', () => {
  const one = (id: string) => ({ id, span: 1 as const }), week = { id: 'week', span: 3 as const }
  expect(stepShown([one('a'), one('b'), one('c')], 3, 'a', 1)).toEqual(['b', 'a', 'c'])
  // Between a and b the week would only be moved back, so it's shown, and saved, above both.
  expect(stepShown([one('a'), one('b'), week], 3, 'week', -1)).toEqual(['week', 'a', 'b'])
  expect(stepShown([one('a'), one('b')], 3, 'a', -1)).toBeNull()
})

it('a dropped widget lands where it was put, whichever it is and wherever that is', () => {
  const all = WIDGETS.map((w) => w.id)
  for (const columns of [1, ...COLUMNS]) for (const id of all) for (let index = 0; index < all.length; index++) {
    const order = dropAt(WIDGETS, columns, id, index)
    expect([...order].sort()).toEqual([...all].sort())
    // Saving it shows the very same thing again.
    expect(arrange(order.map((x) => WIDGETS.find((w) => w.id === x)!), columns).map((p) => p.item.id)).toEqual(order)
    const wide = WIDGETS.find((w) => w.id === id)!.span >= columns
    const off = Math.abs(order.indexOf(id) - index)
    if (off > (wide || columns === 2 ? 2 : 1)) throw new Error(`${columns} columns: ${id} to ${index} landed at ${order.indexOf(id)}`)
  }
})
