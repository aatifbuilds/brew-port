import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Label, Spinner } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { rupees } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import type { EventRow, EventRSVP } from '../lib/types'

export function Events() {
  const { brewery, profile, toast, uid } = useApp()
  const [kind, setKind] = useState('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [nowMs] = useState(() => Date.now())
  const { data, reload, error } = useLive(async () => {
    const [e, r] = await Promise.all([
      supabase.from('events').select('*').order('starts_at'),
      uid ? supabase.from('event_rsvps').select('*') : Promise.resolve({ data: [], error: null }),
    ])
    if (e.error) throw e.error
    return { events: (e.data ?? []) as EventRow[], rsvps: (r.data ?? []) as EventRSVP[] }
  }, [{ table: 'events' }, { table: 'event_rsvps' }], [uid])

  if (error && !data) return <Screen><TopBar /><h1>This week</h1><p className="error">{error}</p><button className="btn btn-primary" onClick={reload}>Try again</button></Screen>
  if (!data) return <Screen><TopBar /><Spinner /></Screen>

  const upcoming = data.events.filter((e) => new Date(e.starts_at).getTime() > nowMs - 3 * 3600 * 1000)
  const kinds = ['all', ...new Set(upcoming.map((e) => e.kind))]
  const list = upcoming.filter((e) => kind === 'all' || e.kind === kind).filter((e) => !e.alcohol || !profile || (profile.adult && !profile.no_alcohol))
  const ticket = (id: string) => data.rsvps.find((r) => r.event_id === id)
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  async function rsvp(id: string, going: boolean) {
    setBusy(id)
    try { await rpc('rsvp', { p_event: id, p_going: going }); toast(going ? 'You’re on the list' : 'RSVP cancelled'); reload() }
    catch (e) { toast((e as Error).message) } finally { setBusy(null) }
  }

  return (
    <Screen>
      <TopBar />
      <div className="stack"><h1>This week</h1><p className="lead">Screenings, stand-up, tastings and tours at partner breweries.</p></div>
      {data.rsvps.length > 0 && <section className="paper stack" aria-label="My tickets">
        <h2>My tickets</h2>
        {data.rsvps.map((r) => { const e = data.events.find((x) => x.id === r.event_id); const b = e && brewery(e.brewery_id); return e && b && (
          <div key={r.event_id} className="between" style={{ borderTop: '1px dashed rgba(28,21,15,0.2)', paddingTop: 10 }}>
            <div><strong>{e.title}</strong><p className="muted" style={{ fontSize: '0.9rem' }}>{b.name} · {when(e.starts_at)}</p></div>
            <span className="code" aria-label={`Ticket code ${r.code}`}>{r.code}</span>
          </div>) })}
        <p className="muted" style={{ fontSize: '0.88rem' }}>Show the code at the door.</p>
      </section>}
      <div className="chiprow" role="group" aria-label="Event type">
        {kinds.map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)} style={{ textTransform: 'capitalize' }}>{k === 'all' ? 'Everything' : k}</button>)}
      </div>
      <div className="stack">
        {list.length === 0 && <p className="empty">Nothing of that kind this week. Try Everything.</p>}
        {list.map((e) => {
          const b = brewery(e.brewery_id)!
          const t = ticket(e.id)
          const full = e.seats_left <= 0 && !t
          return (
            <article key={e.id} className="panel stack" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 14 }}>
                <Label b={b} size={56} />
                <div className="grow">
                  <h2 className="h-card">{e.title}</h2>
                  <p className="muted" style={{ fontSize: '0.9rem' }}><span style={{ textTransform: 'capitalize' }}>{e.kind}</span> · {b.name} · {when(e.starts_at)}</p>
                </div>
              </div>
              <div className="between">
                <span className="muted" style={{ fontSize: '0.92rem' }}>{e.price ? `${rupees(e.price)}, pay at the venue` : 'Free'} · {full ? 'Full' : `${e.seats_left} spot${e.seats_left === 1 ? '' : 's'} left`}</span>
                {!profile ? <Link className="btn btn-small btn-ghost" to="/join?next=/events">RSVP</Link>
                  : <button className={`btn btn-small ${t ? 'btn-ghost' : 'btn-primary'}`} disabled={busy === e.id || full || !!t} onClick={() => rsvp(e.id, true)} aria-pressed={!!t}>{busy === e.id ? '…' : t ? '✓ Going' : full ? 'Full' : 'RSVP'}</button>}
              </div>
              {t && <button className="linkbtn" style={{ alignSelf: 'flex-start', fontSize: '0.88rem' }} onClick={() => rsvp(e.id, false)} disabled={busy === e.id}>Can't make it? Cancel</button>}
            </article>
          )
        })}
      </div>
    </Screen>
  )
}

