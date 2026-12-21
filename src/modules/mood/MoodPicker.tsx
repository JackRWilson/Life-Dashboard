import { SCALE } from './model'

/** The seven steps, worst to best, as one row of buttons. */
export function MoodPicker({ value, onPick }: { value?: number; onPick(score: number): void }) {
  return (
    <div className="mood-picker" role="group" aria-label="How do you feel?">
      {SCALE.toReversed().map((s) => (
        <button key={s.score} type="button" aria-pressed={value === undefined ? undefined : value === s.score} style={{ '--c': s.color } as React.CSSProperties} onClick={() => onPick(s.score)}>
          <i aria-hidden />{s.label}
        </button>
      ))}
    </div>
  )
}

export const MoodDot = ({ color }: { color: string }) => <i className="mood-dot" style={{ background: color }} aria-hidden />
