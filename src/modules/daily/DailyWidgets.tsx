import { Dna, FlaskConical, Hash, Landmark, Languages, Leaf, Lightbulb, MapPin, Music, PawPrint, Rocket, Sparkles, Trophy, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useToday } from '@/core/dates'
import { Card } from '@/ui/ui'
import { ofTheDay, someOfTheDay } from './daily'
import { FACTS, type Fact } from './facts'
import { WORDS } from './words'

export function WordWidget() {
  const { word, kind, say, meaning, example } = ofTheDay(WORDS, useToday())
  return (
    <Card title="Word of the day">
      <div className="daily">
        <p className="daily-word"><b>{word}</b><span className="muted">{say} · {kind}</span></p>
        <p>{meaning}</p>
        <p className="muted"><q>{example}</q></p>
      </div>
    </Card>
  )
}

const TOPICS: Record<string, { icon: LucideIcon; color: string }> = {
  Animals: { icon: PawPrint, color: '#e8883c' },
  Body: { icon: Dna, color: '#e0567a' },
  Food: { icon: UtensilsCrossed, color: '#d9a520' },
  History: { icon: Landmark, color: '#b08558' },
  Inventions: { icon: Lightbulb, color: '#e3b341' },
  Language: { icon: Languages, color: '#5a8fe0' },
  Music: { icon: Music, color: '#c065d6' },
  Nature: { icon: Leaf, color: '#4caf6a' },
  Numbers: { icon: Hash, color: '#7a86d8' },
  Places: { icon: MapPin, color: '#e06055' },
  Science: { icon: FlaskConical, color: '#2fb3a4' },
  Space: { icon: Rocket, color: '#8b6cf0' },
  Sports: { icon: Trophy, color: '#d99a2b' },
}
const OTHER = { icon: Sparkles, color: 'var(--accent)' }

function FactList({ facts, ...rest }: { facts: Fact[]; className: string; ref?: React.Ref<HTMLUListElement>; 'aria-hidden'?: boolean }) {
  return (
    <ul {...rest}>
      {facts.map(({ topic, text }) => {
        const { icon: Icon, color } = TOPICS[topic] ?? OTHER
        return (
          <li key={text} style={{ '--accent': color } as React.CSSProperties}>
            <span className="fact-icon"><Icon size={18} aria-hidden /></span>
            <div className="grow"><b>{topic}</b><p>{text}</p></div>
          </li>
        )
      })}
    </ul>
  )
}

/** Two facts, and a third where the card has room for it. An unseen copy of the two holds the height, so the third never makes the card taller. */
export function FactWidget() {
  const today = useToday()
  const facts = someOfTheDay(FACTS, today, 3)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const outer = box.current, last = list.current?.lastElementChild as HTMLElement | null | undefined
    if (!outer || !last) return
    const fit = () => {
      last.hidden = false
      last.hidden = list.current!.offsetHeight > outer.clientHeight
    }
    const watch = new ResizeObserver(fit)
    watch.observe(outer)
    fit()
    return () => watch.disconnect()
  }, [today])
  return (
    <Card title="Fun facts">
      <div className="fun-facts" ref={box}>
        <FactList className="rows" facts={facts.slice(0, 2)} aria-hidden />
        <div className="fun-facts-shown"><FactList key={today} className="rows" facts={facts} ref={list} /></div>
      </div>
    </Card>
  )
}
