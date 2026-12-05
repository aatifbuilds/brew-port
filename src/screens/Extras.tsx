import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, Meta, NoSplit } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { QuickEntrySheet } from '../components/QuickEntry'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { breweryFit, rupees } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import type { EventRow, EventRSVP } from '../lib/types'

export function Events() {
  const { brewery, profile, toast, uid, menu } = useApp()
  const [kind, setKind] = useState('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [needName, setNeedName] = useState<(() => unknown) | null>(null)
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
  const kinds = ['all', 'alcohol-free', ...new Set(upcoming.map((e) => e.kind))]
  const list = upcoming.filter((e) => kind === 'all' || (kind === 'alcohol-free' ? !e.alcohol : e.kind === kind)).filter((e) => !e.alcohol || !profile || (profile.adult && !profile.no_alcohol))
  const ticket = (id: string) => data.rsvps.find((r) => r.event_id === id)
  // How well the brewery's taps fit this person's taste card (0-100); none without a card.
  const match = (breweryId: string) => {
    const b = brewery(breweryId)
    return profile && b && (profile.taste_set || profile.no_alcohol || !profile.adult) ? Math.round(breweryFit(b, menu, [profile]).score) : null
  }
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  async function rsvp(id: string, going: boolean) {
    setBusy(id)
    try { const code = await rpc<string | null>('rsvp', { p_event: id, p_going: going }); toast(going ? `You’re on the list. Ticket ${code}` : 'RSVP cancelled'); reload() }
    catch (e) { toast((e as Error).message) } finally { setBusy(null) }
  }

  return (
    <Screen>
      <TopBar />
      <div className="stack"><h1>This week</h1><p className="lead">Screenings, stand-up, tastings and tours at partner breweries.{profile?.taste_set ? ' The match is how well each brewery fits your taste card.' : ''}</p></div>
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
        {kinds.map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'all' ? 'Everything' : k === 'alcohol-free' ? 'Alcohol-free' : k}</button>)}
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
                <div className="ev-date" aria-hidden="true">
                  <span className="dow">{new Date(e.starts_at).toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                  <span className="dn">{new Date(e.starts_at).getDate()}</span>
                </div>
                <div className="grow stack-xs">
                  <h2 className="h-card"><NoSplit text={e.title} /></h2>
                  <Meta parts={[b.name, when(e.starts_at)]} />
                </div>
                {match(b.id) !== null && <div className={`ev-match${match(b.id)! >= 80 ? ' high' : ''}`}><strong>{match(b.id)}%</strong><span>match</span></div>}
              </div>
              <div className="between">
                <Meta parts={[e.price ? `${rupees(e.price)}, pay at the venue` : 'Free', full ? 'Full' : `${e.seats_left} spot${e.seats_left === 1 ? '' : 's'} left`]} />
                {<button className={`btn btn-small ${t ? 'going' : 'btn-primary'}`} disabled={busy === e.id || full || !!t} onClick={() => (profile ? rsvp(e.id, true) : setNeedName(() => () => rsvp(e.id, true)))} aria-pressed={!!t}>{busy === e.id ? <span className="spin" aria-label="Saving" /> : t ? <><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>Going</> : full ? 'Full' : 'RSVP'}</button>}
              </div>
              {t && <button className="linkbtn small-link" onClick={() => rsvp(e.id, false)} disabled={busy === e.id}>Can't make it? Cancel</button>}
            </article>
          )
        })}
      </div>
      <QuickEntrySheet action={needName} onClose={() => setNeedName(null)} title="Your name for the list" cta="RSVP" hint="The brewery sees it on the guest list." />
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
          {profile.taste_set || !profile.adult || profile.no_alcohol
            ? <Link className="linkbtn small-link" to="/join?next=/me">Retake the taste quiz</Link>
            : <Link className="btn btn-ghost btn-block" to="/join?next=/me">Make my taste card (optional)</Link>}
        </section>
        <section className="panel stack">
          <h2 className="h-sec">Your data</h2>
          <p className="muted">PourPort keeps your first name, taste card, nights and stamps. No email or phone number. Breweries see your crew's group taste and orders, never your name outside a booking.</p>
          {!confirm ? <button className="linkbtn small-link danger-link" onClick={() => setConfirm(true)}>Delete my data</button>
            : <div className="stack danger-box" role="alertdialog" aria-label="Delete my data"><p>This permanently deletes your name, taste card, votes, event tickets and stamps, and any nights you host (for the whole crew). It can't be undone.</p>
                <div className="stack"><button className="btn btn-danger btn-block" onClick={resetProfile}>Yes, delete it</button><button className="btn btn-ghost btn-block" onClick={() => setConfirm(false)} autoFocus>Keep it</button></div></div>}
        </section>
      </> : <p className="muted">Nothing saved yet. You'll give a first name when you plan, join a night or RSVP.</p>}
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
        <p className="muted">PourPort works with partner breweries across Bengaluru. You pay at the brewery as usual; the bill in the app is an estimate. For anything about your table, tap Call staff on the table pass.</p>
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
        <h1>Plan a brewery night with your crew.</h1>
        <p className="lead">Partner breweries across Bengaluru. Send one link to the group, everyone votes, and the first round is on the table when you sit down.</p>
      </div>
      <ul className="route" aria-label="How a night works">
        {[['Vote from WhatsApp', 'Everyone picks from the link. Nothing to install.'], ['Pre-order together', 'Each person adds their own drink and dish before you arrive.'], ['Order at the table', 'Add rounds from your phone instead of waving down a waiter.'], ['Collect stamps', 'Each brewery you visit adds a stamp to your passport.']].map(([t, s]) => (
          <li key={t}><strong>{t}</strong><p className="muted small">{s}</p></li>
        ))}
      </ul>
      <div className="stack">
        <Link className="btn btn-primary btn-block" to="/plan/new">Plan a night for my crew</Link>
        <Link className="btn btn-ghost btn-block" to="/discover">Browse breweries</Link>
      </div>
    </Screen>
  )
}
