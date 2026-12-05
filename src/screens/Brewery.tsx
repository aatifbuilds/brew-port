import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Label } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { allowed, recommend, rupees } from '../lib/reco'
import type { MenuItem } from '../lib/types'

export function ItemRow({ item, why, onAdd, addLabel, count = 0, onRemove, busy }: { item: MenuItem; why?: string; onAdd?: () => void; addLabel?: string; count?: number; onRemove?: () => void; busy?: boolean }) {
  return (
    <div className="item">
      <span className="nm">{item.name}{item.signature && <span className="tag" style={{ marginLeft: 8 }}>Signature</span>}</span>
      <span className="sub">
        {item.kind === 'beer' ? `${item.style} · ${item.abv}% · ${item.note}` : item.kind === 'food' ? `${item.diet === 'veg' ? 'Veg' : item.diet === 'egg' ? 'Egg' : 'Non-veg'}${item.spice >= 2 ? ' · spicy' : ''} · ${item.note}` : item.note}
      </span>
      {why && <span className="why">{why}</span>}
      <span className="side">
        <span className="price">{rupees(item.price)}</span>
        {onAdd && (count > 0
          ? <span className="stepper" role="group" aria-label={`${item.name}: ${count} added`}>
              <button className="add" onClick={onRemove} disabled={busy || !onRemove} aria-label={`One less ${item.name}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg></button>
              <span className="count" aria-live="polite">{count}</span>
              <button className="add" onClick={onAdd} disabled={busy} aria-label={`One more ${item.name}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
            </span>
          : <button className="add" onClick={onAdd} disabled={busy} aria-label={addLabel ?? `Add ${item.name}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>)}
      </span>
    </div>
  )
}

export default function Brewery() {
  const { id } = useParams()
  const { brewery, menu, profile, events } = useApp()
  const nav = useNavigate()
  const b = brewery(id)
  const [tab, setTab] = useState<'beer' | 'food' | 'soft'>('beer')
  const items = useMemo(() => menu.filter((m) => m.brewery_id === id), [menu, id])
  if (!b) return <Screen><TopBar /><p className="empty">That brewery isn't on Brew Port.</p><Link to="/discover" className="btn btn-ghost">Back to Discover</Link></Screen>

  const beers = profile ? recommend(items, profile, { kind: 'beer' }) : []
  const food = profile ? recommend(items, profile, { kind: 'food', tableBeers: beers.slice(0, 1).map((p) => p.item) }) : []
  const canSeeBeer = !profile || (profile.adult && !profile.no_alcohol)
  const active = !canSeeBeer && tab === 'beer' ? 'food' : tab
  const shown = items.filter((i) => i.kind === active && (!profile || allowed(i, profile) || i.kind !== 'beer'))
  const ev = events.filter((e) => e.brewery_id === b.id)
  const canDrink = !profile || (profile.adult && !profile.no_alcohol)

  return (
    <Screen>
      <TopBar right={<button className="linkbtn" onClick={() => ((window.history.state?.idx ?? 0) > 0 ? nav(-1) : nav('/discover'))}>Back</button>} />
      <header style={{ background: b.brand.bg, color: b.brand.ink, borderRadius: 'var(--radius-l)', padding: 20, display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'end', position: 'relative', overflow: 'hidden' }}>
        <div className="stack" style={{ gap: 8 }}>
          <h1 style={{ fontSize: '1.75rem', lineHeight: 1.05 }}>{b.name}</h1>
          <p style={{ opacity: 0.9 }}>{b.tagline}</p>
          <p style={{ opacity: 0.85, fontSize: '0.92rem', fontWeight: 600 }}>{b.area} · {b.hours} · <span style={{ whiteSpace: 'nowrap' }}>{'₹'.repeat(b.price_band)}</span></p>
          {b.tonight && <p style={{ fontWeight: 700, fontSize: '0.92rem', background: 'rgba(0,0,0,0.25)', borderRadius: 99, padding: '4px 12px', alignSelf: 'flex-start' }}>Tonight: {b.tonight}</p>}
        </div>
        <Label b={b} size={88} />
      </header>
      <div className="stack">
        <Link className="btn btn-primary btn-block" to={`/plan/new?b=${b.id}`}>Plan a night here</Link>
        <Link className="btn btn-ghost btn-block" to={`/plan/new?b=${b.id}&book=1`}>Book a table</Link>
      </div>

      {profile && <section className="paper stack">
        <div className="between"><h2>For you</h2><span className="muted" style={{ fontSize: '0.9rem' }}>From your taste card</span></div>
        {canDrink && beers.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} />)}
        {food.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} />)}
      </section>}

      <section className="stack">
        <h2>Full menu</h2>
        <div className="seg" role="group" aria-label="Menu section">
          {canDrink && <button aria-pressed={tab === 'beer'} onClick={() => setTab('beer')}>On tap</button>}
          <button aria-pressed={active === 'food'} onClick={() => setTab('food')}>Food</button>
          <button aria-pressed={active === 'soft'} onClick={() => setTab('soft')}>Zero-proof</button>
        </div>
        <div>{shown.map((i) => <ItemRow key={i.id} item={i} why={profile && i.kind === 'food' && !allowed(i, profile) ? 'Not for you: diet or allergy' : undefined} />)}</div>
      </section>

      {ev.length > 0 && <section className="stack">
        <h2>On here this week</h2>
        {ev.map((e) => <div key={e.id} className="panel row" style={{ padding: '14px 18px' }}>
          <div className="grow"><strong>{e.title}</strong><p className="muted" style={{ fontSize: '0.9rem' }}>{new Date(e.starts_at).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' })} · {e.price ? rupees(e.price) : 'Free'}</p></div>
        </div>)}
      </section>}
    </Screen>
  )
}
