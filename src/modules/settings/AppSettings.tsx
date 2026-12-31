import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { MONTH_COLORS } from '@/core/season'
import { newId, type TallySettings } from '@/modules/tally/core'
import { changeSettings, removeTag, saveTag } from '@/modules/tally/ops'
import { exportTallyNotes, wantTallyTools } from '@/modules/tally/TallyPage'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo'
import type { PlatefulApi } from '@/modules/plateful/app'
import type { TempoSettings } from '@/modules/tempo/app'
import { Card, Check, Segmented } from '@/ui/ui'
import { Row } from './Row'

/** Saves a moment after the last change, so dragging through colors is one save. */
function ColorInput({ label, value, onSave }: { label: string; value: string; onSave(color: string): void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const latest = useRef(onSave)
  latest.current = onSave
  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => { latest.current(draft); setDraft(null) }, 400)
    return () => clearTimeout(timer)
  }, [draft])
  return <input type="color" className="color-input" aria-label={label} value={draft ?? value} onChange={(e) => setDraft(e.target.value)} />
}

/** Saves on Enter or when leaving the field. An empty or invalid value goes back to the old one. */
function Field({ label, value, type = 'text', onSave, ...rest }: { label: string; value: string; type?: string; min?: number; max?: number; placeholder?: string; optional?: boolean; onSave(v: string): void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const { optional, ...input } = rest
  const save = (el: HTMLInputElement) => {
    if (draft !== null && draft !== value && el.checkValidity() && (draft.trim() || optional)) onSave(draft.trim())
    setDraft(null)
  }
  return (
    <input {...input} className="setting-field" type={type} aria-label={label} value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)} onBlur={(e) => save(e.target)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
  )
}

function useTallySettings() {
  const { settings, change, status, readOnly, sample, error } = useTasks()
  const why = sample ? 'Sign in under Account to change Tally’s settings here.'
    : status === 'missing' ? 'This account has no Tally data yet. Open Tally once to start.'
    : status === 'failed' ? 'Tally could not be reached.'
    : readOnly ? 'Tally was updated to a newer format. Change its settings in Tally itself for now.'
    : !settings ? 'Loading…' : null
  const set = (patch: Partial<TallySettings>) => change(changeSettings(patch))
  return { settings: settings ?? {}, why, set, change, error }
}

const Toggle = ({ name, detail, on, set }: { name: string; detail?: string; on: boolean; set(on: boolean): void }) => (
  <Row title={name} detail={detail}><Check checked={on} label={name} onChange={() => set(!on)} /></Row>
)

