import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Card, Dialog, Segmented } from '@/ui/ui'
import { age, topicStore, TOPICS, useNews, useTopic, type Story } from './news'

const SHOWN = 5

export function NewsWidget() {
  const topic = useTopic()
  const news = useNews(topic)
  const [open, setOpen] = useState<Story | null>(null)
  const [all, setAll] = useState(false)
  return (
    <Card title="News" aside={<Segmented label="Topic" value={topic} onChange={(t) => { topicStore.set(t); setAll(false) }} options={TOPICS} />}>
      {news.status === 'off' && <p className="muted">Sign in to see the latest headlines.</p>}
      {news.status === 'loading' && <p className="muted">Loading headlines…</p>}
      {news.status === 'failed' && <p className="muted">{news.error}</p>}
      {news.status === 'ready' && (
        <>
          <ul className="rows news">
            {(all ? news.stories : news.stories.slice(0, SHOWN)).map((s) => (
              <li key={s.link}>
                <button className="news-item" onClick={() => setOpen(s)}>
                  <span className="grow">{s.title}</span>
                  <span className="muted">{s.source}{s.published && ` · ${age(s.published)}`}</span>
                </button>
              </li>
            ))}
          </ul>
          {news.stories.length === 0 && <p className="muted">No headlines right now.</p>}
          {news.stories.length > SHOWN && <button className="btn quiet" onClick={() => setAll(!all)}>{all ? 'Fewer' : `${news.stories.length - SHOWN} more`}</button>}
          {news.failed.length > 0 && <p className="muted">Not reachable right now: {news.failed.join(', ')}.</p>}
        </>
      )}
      {open && <StoryDialog story={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}

function StoryDialog({ story, onClose }: { story: Story; onClose(): void }) {
  return (
    <Dialog title={story.source} onClose={onClose}>
      <article className="story">
        {story.image && <img src={story.image} alt="" referrerPolicy="no-referrer" loading="lazy" onError={(e) => { e.currentTarget.hidden = true }} />}
        <h3>{story.title}</h3>
        {story.published && <p className="muted">{new Date(story.published).toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>}
        {story.summary ? <p>{story.summary}</p> : <p className="muted">The feed gives no summary for this story.</p>}
        <a className="btn primary" href={story.link} target="_blank" rel="noopener noreferrer">Read the full article <ExternalLink size={15} aria-hidden /></a>
      </article>
    </Dialog>
  )
}
