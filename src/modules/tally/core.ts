import { addDays, fromKey, weekday, type DateKey } from '@/core/dates'

/**
 * Tally's data and rules, ported from its assets/core.js and assets/app.js.
 * Keep them in step with Tally: both apps edit the same document.
 */

/** The data format these rules were written for. Any other version is shown but never edited. */
export const TALLY_FORMAT = 7

export interface TallyTask {
  id: string
  text: string
  done?: boolean
  tag?: string | null
  time?: string | null
}

export interface TallyRule extends Omit<TallyTask, 'done'> {
  freq: 'daily' | 'weekly' | 'interval' | 'monthly'
  days?: number[]
  every?: number
  start: DateKey
  end?: DateKey | null
  done?: Record<DateKey, boolean>
  skip?: Record<DateKey, boolean>
}

/** Only the parts used here. The rest (notes, other settings) is carried along untouched. */
export interface TallyState {
  version: number
  tasks: Record<DateKey, TallyTask[]>
  recurring: TallyRule[]
  settings: TallySettings
  notes?: { items?: { id: string; tag?: string | null; [key: string]: unknown }[]; [key: string]: unknown }
}

export interface TallySettings {
  theme?: string
  minRows?: number
  continuous?: boolean
  buddy?: boolean
  holidayStyle?: 'subtle' | 'festive' | 'off'
  autoTime?: boolean
  autoCap?: boolean
  monthColors?: string[]
  tags?: { id: string; name: string; color: string }[]
  notesAutocorrect?: boolean
  notesAutoCap?: boolean
  notesBullets?: boolean
  notesView?: 'sections' | 'dynamic'
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

const daysBetween = (a: DateKey, b: DateKey) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000)

export function occursOn(rule: TallyRule, date: DateKey): boolean {
  if (date < rule.start || (rule.end && date > rule.end) || rule.skip?.[date]) return false
  switch (rule.freq) {
    case 'daily': return true
    case 'weekly': return (rule.days ?? []).includes(weekday(date))
    case 'interval': return daysBetween(rule.start, date) % Math.max(1, rule.every || 1) === 0
    case 'monthly': return date.slice(8) === rule.start.slice(8)
    default: return false
  }
}

