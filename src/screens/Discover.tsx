import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Label, Meta } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { breweryFit, zeroProofFit } from '../lib/reco'
import { STORY_PROFILE } from '../lib/stories'

const VIBES: [string, string][] = [['tonight', 'On tonight'], ['live-music', 'Live music'], ['sports', 'Sports'], ['large-groups', 'Big groups'], ['rooftop', 'Rooftop'], ['outdoor', 'Outdoor'], ['family', 'Family'], ['chill', 'Chill']]

export default function Discover() {
  const app = useApp()
  const { breweries, menu } = app
  const [params] = useSearchParams()
  // DEV only: ?story shows the page as someone with a taste card (nothing is saved).
  const profile = import.meta.env.DEV && params.has('story') ? STORY_PROFILE : app.profile
  const [area, setArea] = useState<string>('all')
  const [vibes, setVibes] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const zero = !!profile && (profile.no_alcohol || !profile.adult)
  const ranked = !!profile && (zero || profile.taste_set)
  const areas = useMemo(() => ['all', ...new Set(breweries.map((b) => b.area))], [breweries])

  const list = useMemo(() => breweries
    .filter((b) => area === 'all' || b.area === area)
    .filter((b) => vibes.every((v) => (v === 'tonight' ? !!b.tonight : b.vibe.includes(v))))
    .filter((b) => !query || b.name.toLowerCase().includes(query.toLowerCase()))
    .map((b) => ({ b, fit: profile && ranked ? breweryFit(b, menu, [profile]).score : 50, z: profile && zero ? zeroProofFit(b, menu, profile) : null }))
    .sort((x, y) => y.fit - x.fit), [breweries, menu, profile, ranked, zero, area, vibes, query])

  return (
    <Screen>
      <TopBar right={profile ? `Hi, ${profile.name}` : undefined} />
      <div className="stack">
        <h1>Where tonight?</h1>
        <p className="lead">{breweries.length} partner breweries in Bengaluru{ranked ? (zero ? ', ranked by what you can eat and drink without alcohol.' : ', ranked by your taste card.') : '.'}</p>
        {!ranked && <Link to="/join?next=/discover" className="linkbtn small-link">Make your taste card to rank these (optional)</Link>}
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
        {list.map(({ b, fit, z }, i) => (
          <Link key={b.id} to={`/b/${b.id}`} className="card-link">
            <div className="panel card stack" style={{ gap: 12 }}>
              <div className="card-head">
                <Label b={b} size={56} decorative />
                <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                  <h2 className="h-card">{b.name}</h2>
                  <Meta parts={[b.area, '₹'.repeat(b.price_band), b.hours]} />
                </div>
              </div>
              {z ? <div className="fit-row">
                {i === 0 && list.length > 1 && fit > list[1].fit && <span className="tag lime">Most for you</span>}
                <span className={`fit${z.drinks >= 3 ? ' high' : ''}`}>{z.drinks} zero-proof drink{z.drinks === 1 ? '' : 's'} · {z.dishes} dish{z.dishes === 1 ? '' : 'es'} you can eat</span>
              </div>
              : ranked && <div className="fit-row">
                {i === 0 && <span className="tag lime">Best match</span>}
                <span className={`fit${fit >= 85 ? ' high' : ''}`}>{fit >= 85 ? 'Matches your taste' : fit >= 70 ? 'Some beers you’d like' : 'Something different'}</span>
              </div>}
              {b.tonight && <p className="tonight"><span className="dot" aria-hidden="true" />Tonight: {b.tonight}</p>}
            </div>
          </Link>
        ))}
      </div>
    </Screen>
  )
}
