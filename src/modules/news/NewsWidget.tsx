import { useState } from 'react'
import { Card, Segmented } from '@/ui/ui'

/** Placeholder headlines, written to look like placeholders. RSS feeds arrive through an Edge Function later. */
type Topic = 'technology' | 'space' | 'sports'
const NEWS: Record<Topic, { title: string; age: string }[]> = {
  technology: [
    { title: 'Placeholder: a browser release adds new layout features', age: '2 h ago' },
    { title: 'Placeholder: an open-source database reaches a major version', age: '4 h ago' },
    { title: 'Placeholder: a chip maker describes its next process', age: '7 h ago' },
    { title: 'Placeholder: a popular framework publishes its yearly survey', age: '9 h ago' },
  ],
  space: [
    { title: 'Placeholder: a launch window opens for a lunar cargo flight', age: '1 h ago' },
    { title: 'Placeholder: a telescope team shares a new deep-field image', age: '5 h ago' },
    { title: 'Placeholder: a crew returns after six months in orbit', age: '8 h ago' },
    { title: 'Placeholder: what to look for in this week’s night sky', age: '11 h ago' },
  ],
  sports: [
    { title: 'Placeholder: last night’s scores and standings', age: '3 h ago' },
    { title: 'Placeholder: a marathon field is announced', age: '6 h ago' },
    { title: 'Placeholder: a racing team confirms its driver line-up', age: '10 h ago' },
    { title: 'Placeholder: five matches to watch this weekend', age: '12 h ago' },
  ],
}

export function NewsWidget() {
  const [topic, setTopic] = useState<Topic>('technology')
  return (
    <Card title="News" sample aside={
      <Segmented label="Topic" value={topic} onChange={setTopic} options={[
        { value: 'technology', label: 'Technology' }, { value: 'space', label: 'Space' }, { value: 'sports', label: 'Sports' },
      ]} />
    }>
      <ul className="rows news">
        {NEWS[topic].map((n) => <li key={n.title}><span className="grow">{n.title}</span><span className="muted">{n.age}</span></li>)}
      </ul>
    </Card>
  )
}
