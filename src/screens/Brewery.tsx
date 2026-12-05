import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Label, Meta } from '../components/craft'
import { FlavourWheel } from '../components/FlavourWheel'
import { FLAVOURS, rankByFlavours } from '../lib/flavours'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { allowed, recommend, rupees } from '../lib/reco'
import { STORY_PROFILE } from '../lib/stories'
import type { MenuItem } from '../lib/types'

export function ItemRow({ item, why, onAdd, addLabel, count = 0, onRemove, busy }: { item: MenuItem; why?: string; onAdd?: () => void; addLabel?: string; count?: number; onRemove?: () => void; busy?: boolean }) {
  const plus = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
  return (
    <div className={`item${count > 0 ? ' has-count' : ''}`}>
      <span className="nm">{item.name}{item.signature && <span className="tag sig">Signature</span>}</span>
      <span className="sub">
        {item.kind === 'beer' ? `${item.style} · ${item.abv}% · ${item.note}` : item.kind === 'food' ? `${item.diet === 'veg' ? 'Veg' : item.diet === 'egg' ? 'Egg' : 'Non-veg'}${item.spice >= 2 ? ' · spicy' : ''} · ${item.note}` : item.note}
      </span>
      {why && <span className="why">{why}</span>}
      <span className="side">
        <span className="price">{rupees(item.price)}</span>
        {onAdd && count === 0 && <button className="add" onClick={onAdd} disabled={busy} aria-label={addLabel ?? `Add ${item.name}`}>{plus}</button>}
      </span>
      {onAdd && count > 0 && <span className="stepper" role="group" aria-label={`${item.name}: ${count} added`}>
        <button className="add" onClick={onRemove} disabled={busy || !onRemove} aria-label={`One less ${item.name}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg></button>
        <span className="count" aria-live="polite">{count}</span>
        <button className="add" onClick={onAdd} disabled={busy} aria-label={`One more ${item.name}`}>{plus}</button>
      </span>}
    </div>
  )
}

export default function Brewery() {
  const { id } = useParams()
  const app = useApp()
  const { brewery, menu, events } = app
  const [params] = useSearchParams()
  // DEV only: ?story shows the page as someone with a taste card (nothing is saved).
  const profile = import.meta.env.DEV && params.has('story') ? STORY_PROFILE : app.profile
  const nav = useNavigate()
  const b = brewery(id)
  const [tab, setTab] = useState<'beer' | 'food' | 'soft'>('beer')
  const [picked, setPicked] = useState<string[]>([])
  const items = useMemo(() => menu.filter((m) => m.brewery_id === id), [menu, id])
  if (!b) return <Screen><TopBar /><p className="empty">That brewery isn't on PourPort.</p><Link to="/discover" className="btn btn-ghost">Back to Discover</Link></Screen>

  const beers = profile ? recommend(items, profile, { kind: 'beer' }) : []
  const food = profile ? recommend(items, profile, { kind: 'food', tableBeers: beers.slice(0, 1).map((p) => p.item) }) : []
  const canSeeBeer = !profile || (profile.adult && !profile.no_alcohol)
  const active = !canSeeBeer && tab === 'beer' ? 'food' : tab
  const shown = items.filter((i) => i.kind === active && (!profile || allowed(i, profile) || i.kind !== 'beer'))
  const ev = events.filter((e) => e.brewery_id === b.id)
  const canDrink = !profile || (profile.adult && !profile.no_alcohol)
  const ranked = rankByFlavours(items, picked).slice(0, 3)

  return (
    <Screen>
      <TopBar right={<button className="linkbtn" onClick={() => ((window.history.state?.idx ?? 0) > 0 ? nav(-1) : nav('/discover'))}>Back</button>} />
      <header className="b-hero" style={{ background: b.brand.bg, color: b.brand.ink }}>
        <Label b={b} size={56} />
        <h1>{b.name}</h1>
        <p>{b.tagline}</p>
        <Meta parts={[b.area, b.hours, '₹'.repeat(b.price_band)]} className="b-meta" />
        {b.tonight && <p className="b-tonight">Tonight: {b.tonight}</p>}
      </header>
      <div className="stack">
        <Link className="btn btn-primary btn-block" to={`/plan/new?b=${b.id}`}>Plan a night here</Link>
        <Link className="btn btn-ghost btn-block" to={`/plan/new?b=${b.id}&book=1`}>Book a table</Link>
      </div>

      {!canDrink && <section className="panel stack zp-bar" aria-labelledby="zp-h" style={{ gap: 0 }}>
        <div className="stack" style={{ gap: 4, paddingBottom: 6 }}>
          <span className="tag zp-tag">Zero-proof</span>
          <h2 id="zp-h">The zero-proof bar</h2>
          <p className="muted small">Made here, no alcohol. Same table, same round, same stamp.</p>
        </div>
        {items.filter((i) => i.kind === 'soft').map((i) => <ItemRow key={i.id} item={i} />)}
      </section>}
      {profile && profile.taste_set && <section className="panel stack" style={{ gap: 0 }}>
        <div className="between" style={{ paddingBottom: 4 }}><h2 className="h-sec">For you</h2><span className="muted small">From your taste card</span></div>
        {canDrink && beers.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} />)}
        {food.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} />)}
      </section>}
      {profile && !profile.taste_set && <Link to={`/join?next=/b/${b.id}`} className="linkbtn small-link">Make your taste card to see picks for you (optional)</Link>}


      {canDrink && <section className="stack fw-wrap" aria-labelledby="fw-h">
        <div>
          <h2 id="fw-h">Find your pour</h2>
          <p className="muted small" style={{ marginTop: 6 }}>Tap a flavour, or a whole group in the middle ring. The taps below re-rank as you pick.</p>
        </div>
        <FlavourWheel picked={picked} onChange={setPicked} />
        {picked.length > 0 && <div className="stack" style={{ gap: 8 }}>
          <div className="between"><h3 className="h-sec">You picked</h3><button className="linkbtn" onClick={() => setPicked([])}>Clear</button></div>
          <div className="fw-chips">
            {FLAVOURS.filter((f) => picked.includes(f.id)).map((f) => (
              <button key={f.id} className="fw-chip" onClick={() => setPicked(picked.filter((p) => p !== f.id))} aria-label={`Remove ${f.label}`}>
                {f.label}<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            ))}
          </div>
        </div>}
        {picked.length > 0 && <div className="panel stack" style={{ gap: 0, paddingTop: 8, paddingBottom: 8 }}>
          <div className="between" style={{ paddingBottom: 4 }}><h3 className="h-sec">Best on tap for that</h3><span className="muted small">{b.name.replace(' Brewing', '').replace(' Brewery', '')}</span></div>
          {ranked.length ? ranked.map((r) => <ItemRow key={r.item.id} item={r.item} why={r.reason} />)
            : <p className="muted" style={{ padding: '12px 0' }}>Nothing on tap here has those flavours. Try another group.</p>}
        </div>}
      </section>}

      <section className="stack">
        <h2>Full menu</h2>
        <div className="seg" role="group" aria-label="Menu section">
          {canDrink && <button aria-pressed={tab === 'beer'} onClick={() => setTab('beer')}>On tap</button>}
          <button aria-pressed={active === 'food'} onClick={() => setTab('food')}>Food</button>
          <button aria-pressed={active === 'soft'} onClick={() => setTab('soft')}>Zero-proof</button>
        </div>
        <div className="panel" style={{ paddingTop: 4, paddingBottom: 4 }}>{shown.map((i) => <ItemRow key={i.id} item={i} why={profile && i.kind === 'food' && !allowed(i, profile) ? 'Not for you: diet or allergy' : undefined} />)}</div>
      </section>

      {ev.length > 0 && <section className="stack">
        <h2>On here this week</h2>
        {ev.map((e) => <div key={e.id} className="panel card">
          <strong>{e.title}</strong>
          <Meta parts={[new Date(e.starts_at).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' }), e.price ? rupees(e.price) : 'Free']} />
        </div>)}
      </section>}
    </Screen>
  )
}
