import { useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { FitText } from './FitText'
import { ofTheDay } from './daily'
import { FACTS } from './facts'
import { WORDS } from './words'

export function WordWidget() {
  const { word, kind, say, meaning, example } = ofTheDay(WORDS, useToday())
  return (
    <Card title="Word of the day">
      <FitText>
        <p className="daily-word"><b>{word}</b><span className="muted">{say} · {kind}</span></p>
        <p className="daily-text">{meaning}</p>
        <p className="muted"><q>{example}</q></p>
      </FitText>
    </Card>
  )
}

export function FactWidget() {
  const { topic, text } = ofTheDay(FACTS, useToday())
  return (
    <Card title="Fun fact" aside={<span className="muted">{topic}</span>}>
      <FitText><p className="daily-text">{text}</p></FitText>
    </Card>
  )
}