export function Profile() {
  const { profile, resetProfile } = useApp()
  const [confirm, setConfirm] = useState(false)
  return (
    <Screen>
      <TopBar />
      <h1>You</h1>
      {profile ? <>
        <section className="paper stack">
          <h2>{profile.name}</h2>
          <p className="muted">{profile.diet === 'veg' ? 'Vegetarian' : profile.diet === 'egg' ? 'Egg + veg' : 'Eats everything'}{profile.allergies.length ? ` · no ${profile.allergies.join(', ')}` : ''}{!profile.adult ? ' · under 21: no alcohol shown' : profile.no_alcohol ? ' · zero-proof' : ''}</p>
          <Link className="linkbtn" to="/join">Retake the taste quiz</Link>
        </section>
        <section className="panel stack">
          <h3>Your data</h3>
          <p className="muted" style={{ fontSize: '0.95rem' }}>Brew Port keeps your first name, taste card, nights and stamps. No email or phone number. Breweries see your crew's group taste and orders, never your name outside a booking.</p>
          {!confirm ? <button className="linkbtn" style={{ color: '#f0a4ae', alignSelf: 'flex-start' }} onClick={() => setConfirm(true)}>Delete my data</button>
            : <div className="stack"><p>This removes your taste card and signs you out on this phone. Stamps can't be recovered.</p>
                <div className="row"><button className="btn btn-dark grow" onClick={resetProfile}>Yes, delete it</button><button className="btn btn-ghost" onClick={() => setConfirm(false)}>Keep it</button></div></div>}
        </section>
      </> : <Link className="btn btn-primary" to="/join">Make my taste card</Link>}
      <section className="panel stack">
        <h3>Help</h3>
        <p className="muted" style={{ fontSize: '0.95rem' }}>Brew Port works with partner breweries across Bengaluru. You pay at the brewery as usual; the bill in the app is an estimate. For anything about your table, tap Call staff on the table pass.</p>
      </section>
    </Screen>
  )
}

export function Home() {
  const { profile } = useApp()
  return (
    <Screen tabs={!!profile}>
      <TopBar right={profile ? <Link to="/me" className="linkbtn">You</Link> : undefined} />
      <div className="stack-l" style={{ marginTop: 18 }}>
        <h1 style={{ fontSize: 'clamp(3rem, 15vw, 4.6rem)' }}>Plan the night, not the table.</h1>
        <p className="lead">Pick a Bengaluru brewery with your crew from one WhatsApp link. The first round is waiting when you sit down, and every visit stamps your passport.</p>
      </div>
      <div className="paper stack" style={{ gap: 14 }}>
        {[['1', 'Vote from a link', 'No app, no login, no phone number.'], ['2', 'One table pass', 'Everyone adds their own dish before you arrive.'], ['3', 'Order from your phone', 'Nobody flags a waiter or orders for six.'], ['4', 'Collect the stamp', 'Every brewery you visit, on one passport.']].map(([n, t, s]) => (
          <div key={n} className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
            <span style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: '2rem', lineHeight: 1, color: 'var(--amber-ink)', width: 32, flex: 'none' }}>{n}</span>
            <div><strong>{t}</strong><p className="muted" style={{ fontSize: '0.95rem' }}>{s}</p></div>
          </div>
        ))}
      </div>
      <div className="stack">
        {profile ? <Link className="btn btn-primary btn-block" to="/plan/new">Start a night</Link>
          : <Link className="btn btn-primary btn-block" to="/join">Make my taste card</Link>}
        <Link className="btn btn-ghost btn-block" to="/discover">Browse breweries</Link>
        <Link className="linkbtn" style={{ alignSelf: 'center', color: 'var(--muted)', fontWeight: 600 }} to="/console">Brewery staff? Open the console</Link>
      </div>
    </Screen>
  )
}
