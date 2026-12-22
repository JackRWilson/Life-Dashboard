import { useEffect, useState } from 'react'
import { searchPlaces, weatherStore, type Place } from './weather'

/** Finds a city and makes it the weather's place. */
export function PlaceSearch({ onDone }: { onDone?(): void }) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<Place[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const name = text.trim()
    if (name.length < 2) return setResults(null)
    const stop = new AbortController()
    const timer = setTimeout(() => {
      searchPlaces(name, stop.signal).then((r) => { setResults(r); setError(null) }, (e: unknown) => { if (!stop.signal.aborted) setError(e instanceof Error ? e.message : 'Search failed') })
    }, 300)
    return () => { clearTimeout(timer); stop.abort() }
  }, [text])
  const choose = (place: Place) => { weatherStore.set((s) => ({ ...s, place })); setText(''); onDone?.() }
  return (
    <div className="place-search">
      <input className="input" type="search" placeholder="Search for a city" aria-label="City" value={text} onChange={(e) => setText(e.target.value)} />
      {error && <p className="muted">{error}</p>}
      {results && (
        <ul className="rows">
          {results.length === 0 && <li className="muted">No places found.</li>}
          {results.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button className="link-button grow" onClick={() => choose(p)}>{p.name}<span className="muted">{p.region && `, ${p.region}`}</span></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
