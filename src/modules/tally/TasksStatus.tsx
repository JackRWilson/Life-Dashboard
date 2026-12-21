import { moduleById } from '@/core/modules'
import { useTasks } from './TasksProvider'

/** Says why tasks are missing, out of date or locked. Shows nothing when all is well. */
export function TasksStatus() {
  const { status, readOnly, error, retry } = useTasks()
  if (status === 'loading') return <p className="muted">Loading tasks…</p>
  if (status === 'failed') {
    return <p className="error-text" role="alert">Your tasks could not be loaded. <button className="text-btn" onClick={retry}>Try again</button></p>
  }
  if (status === 'missing') {
    return (
      <p className="muted">
        This account has no Tally tasks yet. <a href={moduleById('tally').standaloneUrl} target="_blank" rel="noreferrer">Open Tally</a> and
        sign in with the same Google account, then <button className="text-btn" onClick={retry}>check again</button>.
      </p>
    )
  }
  if (error) return <p className="error-text" role="alert">{error}</p>
  if (readOnly) return <p className="muted">Tally’s data format has changed, so tasks can only be edited in Tally until this dashboard is updated.</p>
  return null
}