export function TallySection() {
  const { settings: s, why, set, change, error } = useTallySettings()
  if (why) return <Card title="Tally"><p className="muted">{why}</p></Card>
  const colors = s.monthColors?.length === 12 ? s.monthColors : MONTH_COLORS
  return (
    <>
      {error && <p className="error-text" role="alert">{error}</p>}
      <Card title="Calendar">
        <ul className="rows settings-rows">
          <Row title="Rows per day" detail="Empty rows each day always shows. Busy days grow to fit.">
            <Field label="Rows per day" type="number" min={1} max={20} value={String(s.minRows ?? 8)} onSave={(v) => set({ minRows: Number(v) })} />
          </Row>
          <Toggle name="Continuous scroll" detail="Months stack into one long list, in the month view." on={Boolean(s.continuous)} set={(continuous) => set({ continuous })} />
          <Toggle name="Little buddy" detail="A character for each month on the bottom bar. Click, drag, spin or throw it." on={s.buddy !== false} set={(buddy) => set({ buddy })} />
          <Row title="Holidays" detail="Subtle is a thin colored outline, festive a themed border.">
            <Segmented label="Holidays" value={s.holidayStyle ?? 'subtle'} onChange={(holidayStyle) => set({ holidayStyle })}
              options={[{ value: 'subtle', label: 'Subtle' }, { value: 'festive', label: 'Festive' }, { value: 'off', label: 'Off' }]} />
          </Row>
        </ul>
      </Card>
      <Card title="Typing tasks">
        <ul className="rows settings-rows">
          <Toggle name="Find times" detail="“Dentist 1pm” becomes “Dentist” at 1:00 pm." on={s.autoTime !== false} set={(autoTime) => set({ autoTime })} />
          <Toggle name="Capitalize" detail="“call mom” becomes “Call mom”." on={s.autoCap !== false} set={(autoCap) => set({ autoCap })} />
        </ul>
      </Card>
      <Card title="Month colors" aside={<button className="btn quiet" onClick={() => set({ monthColors: [...MONTH_COLORS] })}>Reset</button>}>
        <p className="muted">The accent color of the whole dashboard follows the month.</p>
        <div className="month-colors">
          {colors.map((c, i) => {
            const name = new Date(2026, i, 1).toLocaleDateString(undefined, { month: 'long' })
            return <label key={i}><ColorInput label={name} value={c} onSave={(color) => set({ monthColors: colors.map((x, j) => (j === i ? color : x)) })} />{name.slice(0, 3)}</label>
          })}
        </div>
      </Card>
      <Card title="Tags" aside={<button className="btn quiet" onClick={() => change(saveTag({ id: newId(), name: 'New tag', color: '#8e63ce' }))}>Add tag</button>}>
        <ul className="rows">
          {(s.tags ?? []).map((t) => (
            <li key={t.id}>
              <ColorInput label={`${t.name} color`} value={t.color} onSave={(color) => change(saveTag({ ...t, color }))} />
              <span className="grow"><Field label="Tag name" value={t.name} onSave={(name) => change(saveTag({ ...t, name }))} /></span>
              <button className="icon-btn" aria-label={`Remove ${t.name}`} title="Tasks with this tag become Normal" onClick={() => change(removeTag(t.id))}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="More">
        <ul className="rows settings-rows">
          <Row title="Tally’s tools" detail="The tour, keyboard shortcuts, finding times in old tasks and the spreadsheet import."><Link className="btn" to="/tally" onClick={wantTallyTools}>Open in Tally</Link></Row>
        </ul>
      </Card>
    </>
  )
}

export function NotesSection() {
  const { settings: s, why, set } = useTallySettings()
  if (why) return <Card title="Notes"><p className="muted">{why}</p></Card>
  return (
    <Card title="Notes">
      <ul className="rows settings-rows">
        <Toggle name="Autocorrect" detail="“teh” becomes “the”. Ctrl+Z right after undoes it." on={s.notesAutocorrect !== false} set={(notesAutocorrect) => set({ notesAutocorrect })} />
        <Toggle name="Capitalize" detail="At the start of lines and sentences." on={s.notesAutoCap !== false} set={(notesAutoCap) => set({ notesAutoCap })} />
        <Toggle name="Automatic lists" detail="“- ” starts a bullet and “[] ” a checkbox." on={s.notesBullets !== false} set={(notesBullets) => set({ notesBullets })} />
        <Row title="Show notes as" detail="Sections puts full notes first, then stickies. Dynamic mixes them.">
          <Segmented label="Show notes as" value={s.notesView ?? 'sections'} onChange={(notesView) => set({ notesView })}
            options={[{ value: 'sections', label: 'Sections' }, { value: 'dynamic', label: 'Dynamic' }]} />
        </Row>
        <Row title="Export" detail="One Markdown file with a heading per folder."><button className="btn" onClick={() => void exportTallyNotes()}>Download</button></Row>
      </ul>
    </Card>
  )
}

export function TempoSection() {
  const { app, sample, status, error } = useWorkouts()
  if (!app) {
    return (
      <Card title="Tempo">
        <p className="muted">{sample ? 'Sign in under Account, or set up a plan in Tempo, to change its settings here.'
          : status === 'setup' ? <>There is no plan yet. <Link to="/tempo" viewTransition>Set one up in Tempo</Link></>
          : status === 'failed' ? `Tempo could not be loaded. ${error ?? ''}` : 'Loading…'}</p>
      </Card>
    )
  }
  const s = app.settings(), plan = app.plan()
  const set = (name: keyof TempoSettings) => (value: string) => app.setSetting(name, value)
  return (
    <>
      <Card title="Units and heart rate">
        <ul className="rows settings-rows">
          <Row title="Weights"><Segmented label="Weights" value={s.wunit} onChange={set('wunit')} options={[{ value: 'lb', label: 'Pounds' }, { value: 'kg', label: 'Kilograms' }]} /></Row>
          <Row title="Pool"><Segmented label="Pool" value={s.punit} onChange={set('punit')} options={[{ value: 'm', label: 'Meters' }, { value: 'yd', label: 'Yards' }]} /></Row>
          <Row title="Max heart rate" detail="For beats-per-minute targets. Without it, targets show effort."><Field label="Max heart rate" type="number" min={100} max={230} optional value={s.maxHR} placeholder="188" onSave={set('maxHR')} /></Row>
          <Row title="Resting heart rate" detail="Optional."><Field label="Resting heart rate" type="number" min={25} max={110} optional value={s.restHR} placeholder="52" onSave={set('restHR')} /></Row>
        </ul>
      </Card>
      <Card title="Plan">
        <p className="muted">Changes rebuild planned sessions from this week on. Completed sessions never change.</p>
        <ul className="rows settings-rows">
          <Row title="Training for" detail="Pick a ready-made plan or build your own week. A new plan starts today.">
            <div className="actions">
              <select aria-label="Training for" className="select" value={plan} onChange={(e) => set('plan')(e.target.value)}>
                {app.plans().map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Link className="btn" to={plan === 'own' ? '/tempo#build' : '/tempo#training'} viewTransition>{plan === 'own' ? 'Edit' : 'See plans'}</Link>
            </div>
          </Row>
          <Row title="Start day" detail="The plan starts on this day; nothing is planned before it."><Field label="Start day" type="date" value={s.start} onSave={set('start')} /></Row>
          <Row title="Week starts on" detail="Follows the choice under General."><Link className="btn" to="/settings#general">General</Link></Row>
          <Row title="Easier week every"><Segmented label="Easier week every" value={String(s.deloadEvery) as '3' | '4' | '5'} onChange={set('deloadEvery')} options={[{ value: '3', label: '3 weeks' }, { value: '4', label: '4 weeks' }, { value: '5', label: '5 weeks' }]} /></Row>
          {plan === 'tri' && <Row title="Runs per week"><Segmented label="Runs per week" value={String(s.runsPerWeek) as '2' | '3'} onChange={set('runsPerWeek')} options={[{ value: '2', label: '2' }, { value: '3', label: '3' }]} /></Row>}
          <Row title="Backup and reset" detail="Copy or restore a backup, or start over."><Link className="btn" to="/tempo#prefs" viewTransition>Open in Tempo</Link></Row>
        </ul>
      </Card>
    </>
  )
}

/** Plateful's own settings, from the app itself. Undefined until it has loaded. */
function useMealSlots() {
  const [api, setApi] = useState<PlatefulApi>()
  const [on, setOn] = useState<boolean>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let left = false
    import('@/modules/plateful/app').then(({ startPlateful }) => startPlateful()).then(({ api }) => {
      if (left) return
      const read = () => { if (!left) setOn(api.mealSlots()) }
      setApi(api)
      read()
      api.onChange(read)
    }).catch(() => { if (!left) setFailed(true) })
    return () => { left = true }
  }, [])
  return { on, set: (next: boolean) => api?.setMealSlots(next), failed }
}

export function PlatefulSection() {
  const slots = useMealSlots()
  return (
    <Card title="Plateful">
      <ul className="rows settings-rows">
        <Row title="Week starts on" detail="Follows the choice under General."><Link className="btn" to="/settings#general">General</Link></Row>
        {slots.on === undefined
          ? <Row title="Breakfast, lunch, dinner and snack" detail={<>{slots.failed ? 'Plateful could not be loaded. Reload to try again.' : 'Loading…'}</>} />
          : <Toggle name="Breakfast, lunch, dinner and snack" detail="Splits each day of the plan, on all your devices. Turned off, meals go back to one list, and their places are remembered." on={slots.on} set={slots.set} />}
        <Row title="Backup and restore" detail="Automatic backup folder, backup files and earlier versions."><Link className="btn" to="/plateful#/settings" viewTransition>Open in Plateful</Link></Row>
      </ul>
    </Card>
  )
}