// Time detection: "Dentist 1pm" becomes "Dentist" at 13:00. Copied from Tally, comments and all.
const END = String.raw`(?=$|[\s),.!?;:\-–—])`
const START = String.raw`(^|[\s(,\-–—])(?:(?:at|@)\s*)?`
const MER = String.raw`\s*\.?\s*([ap](?:\s*\.?\s*m)?)\b\.?`
// "2-4pm", "2pm-4pm", "10:30 to 11:30am": the start time counts, the whole range goes.
const TIME_RANGE = new RegExp(`${START}(\\d{1,2})(?:\\s*[:;.]\\s*(\\d{2}))?(?:${MER})?\\s*(?:-|–|—|to)\\s*(\\d{1,2})(?:\\s*[:;.]\\s*\\d{2})?${MER}${END}`, 'gi')
const TIME_MERIDIEM = new RegExp(`${START}(\\d{1,2})(?:\\s*[:;.]\\s*(\\d{2}))?${MER}${END}`, 'gi')
// Not times: "Room 4a", "Question 5a", and "2 a day" or "Read 5 a night".
const LABEL = /\b(?:apt|apartment|room|rm|gate|seat|row|unit|suite|ste|bldg|building|floor|section|sec|question|q|problem|prob|exercise|ex|chapter|ch|page|pg|part|step|form|grade|class|figure|fig|table|appendix|version|platform|zone|lot|no|number)[.:#]?\s*$/i
const RATE = /^\s*(?:day|week|month|year|night|hour|minute|time|piece|person|head|pop|side|dozen|lb|pound)\b/i
// "7:30" or "7:30-9" (a range without am/pm: the start counts, the whole range goes).
const TIME_COLON = new RegExp(`${START}(\\d{1,2})\\s*[:;]\\s*(\\d{2})(?:\\s*(?:-|–|—|to)\\s*\\d{1,2}(?:\\s*[:;]\\s*\\d{2})?)?${END}`)
const TIME_WORD = new RegExp(`${START}(noon|midnight)${END}`, 'i')

/** The first match that reads as a time. Without the m ("10a") it has to look like one. */
function findTime(re: RegExp, text: string) {
  for (const m of text.matchAll(re)) {
    const mer = m.at(-1)!
    const before = text.slice(0, m.index) + m[1]
    const after = text.slice(m.index + m[0].length)
    if (/m$/i.test(mer)) return m
    if (Number(m[2]) < 1 || Number(m[2]) > 12 || LABEL.test(before)) continue
    if (/^p/i.test(mer) ? /^\s*of\b/i.test(after) : RATE.test(after)) continue
    // "10 a" with a space could be the word "a": only at the start or end of the task.
    if (/\d\s+a\.?$/i.test(m[0]) && before.trim() && /^\s*[\p{L}\p{N}]/u.test(after)) continue
    return m
  }
  return null
}

export function parseTime(text: string): { text: string; time: string } | null {
  let m: RegExpExecArray | null
  let h: number
  let min = 0
  if ((m = findTime(TIME_RANGE, text))) {
    h = Number(m[2])
    min = Number(m[3] ?? 0)
    const end = Number(m[5])
    if (h < 1 || h > 12 || end < 1 || end > 12 || min > 59) return null
    // Without its own am/pm the start shares the end's, unless that would put it
    // after the end ("11-1pm" starts at 11am). "10-12pm" runs morning to noon.
    const pm = m[4] ? /^p/i.test(m[4]) : end === 12 ? h === 12 : /^p/i.test(m[6]!) !== (h > end && h !== 12)
    h = (h % 12) + (pm ? 12 : 0)
  } else if ((m = findTime(TIME_MERIDIEM, text))) {
    h = Number(m[2])
    min = Number(m[3] ?? 0)
    if (h < 1 || h > 12 || min > 59) return null
    h = (h % 12) + (/^p/i.test(m[4]!) ? 12 : 0)
  } else if ((m = TIME_COLON.exec(text))) {
    h = Number(m[2])
    min = Number(m[3])
    if (h > 23 || min > 59) return null
    // 24-hour times (14:00, 08:30) are taken as written; 1:00–6:59 means afternoon.
    if (!m[2]!.startsWith('0') && h >= 1 && h <= 6) h += 12
  } else if ((m = TIME_WORD.exec(text))) {
    h = m[2]!.toLowerCase() === 'noon' ? 12 : 0
  } else return null
  const rest = (text.slice(0, m.index) + m[1] + ' ' + text.slice(m.index + m[0].length))
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,\-–—:@]+|[\s,\-–—:@]+$/g, '')
    .replace(/\s+(?:at|@)$/i, '')
  if (!rest) return null // just "1pm" on its own: leave it alone
  return { text: rest, time: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` }
}

/** "call mom" to "Call mom"; leaves "iPhone" alone. */
export const capitalize = (text: string) =>
  text.replace(/^([^\p{L}\p{N}]*)(\p{Ll})(?!\p{Lu})/u, (_, lead: string, c: string) => lead + c.toUpperCase())

/** Tidies typed text the way Tally does, following the user's Tally settings. */
export function tidy(settings: TallyState['settings'], text: string, time: string | null = null) {
  let out = { text, time }
  if (!time && settings.autoTime !== false) out = parseTime(text) ?? out
  return settings.autoCap === false ? out : { ...out, text: capitalize(out.text) }
}

/** Ends a rule the day before `date` and continues it as a new one, so past days keep their wording. */
export function splitRule(rule: TallyRule, date: DateKey, id: string): [TallyRule, TallyRule] {
  const part = (days: Record<DateKey, boolean> | undefined, later: boolean) =>
    Object.fromEntries(Object.entries(days ?? {}).filter(([d]) => d >= date === later))
  return [
    { ...rule, end: addDays(date, -1), done: part(rule.done, false), skip: part(rule.skip, false) },
    { ...rule, id, start: date, done: part(rule.done, true), skip: part(rule.skip, true) },
  ]
}
