import { useState, type FormEvent } from 'react'
import { toKey } from '@/core/dates'
import { Dialog, Segmented } from '@/ui/ui'
import { EVERY_DAY, type Habit } from './model'

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]

const blank = (): Habit => ({
  id: crypto.randomUUID(), name: '', kind: 'build', days: EVERY_DAY, target: 1, unit: '', startedOn: toKey(new Date()),
})

export function HabitForm({ habit, onSave, onDelete, onClose }: {
  habit: Habit | null
  onSave(habit: Habit): void
  onDelete(id: string): void
  onClose(): void
}) {
  const [draft, setDraft] = useState(() => habit ?? blank())
  const [target, setTarget] = useState(String(draft.target))
  const [confirming, setConfirming] = useState(false)
  const set = (patch: Partial<Habit>) => setDraft((d) => ({ ...d, ...patch }))
  const isBreak = draft.kind === 'break'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = draft.name.trim()
    if (!name || !draft.days.length) return
    onSave({
      ...draft,
      name,
      unit: draft.unit.trim(),
      days: isBreak ? EVERY_DAY : [...draft.days].sort(),
      target: Number(target),
    })
    onClose()
  }

  return (
    <Dialog title={habit ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Segmented
          label="Kind of habit"
          value={draft.kind}
          options={[{ value: 'build', label: 'Build a good habit' }, { value: 'break', label: 'Break a bad habit' }]}
          onChange={(kind) => {
            if (kind === draft.kind) return
            set({ kind })
            setTarget(kind === 'break' ? '0' : '1')
          }}
        />
        <label>
          Name
          <input value={draft.name} onChange={(e) => set({ name: e.target.value })} required maxLength={80} autoFocus
            placeholder={isBreak ? 'Late-night snacks' : 'Read 20 minutes'} />
        </label>
        <div className="form-row">
          <label>
            {isBreak ? 'Slips allowed per day' : 'Times per day'}
            <input type="number" inputMode="numeric" min={isBreak ? 0 : 1} max={99} step={1} required
              value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <label>
            Unit (optional)
            <input value={draft.unit} maxLength={20} placeholder="glasses" onChange={(e) => set({ unit: e.target.value })} />
          </label>
        </div>
        {!isBreak && (
          <fieldset>
            <legend>Days</legend>
            <div className="day-picker">
              {MONDAY_FIRST.map((d) => (
                <button key={d} type="button" aria-label={DAY_NAMES[d]} aria-pressed={draft.days.includes(d)}
                  onClick={() => set({ days: draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d] })}>
                  {DAY_NAMES[d]!.slice(0, 2)}
                </button>
              ))}
            </div>
            {!draft.days.length && <p className="error-text">Pick at least one day.</p>}
          </fieldset>
        )}
        <label>
          Track from
          <input type="date" required max={toKey(new Date())} value={draft.startedOn}
            onChange={(e) => set({ startedOn: e.target.value })} />
        </label>
        {confirming ? (
          <div className="confirm">
            <p>Delete “{habit?.name}” and its whole history? This can’t be undone.</p>
            <div className="actions">
              <button type="button" className="btn" onClick={() => setConfirming(false)}>Keep it</button>
              <button type="button" className="btn danger" onClick={() => { onDelete(draft.id); onClose() }}>Delete habit</button>
            </div>
          </div>
        ) : (
          <div className="actions spread">
            {habit && <button type="button" className="btn quiet danger-text" onClick={() => setConfirming(true)}>Delete</button>}
            <button className="btn primary">{habit ? 'Save changes' : 'Add habit'}</button>
          </div>
        )}
      </form>
    </Dialog>
  )
}
