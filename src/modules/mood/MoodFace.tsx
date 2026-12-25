import { moodOf, SCALE } from './model'

/** A round face in the mood's color, smiling or frowning as much as the score. null is a blank, grey face. */
export function MoodFace({ score, size = 40 }: { score: number | null; size?: number }) {
  const color = score === null ? 'var(--hover)' : moodOf(score).color
  const bend = score === null ? 0 : Math.max(-3, Math.min(3, score)) * 2.2
  return (
    <svg className="mood-face" width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="19" fill={color} />
      <circle cx="20" cy="20" r="19" fill="url(#mood-face-shine)" />
      <defs>
        <radialGradient id="mood-face-shine" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {score !== null && <>
        <circle cx="14" cy="16" r="2.1" fill="#1d1a26" />
        <circle cx="26" cy="16" r="2.1" fill="#1d1a26" />
        <path d={`M12.5 ${25 - bend / 2}Q20 ${25 + bend * 1.5} 27.5 ${25 - bend / 2}`} fill="none" stroke="#1d1a26" strokeWidth="2.2" strokeLinecap="round" />
      </>}
    </svg>
  )
}

/** One tap logs how you feel right now: the seven steps as faces, worst to best. */
export function QuickFaces({ onPick, saved }: { onPick(score: number): void; saved: number | null }) {
  return (
    <div className="quick-faces" role="group" aria-label="Log how you feel now">
      {SCALE.toReversed().map((s) => (
        <button key={s.score} type="button" title={s.label} aria-label={`Log ${s.label.toLowerCase()} now`} data-saved={saved === s.score || undefined} onClick={() => onPick(s.score)}>
          <MoodFace score={s.score} size={34} />
        </button>
      ))}
    </div>
  )
}

/** Words in a note that start with #: "#gym #tired". */
export const tagsOf = (note: string) => [...new Set((note.match(/#[\p{L}\p{N}_-]+/gu) ?? []).map((t) => t.slice(1).toLowerCase()))]
/** Tags offered when logging, besides any you've used. */
export const SUGGESTED_TAGS = ['work', 'gym', 'outside', 'social', 'family', 'tired', 'rested', 'stressed', 'sick']
