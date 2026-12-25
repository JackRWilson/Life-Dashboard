import type { OwnDate } from './theme'

/** Holidays the decorations know, US-style, with the days each one shows on. */
export type HolidayId = 'christmas' | 'newyear' | 'valentine' | 'stpatrick' | 'easter' | 'july4' | 'halloween' | 'thanksgiving' | 'own'
export interface Holiday { id: HolidayId; name: string }

const md = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const between = (d: Date, from: string, to: string) => md(d) >= from && md(d) <= to
const daysFrom = (d: Date, y: number, m: number, day: number) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(y, m, day).getTime()) / 864e5)

/** Easter Sunday (Gregorian), as month (0-based) and day. */
export function easter(y: number): [number, number] {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return [month - 1, day]
}

/** Thanksgiving: the fourth Thursday of November. */
export function thanksgiving(y: number): number {
  const first = new Date(y, 10, 1).getDay()
  return 1 + ((4 - first + 7) % 7) + 21
}

/** The holiday a day belongs to, if any. Your own dates come first. */
export function holidayOn(d: Date, own: OwnDate[] = []): Holiday | null {
  const mine = own.find((o) => o.day === md(d))
  if (mine) return { id: 'own', name: mine.name }
  const y = d.getFullYear()
  if (md(d) === '12-31' || md(d) === '01-01') return { id: 'newyear', name: 'New Year' }
  if (between(d, '12-01', '12-26')) return { id: 'christmas', name: 'Christmas' }
  if (between(d, '02-10', '02-14')) return { id: 'valentine', name: 'Valentine’s Day' }
  if (between(d, '03-15', '03-17')) return { id: 'stpatrick', name: 'St. Patrick’s Day' }
  const [em, ed] = easter(y), toEaster = daysFrom(d, y, em, ed)
  if (toEaster >= -6 && toEaster <= 0) return { id: 'easter', name: 'Easter' }
  if (between(d, '07-02', '07-04')) return { id: 'july4', name: 'Fourth of July' }
  if (between(d, '10-20', '10-31')) return { id: 'halloween', name: 'Halloween' }
  const toTurkey = d.getMonth() === 10 ? daysFrom(d, y, 10, thanksgiving(y)) : 99
  if (toTurkey >= -4 && toTurkey <= 1) return { id: 'thanksgiving', name: 'Thanksgiving' }
  return null
}
