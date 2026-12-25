import { useEffect, useState } from 'react'
import { extrasStore, isSeasonal, themeStore } from '@/core/theme'
import { useStore } from '@/core/store'

/** As in Tally: a few small, slow, faint particles for the season, with the seasonal themes. */
const SEASON_OF = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0]
const NAMES = ['winter', 'spring', 'summer', 'autumn']
const PARTICLES = [['❄', '❅', '❆'], ['🌸', '✿'], ['✦', '✧'], ['🍂', '🍁']]

const flakes = (season: number) => Array.from({ length: 7 }, (_, i) => ({
  char: PARTICLES[season]![i % PARTICLES[season]!.length]!,
  style: {
    left: `${(i * 11 + Math.random() * 8) % 100}%`,
    fontSize: `${7 + Math.random() * 4}px`,
    animationDuration: `${26 + Math.random() * 16}s`,
    animationDelay: `${-Math.random() * 34}s`,
    '--sway': `${(Math.random() * 60 - 30).toFixed(0)}px`,
  } as React.CSSProperties,
}))

export function SeasonFx() {
  // With the live weather on, the sky is the weather's: no seasonal flakes in the sunshine.
  const theme = useStore(themeStore)
  const extras = useStore(extrasStore)
  const seasonal = isSeasonal(theme) && !extras.weather
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setStill(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  const season = SEASON_OF[new Date().getMonth()]!
  const [list] = useState(() => flakes(season))
  if (!seasonal || still) return null
  return (
    <div className="season-fx" data-season={NAMES[season]} aria-hidden>
      {list.map((f, i) => <span key={i} className="flake" style={f.style}>{f.char}</span>)}
    </div>
  )
}
