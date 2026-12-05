import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Label } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { breweryFit } from '../lib/reco'

const VIBES: [string, string][] = [['tonight', 'On tonight'], ['live-music', 'Live music'], ['sports', 'Sports'], ['large-groups', 'Big groups'], ['rooftop', 'Rooftop'], ['outdoor', 'Outdoor'], ['family', 'Family'], ['chill', 'Chill']]

export default function Discover() {
  const { breweries, menu, profile } = useApp()
  const [area, setArea] = useState<string>('all')
  const [vibes, setVibes] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const areas = useMemo(() => ['all', ...new Set(breweries.map((b) => b.area))], [breweries])

  const list = useMemo(() => breweries
    .filter((b) => area === 'all' || b.area === area)
    .filter((b) => vibes.every((v) => (v === 'tonight' ? !!b.tonight : b.vibe.includes(v))))
    .filter((b) => !query || b.name.toLowerCase().includes(query.toLowerCase()))
    .map((b) => ({ b, fit: profile ? breweryFit(b, menu, [profile]).score : 50 }))
    .sort((x, y) => y.fit - x.fit), [breweries, menu, profile, area, vibes, query])

  return (
    <Screen>
      <TopBar right={profile ? `Hi, ${profile.name}` : undefined} />
      <div className="stack">
        <h1>Where tonight?</h1>
        <p className="lead">{breweries.length} partner breweries in Bengaluru, ranked by your taste card.</p>
      </div>
      <div className="field">
        <label htmlFor="q" className="sr-only">Search breweries</label>
        <input id="q" className="input" placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="stack" style={{ gap: 8 }}>
        <div className="chiprow" role="group" aria-label="Area">
          {areas.map((a) => <button key={a} className="chip" aria-pressed={area === a} onClick={() => setArea(a)}>{a === 'all' ? 'All areas' : a}</button>)}
        </div>
        <div className="chiprow" role="group" aria-label="Vibe">
          {VIBES.map(([v, l]) => <button key={v} className="chip" aria-pressed={vibes.includes(v)} onClick={() => setVibes(vibes.includes(v) ? vibes.filter((x) => x !== v) : [...vibes, v])}>{l}</button>)}
        </div>
      </div>
      <div className="stack">
        {list.length === 0 && <p className="empty">No brewery fits all of those. Try fewer filters.</p>}
        {list.map(({ b, fit }, i) => (
          <Link key={b.id} to={`/b/${b.id}`} className="card-link" aria-label={`${b.name}, ${b.area}${b.tonight ? `, tonight: ${b.tonight}` : ''}`}>
            <article className="panel bcard">
              <Label b={b} />
              <div className="stack" style={{ gap: 5 }}>
                <div className="between"><h2 className="h-card">{b.name}</h2>{i === 0 && profile && <span className="tag amber">Best match</span>}</div>
                <p className="muted" style={{ fontSize: '0.92rem' }}>{b.area} · <span style={{ whiteSpace: 'nowrap' }}>{'₹'.repeat(b.price_band)}</span></p>
                <p className="muted" style={{ fontSize: '0.88rem' }}>{b.hours}</p>
                {profile && <p style={{ fontSize: '0.92rem', fontWeight: 600, color: fit >= 85 ? 'var(--amber-hi)' : 'var(--text)' }}>{fit >= 85 ? 'Matches your taste' : fit >= 70 ? 'Some beers you’d like' : 'Something different'}</p>}
                {b.tonight && <p style={{ fontSize: '0.9rem' }} className="muted">Tonight: {b.tonight}</p>}
              </div>
            </article>
          </Link>
        ))}
      </div>
    </Screen>
  )
}
