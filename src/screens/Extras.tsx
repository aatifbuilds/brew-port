import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, Label, Meta, NoSplit } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { rupees } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import { getTheme, setTheme, type Theme } from '../lib/theme'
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
  }, [{ table: 'events' }, { table: 'event_rsvps' }], [uid], `events:${uid}`)

  if (error && !data) return <Screen><TopBar /><h1>This week</h1><p className="error">{error}</p><button className="btn btn-primary" onClick={reload}>Try again</button></Screen>
  if (!data) return (
    <Screen><TopBar />
      <div className="stack" aria-busy="true" aria-label="Loading events"><div className="skeleton sk-h1" /><div className="skeleton sk-line" /></div>
      {[0, 1, 2].map((i) => <div key={i} className="skeleton sk-card" />)}
    </Screen>
  )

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
      {data.rsvps.length > 0 && <section className="ticket" aria-label="My tickets">
        <div className="t-top stack">
          <h2 className="h-sec">My tickets</h2>
          {data.rsvps.map((r) => { const e = data.events.find((x) => x.id === r.event_id); const b = e && brewery(e.brewery_id); return e && b && (
            <div key={r.event_id} className="ev-ticket">
              <div className="grow"><strong><NoSplit text={e.title} /></strong><Meta parts={[b.name, when(e.starts_at)]} /></div>
              <span className="code" aria-label={`Ticket code ${r.code}`}>{r.code}</span>
            </div>) })}
        </div>
        <div className="perf" aria-hidden="true" />
        <p className="t-bot meta-line">Show the code at the door.</p>
      </section>}
      <div className="chiprow ev-kinds" role="group" aria-label="Event type">
        {kinds.map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'all' ? 'Everything' : k}</button>)}
      </div>
      <div className="stack">
        {list.length === 0 && <p className="empty">Nothing of that kind this week. Try Everything.</p>}
        {list.map((e) => {
          const b = brewery(e.brewery_id)!
          const t = ticket(e.id)
          const full = e.seats_left <= 0 && !t
          return (
            <article key={e.id} className="panel card stack ev-card">
              <div className="card-head">
                <Label b={b} size={56} />
                <div className="grow stack-xs">
                  <h2 className="h-card"><NoSplit text={e.title} /></h2>
                  <Meta parts={[e.kind.charAt(0).toUpperCase() + e.kind.slice(1), b.name, when(e.starts_at)]} />
                </div>
              </div>
              <div className="between">
                <Meta parts={[e.price ? `${rupees(e.price)}, pay at the venue` : 'Free', full ? 'Full' : `${e.seats_left} spot${e.seats_left === 1 ? '' : 's'} left`]} />
                {!profile ? <Link className="btn btn-small btn-ghost" to="/join?next=/events">RSVP</Link>
                  : <button className={`btn btn-small ${t ? 'going' : 'btn-primary'}`} disabled={busy === e.id || full || !!t} onClick={() => rsvp(e.id, true)} aria-pressed={!!t}>{busy === e.id ? <span className="spin" aria-label="Saving" /> : t ? <><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>Going</> : full ? 'Full' : 'RSVP'}</button>}
              </div>
              {t && <button className="linkbtn small-link" onClick={() => rsvp(e.id, false)} disabled={busy === e.id}>Can't make it? Cancel</button>}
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
  const [theme, setThemeState] = useState<Theme>(getTheme)
  const pick = (t: Theme) => { setTheme(t); setThemeState(t) }
  return (
    <Screen>
      <TopBar />
      <h1>You</h1>
      {profile ? <>
        <section className="panel stack">
          <div className="me-head"><Avatar name={profile.name} /><h2 className="h-sec nm">{profile.name}</h2></div>
          <p className="muted">{profile.diet === 'veg' ? 'Vegetarian' : profile.diet === 'egg' ? 'Egg + veg' : 'Eats everything'}{profile.allergies.length ? ` · no ${profile.allergies.join(', ')}` : ''}{!profile.adult ? ' · under 21: no alcohol shown' : profile.no_alcohol ? ' · zero-proof' : ''}</p>
          <Link className="linkbtn small-link" to="/join">Retake the taste quiz</Link>
        </section>
        <section className="panel stack">
          <h2 className="h-sec">Your data</h2>
          <p className="muted">Brew Port keeps your first name, taste card, nights and stamps. No email or phone number. Breweries see your crew's group taste and orders, never your name outside a booking.</p>
          {!confirm ? <button className="linkbtn small-link danger-link" onClick={() => setConfirm(true)}>Delete my data</button>
            : <div className="stack danger-box" role="alertdialog" aria-label="Delete my data"><p>This removes your taste card and signs you out on this phone. Stamps can't be recovered.</p>
                <div className="stack"><button className="btn btn-danger btn-block" onClick={resetProfile}>Yes, delete it</button><button className="btn btn-ghost btn-block" onClick={() => setConfirm(false)} autoFocus>Keep it</button></div></div>}
        </section>
      </> : <Link className="btn btn-primary" to="/join">Make my taste card</Link>}
      <section className="panel stack">
        <h2 className="h-sec" id="appearance">Appearance</h2>
        <div className="seg" role="group" aria-labelledby="appearance">
          <button type="button" aria-pressed={theme === 'dark'} onClick={() => pick('dark')}>Dark</button>
          <button type="button" aria-pressed={theme === 'light'} onClick={() => pick('light')}>Light</button>
        </div>
        <p className="muted">Dark is easier on the eyes inside a brewery. Saved on this phone.</p>
      </section>
      <section className="panel stack">
        <h2 className="h-sec">Help</h2>
        <p className="muted">Brew Port works with partner breweries across Bengaluru. You pay at the brewery as usual; the bill in the app is an estimate. For anything about your table, tap Call staff on the table pass.</p>
      </section>
    </Screen>
  )
}

export function Home() {
  const { profile } = useApp()
  return (
    <Screen tabs={!!profile}>
      <TopBar right={profile ? <Link to="/me" className="linkbtn">You</Link> : undefined} />
      <div className="stack-l" style={{ marginTop: 12 }}>
        <h1>Plan the night, not the table.</h1>
        <p className="lead">Pick a Bengaluru brewery with your crew from one WhatsApp link. The first round is waiting when you sit down, and every visit stamps your passport.</p>
      </div>
      <ol className="route panel" aria-label="How it works">
        {[['1', 'Vote from a link', 'No app, no login, no phone number.'], ['2', 'One table pass', 'Everyone adds their own dish before you arrive.'], ['3', 'Order from your phone', 'Nobody flags a waiter or orders for six.'], ['4', 'Collect the stamp', 'Every brewery you visit, on one passport.']].map(([n, t, s]) => (
          <li key={n}>
            <span className="stop" aria-hidden="true">{n}</span>
            <div><strong>{t}</strong><p className="muted small">{s}</p></div>
          </li>
        ))}
      </ol>
      <div className="stack">
        {profile ? <Link className="btn btn-primary btn-block" to="/plan/new">Start a night</Link>
          : <Link className="btn btn-primary btn-block" to="/join">Make my taste card</Link>}
        <Link className="btn btn-ghost btn-block" to="/discover">Browse breweries</Link>
      </div>
    </Screen>
  )
}
