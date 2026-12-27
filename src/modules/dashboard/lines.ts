import { share, type Placed, type Sized } from './arrange'

/** Home on a wide screen: lines of widget ids, top to bottom, each line left to right. */
export type Lines = string[][]
/** Where a widget is dropped: beside another one, in its line, or on a line of its own over or under it. */
export type Side = 'left' | 'right' | 'above' | 'below'

/** More than this in a line gets too narrow to read. */
export const MAX_IN_LINE = 4

/**
 * The lines as shown: only what's visible. One left on its own because the others of its line were hidden joins the
 * nearest line with room; one put on a line of its own stays there.
 */
export function shownLines(rows: Lines, visible: string[], isWide: (id: string) => boolean): Lines {
  const out: { ids: string[]; left: boolean }[] = []
  for (const row of rows) {
    const ids = row.filter((id) => visible.includes(id))
    // Too many, such as after showing hidden ones again: the rest go on the next line.
    for (let i = 0; i < ids.length; i += MAX_IN_LINE) out.push({ ids: ids.slice(i, i + MAX_IN_LINE), left: row.length > 1 })
  }
  for (const line of [...out]) {
    const [id] = line.ids
    if (line.ids.length !== 1 || !line.left || isWide(id!)) continue
    const at = out.indexOf(line)
    const near = out.filter((l) => l !== line && l.ids.length < MAX_IN_LINE && !(l.ids.length === 1 && isWide(l.ids[0]!)))
      .sort((a, b) => Math.abs(out.indexOf(a) - at) - Math.abs(out.indexOf(b) - at) || a.ids.length - b.ids.length)[0]
    if (!near) continue
    near.ids = out.indexOf(near) < at ? [...near.ids, id!] : [id!, ...near.ids]
    out.splice(at, 1)
  }
  return out.map((l) => l.ids)
}

/** Puts hidden widgets back in an edited layout, beside one they shared a line with, so they return there. */
export function withHidden(lines: Lines, before: Lines): Lines {
  const out = lines.map((l) => [...l])
  const shown = new Set(lines.flat())
  for (const row of before) {
    const mate = row.find((id) => shown.has(id))
    const missing = row.filter((id) => !shown.has(id))
    if (!missing.length) continue
    if (mate) out.find((l) => l.includes(mate))!.push(...missing)
    else out.push(missing)
  }
  return out
}

/** Each line fills the width, shared by what each widget would like. */
export function placeLines<T extends Sized>(lines: T[][]): Placed<T>[] {
  return lines.flatMap((line, i) => {
    const widths = share(line.map((w) => w.span), line.length > 2 ? 4 : 3)
    let col = 1
    return line.map((item, j) => {
      const place = { item, row: i + 1, rows: 1, col, cols: widths[j]! }
      col += widths[j]!
      return place
    })
  })
}

/** Whether a widget can go in a line: there's room, or it's in it already. */
export const hasRoom = (line: string[], id: string) => line.includes(id) || line.length < MAX_IN_LINE

/** The lines after dropping a widget at a side of another. */
export function dropInLines(lines: Lines, id: string, target: string, side: Side): Lines {
  const line = lines.find((l) => l.includes(target))
  if (id === target || !line || ((side === 'left' || side === 'right') && !hasRoom(line, id))) return lines
  const rest = lines.map((l) => l.filter((x) => x !== id)).filter((l) => l.length)
  const at = rest.findIndex((l) => l.includes(target))
  if (side === 'above' || side === 'below') return rest.toSpliced(at + (side === 'below' ? 1 : 0), 0, [id])
  return rest.with(at, rest[at]!.toSpliced(rest[at]!.indexOf(target) + (side === 'right' ? 1 : 0), 0, id))
}

/**
 * The lines after one press of an arrow: along the line, then out of it onto a line of its own, then into the next.
 * Null when there's nowhere left to go.
 */
export function stepInLines(lines: Lines, id: string, by: -1 | 1, isWide: (id: string) => boolean): Lines | null {
  const at = lines.findIndex((l) => l.includes(id))
  const line = lines[at]
  if (!line) return null
  const next = line[line.indexOf(id) + by]
  if (next) return dropInLines(lines, id, next, by < 0 ? 'left' : 'right')
  if (line.length > 1) return dropInLines(lines, id, line.find((x) => x !== id)!, by < 0 ? 'above' : 'below')
  const other = lines[at + by]
  if (!other) return null
  const joins = !isWide(id) && other.length < MAX_IN_LINE && !(other.length === 1 && isWide(other[0]!))
  const end = by < 0 ? other.at(-1)! : other[0]!
  return dropInLines(lines, id, end, joins ? (by < 0 ? 'right' : 'left') : by < 0 ? 'above' : 'below')
}

/** Which side of a widget a point is on, as shares of its size (below 0 or over 1 is outside it). */
export function sideAt(x: number, y: number, columns: number, { alone, room }: { alone: boolean; room: boolean }): Side {
  const half = y < 0.5 ? 'above' : 'below'
  if (columns === 1) return half
  const beside = x < 0.5 ? 'left' : 'right'
  if (columns === 2) return beside
  if (!room || y < 0.2 || y > 0.8) return half
  return alone && x > 0.2 && x < 0.8 ? half : beside
}
