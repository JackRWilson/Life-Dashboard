import { expect, it } from 'vitest'
import { dropInLines, placeLines, shownLines, sideAt, stepInLines, withHidden, type Lines } from './lines'
import { DEFAULT_ROWS, WIDGETS } from './widgets'

const isWide = (id: string) => id === 'week'
const all = WIDGETS.map((w) => w.id)
const text = (l: Lines | null) => l?.map((x) => x.join(' ')).join(' / ')

it('every widget has a place in the default layout, and every line fills the width', () => {
  expect(DEFAULT_ROWS.flat().sort()).toEqual([...all].sort())
  const placed = placeLines(DEFAULT_ROWS.map((l) => l.map((id) => WIDGETS.find((w) => w.id === id)!)))
  DEFAULT_ROWS.forEach((_, i) => expect(placed.filter((p) => p.row === i + 1).reduce((n, p) => n + p.cols, 0)).toBe(12))
  // Health is the large one, right of News.
  expect(placed.find((p) => p.item.id === 'news')).toMatchObject({ col: 1, cols: 4 })
  expect(placed.find((p) => p.item.id === 'health')).toMatchObject({ col: 5, cols: 8 })
})

it('any layout can be built by dropping widgets one by one', () => {
  let lines: Lines = [all.slice(0, 4), all.slice(4, 8), all.slice(8)]
  const want = [['fact'], ['week'], ['news', 'tasks', 'health', 'mood'], ['habits', 'meals'], ['word', 'weather', 'workout']]
  want.forEach((line, i) => line.forEach((id, j) => {
    lines = j ? dropInLines(lines, id, line[j - 1]!, 'right') : i ? dropInLines(lines, id, want[i - 1]![0]!, 'below') : dropInLines(lines, id, lines[0]!.find((x) => x !== id)!, 'above')
  }))
  expect(lines).toEqual(want)
})

it('a full line takes no more, but its own widgets still move in it', () => {
  const lines = [['a', 'b', 'c', 'd'], ['e']]
  expect(dropInLines(lines, 'e', 'a', 'left')).toBe(lines)
  expect(text(dropInLines(lines, 'd', 'a', 'left'))).toBe('d a b c / e')
  expect(text(dropInLines(lines, 'e', 'a', 'above'))).toBe('e / a b c d')
})

it('hiding leaves nothing stranded, and showing again puts it back', () => {
  const rows = [['a', 'b'], ['week'], ['c', 'd'], ['e']]
  expect(text(shownLines(rows, ['a', 'week', 'c', 'd', 'e'], isWide))).toBe('week / a c d / e')
  expect(text(shownLines(rows, ['a', 'b', 'week', 'c', 'd', 'e'], isWide))).toBe('a b / week / c d / e')
  const kept = withHidden([['c', 'd'], ['a']], [['a', 'b'], ['c', 'd']])
  expect(text(kept)).toBe('c d / a b')
})

it('arrows reach every line, and stop at the ends', () => {
  let lines: Lines | null = [['a', 'b', 'c'], ['week'], ['d', 'e']]
  const seen: string[] = []
  for (let n = 0; lines && n < 20; n++) { seen.push(text(lines)!); lines = stepInLines(lines, 'a', 1, isWide) }
  expect(seen).toEqual(['a b c / week / d e', 'b a c / week / d e', 'b c a / week / d e', 'b c / a / week / d e', 'b c / week / a / d e',
    'b c / week / a d e', 'b c / week / d a e', 'b c / week / d e a', 'b c / week / d e / a'])
  expect(text(stepInLines([['a', 'b'], ['week']], 'week', -1, isWide))).toBe('week / a b')
})

it('sides: edges make a new line, the middle goes beside', () => {
  const free = { alone: false, room: true }
  expect(sideAt(0.3, 0.5, 3, free)).toBe('left')
  expect(sideAt(0.7, 0.5, 3, free)).toBe('right')
  expect(sideAt(0.3, 0.1, 3, free)).toBe('above')
  expect(sideAt(0.3, 0.4, 3, { alone: false, room: false })).toBe('above')
  expect(sideAt(0.5, 0.6, 3, { alone: true, room: true })).toBe('below')
  expect(sideAt(0.9, 0.4, 1, free)).toBe('above')
})
