import { Link } from 'react-router-dom'
import { CountUp, InkStamp, Label, Meta, TasteBars } from '../components/craft'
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
  }, [{ table: 'stamps', filter: uid ? `user_id=eq.${uid}` : undefined }], [uid], `passport:${uid}`)

  if (!profile) return <Screen><TopBar /><h1>Your passport</h1><p className="lead">Make a taste card to start collecting stamps.</p><Link className="btn btn-primary" to="/join?next=/passport">Make my taste card</Link></Screen>
  if (!stamps) return (
    <Screen><TopBar />
      <div className="stack" aria-busy="true" aria-label="Loading your passport"><div className="skeleton sk-h1" /><div className="skeleton sk-line" /></div>
      <div className="skeleton sk-stamps" /><div className="skeleton sk-btn" />
    </Screen>
  )

  const t = tier(stamps)
  const next = nextBrewery(breweries, menu, profile, stamps)
  const nextEvent = next ? events.find((e) => e.brewery_id === next.id) : undefined
  const unvisited = breweries.filter((b) => !stamps.some((s) => s.brewery_id === b.id))
  const drinks = profile.adult && !profile.no_alcohol
  const visited = new Set(stamps.map((s) => s.brewery_id)).size

  async function shareCard() {
    const text = `My PourPort taste card: ${drinks ? tasteSummary(profile!) : 'zero-proof and great food'}. ${stamps!.length} brewery stamps so far.`
    if (navigator.share) { try { await navigator.share({ text }); return } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(text); toast('Taste card copied') } catch { toast("Couldn't copy your card on this browser.") }
  }

  return (
    <Screen>
      <TopBar right={t.name} />
      <div className="stack" style={{ gap: 4 }}>
        <p className="kicker">Your passport</p>
        <h1 className="h1-sub">{stamps.length} visit{stamps.length === 1 ? '' : 's'}, {visited} brewer{visited === 1 ? 'y' : 'ies'}</h1>
      </div>
      <div className="tier-row" role="list" aria-label="Membership stages">
        {([['Explorer', 0], ['Regular', 3], ['Local', 8]] as const).map(([name, at]) => {
          const here = t.name === name, done = t.breweries >= at && !here
          return <div key={name} role="listitem" className={`tier-card${here ? ' here' : ''}`} aria-current={here ? 'step' : undefined}>
            <strong>{name}</strong><span>{here ? 'You are here' : done ? 'Done' : `${at - t.breweries} more brewer${at - t.breweries === 1 ? 'y' : 'ies'}`}</span>
          </div>
        })}
      </div>

      <section className="stack" aria-label="Stamps">
        <div><h2 className="h-sec">Stamps</h2><p className="meta-line"><CountUp value={visited} /> of {breweries.length} Bengaluru breweries</p></div>
        <div className="panel stamps">
          {stamps.map((s) => { const b = brewery(s.brewery_id); return b && <div className="stamp-slot" key={s.id}><InkStamp b={b} date={s.stamp_date} kind={s.kind} fluid /></div> })}
          {unvisited.slice(0, Math.max(3, 6 - stamps.length)).map((b) => (
            <Link to={`/b/${b.id}`} className="stamp-slot card-link" key={b.id}>
              <span className="stamp-empty">{b.name.replace(' Brewery', '').replace(' Brewing', '')}</span>
            </Link>
          ))}
        </div>
        {stamps.length === 0 && <p className="meta-line">Order through PourPort at any partner brewery to earn your first stamp.</p>}
        <div className="panel stack tier">
          <div className="stack-xs"><strong className="tier-name">{t.name}</strong><span className="meta-line">{t.next ? `${t.toNext} more brewer${t.toNext === 1 ? 'y' : 'ies'} to ${t.next}` : 'Top tier'}</span></div>
          <div className="progress"><div style={{ transform: `scaleX(${Math.min(1, t.breweries / (t.next === 'Local' ? 8 : 3))})` }} /></div>
          <p className="meta-line">Tiers count different breweries, never how much you drink. Regular gets priority tables on busy nights.</p>
        </div>
      </section>

      <section className="panel stack taste-card" aria-label="Taste card">
        <div className="between"><h2 className="h-sec">Your taste</h2><button className="linkbtn nowrap" onClick={shareCard}>Share card</button></div>
        <p className="taste-sum">{drinks ? tasteSummary(profile) : 'Great food, zero-proof drinks'}</p>
        {drinks && <TasteBars t={profile} />}
      </section>

      {next && <section className="stack" aria-label="Next for you">
        <h2 className="h-sec">Next for you</h2>
        <div className="panel card stack">
          <div className="card-head">
            <Label b={next} size={56} />
            <div className="grow stack-xs"><h3 className="h-card nm">{next.name}</h3><Meta parts={[next.area]} /></div>
          </div>
          <p className="muted">{next.tagline}{nextEvent ? ` ${nextEvent.title} this week.` : ''}</p>
          <Link className="btn btn-primary btn-block" to={`/plan/new?b=${next.id}`}>Plan it with the crew</Link>
          <Link className="btn btn-ghost btn-block" to={`/b/${next.id}`}>See it</Link>
        </div>
      </section>}
    </Screen>
  )
}
