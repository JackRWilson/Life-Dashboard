import { Bell } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useApps } from '@/core/apps'
import { addDays, formatDate, formatTime, range, useToday, type DateKey } from '@/core/dates'
import { useStore } from '@/core/store'
import { useTasks } from '@/modules/tally'
import { useWorkouts } from '@/modules/tempo/WorkoutsProvider'
import { markSeen, seenStore } from './seen'

const FEEL = ['Fresh', 'Good', 'OK', 'Tired', 'Drained']
const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

/**
 * Home's bell: what's scheduled in Tally this coming week (tasks with a time, as Tally's own bell lists them),
 * and a reminder for Tempo's weekly "How recovered do you feel?" until it's answered. The count is what's new for
 * today or tomorrow: opening the bell clears it.
 */
export function Notifications() {
  const today = useToday()
  const tasks = useTasks()
  const workouts = useWorkouts()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const now = nowHM()
  const isOn = useApps(), tally = isOn('tally')
  const upcoming = (tally ? range(today, 7) : []).flatMap((date) => tasks.on(date)
    .filter((t) => t.time && !t.done && !(date === today && t.time < now))
    .map((t) => ({ ...t, date })))
  const recovery = (isOn('tempo') && workouts.app?.recovery()) || null
  const due = recovery !== null && recovery.answer === null
  const seen = useStore(seenStore)
  // A meeting moved to another time counts as new.
  const near = upcoming.filter((t) => t.date <= addDays(today, 1)).map((t) => `${t.kind}-${t.id}@${t.date} ${t.time}`)
  if (due) near.push(`recovery@${recovery.week}`)
  const soon = near.filter((k) => !seen.includes(k)).length
  const nearKey = near.join('\n')
  useEffect(() => { if (open && nearKey) markSeen(nearKey.split('\n')) }, [open, nearKey])
  const groups = new Map<DateKey, typeof upcoming>()
  for (const t of upcoming) groups.set(t.date, [...(groups.get(t.date) ?? []), t])
  const dayName = (d: DateKey) => d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d, { weekday: 'long', month: 'short', day: 'numeric' })

  return (
    <div className="notif" ref={box}>
      <button className="btn notif-btn" aria-label={soon ? `Notifications, ${soon} new` : 'Notifications'} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={18} aria-hidden />
        {soon > 0 && <span className="notif-count">{soon}</span>}
      </button>
      {open && (
        <div className="notif-pop" role="dialog" aria-label="Notifications">
          {due && (
            <section className="notif-sec">
              <h2>Tempo</h2>
              <p>How recovered do you feel this week?</p>
              <div className="notif-feel">
                {FEEL.map((f, i) => <button key={f} className="btn" onClick={() => workouts.app?.setRecovery(i + 1)}>{f}</button>)}
              </div>
            </section>
          )}
          {!tally && !due && <p className="muted">Nothing new.</p>}
          {tally && <section className="notif-sec">
            <h2>Scheduled{tasks.sample && <span className="tag">Sample</span>}</h2>
            {!upcoming.length ? <p className="muted">Nothing scheduled this coming week. Give a task a time in Tally and it shows up here.</p> : (
              [...groups].map(([date, list]) => (
                <div key={date} className="notif-day">
                  <h3>{dayName(date)}</h3>
                  <ul>{list.map((t) => <li key={`${t.kind}-${t.id}`}><span className="notif-time">{formatTime(t.time!)}</span><span className="notif-text">{t.title}</span></li>)}</ul>
                </div>
              ))
            )}
            <Link className="notif-more" to="/tally" viewTransition onClick={() => setOpen(false)}>Open Tally</Link>
          </section>}
        </div>
      )}
    </div>
  )
}
