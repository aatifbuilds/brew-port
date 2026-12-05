import { Link } from 'react-router-dom'
import { InkStamp, Spinner, TasteBars } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { nextBrewery, tasteSummary, tier } from '../lib/reco'
import { supabase } from '../lib/supabase'
import type { Stamp } from '../lib/types'

export default function Passport() {
  const { profile, breweries, menu, brewery, uid, toast, events } = useApp()
  const { data: stamps } = useLive(async () => {
    const { data, error } = await supabase.from('stamps').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return data as Stamp[]
  }, [{ table: 'stamps', filter: uid ? `user_id=eq.${uid}` : undefined }], [uid])

  if (!profile) return <Screen><TopBar /><h1>Your passport</h1><p className="lead">Make a taste card to start collecting stamps.</p><Link className="btn btn-primary" to="/join?next=/passport">Make my taste card</Link></Screen>
  if (!stamps) return <Screen><TopBar /><Spinner /></Screen>

  const t = tier(stamps)
  const next = nextBrewery(breweries, menu, profile, stamps)
  const nextEvent = next ? events.find((e) => e.brewery_id === next.id) : undefined
  const unvisited = breweries.filter((b) => !stamps.some((s) => s.brewery_id === b.id))
  const drinks = profile.adult && !profile.no_alcohol

  async function shareCard() {
    const text = `My Brew Port taste card: ${drinks ? tasteSummary(profile!) : 'zero-proof and great food'}. ${stamps!.length} brewery stamps so far.`
    if (navigator.share) { try { await navigator.share({ text }); return } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(text); toast('Taste card copied') } catch { toast("Couldn't copy your card on this browser.") }
  }

  return (
    <Screen>
      <TopBar right={t.name} />
      <h1>{profile.name}'s passport</h1>

      <section className="stack-l" aria-label="Stamps">
        <div className="between"><h2>Stamps</h2><span className="muted" style={{ fontSize: '0.95rem' }}>{new Set(stamps.map((s) => s.brewery_id)).size} of {breweries.length} Bengaluru breweries</span></div>
        <div className="paper passport-page"><div className="stamps">
          {stamps.map((s) => { const b = brewery(s.brewery_id); return b && <div className="stamp-slot" key={s.id}><InkStamp b={b} date={s.stamp_date} kind={s.kind} /></div> })}
          {unvisited.slice(0, Math.max(3, 6 - stamps.length)).map((b) => (
            <Link to={`/b/${b.id}`} className="stamp-slot" key={b.id} style={{ textDecoration: 'none' }}>
              <span className="stamp-empty">{b.name.replace(' Brewery', '').replace(' Brewing', '')}</span>
            </Link>
          ))}
        </div></div>
        {stamps.length === 0 && <p className="muted">Order through Brew Port at any partner brewery to earn your first stamp.</p>}
        <div className="panel stack" style={{ gap: 8 }}>
          <div className="between"><strong>{t.name}</strong><span className="muted" style={{ fontSize: '0.92rem' }}>{t.next ? `${t.toNext} more brewer${t.toNext === 1 ? 'y' : 'ies'} to ${t.next}` : 'Top tier'}</span></div>
          <div className="track" style={{ height: 8, background: 'var(--ground-3)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.min(100, (t.breweries / (t.next === 'Local' ? 8 : 3)) * 100)}%`, background: 'var(--amber)', borderRadius: 99 }} />
          </div>
          <p className="muted" style={{ fontSize: '0.88rem' }}>Tiers count different breweries, never how much you drink. Regular gets priority tables on busy nights.</p>
        </div>
      </section>

      <section className="paper stack-l" aria-label="Taste card">
        <div className="between"><h2>Your taste</h2><button className="linkbtn" onClick={shareCard}>Share card</button></div>
        <p style={{ fontWeight: 700, fontSize: '1.15rem' }}>{drinks ? tasteSummary(profile) : 'Great food, zero-proof drinks'}</p>
        {drinks && <TasteBars t={profile} />}
      </section>

      {next && <section className="panel stack" aria-label="Next for you">
        <h2>Next for you: {next.name}</h2>
        <p style={{ fontWeight: 600 }}>{next.area}</p>
        <p className="muted">{next.tagline}{nextEvent ? ` ${nextEvent.title} this week.` : ''}</p>
        <div className="row" style={{ marginTop: 6 }}>
          <Link className="btn btn-primary grow" to={`/plan/new?b=${next.id}`}>Plan it with the crew</Link>
          <Link className="btn btn-ghost" to={`/b/${next.id}`}>See it</Link>
        </div>
      </section>}
    </Screen>
  )
}
