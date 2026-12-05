import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CountUp, Label, Meta, NoSplit } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { breweryFit } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import { fmtDate } from '../lib/format'
import type { Night } from '../lib/types'

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const STATUS: Record<Night['status'], string> = { voting: 'Voting', closed: 'Vote closed', booked: 'Table pass', live: 'At the table', done: 'Done' }
// Lime = it worked (table pass), cobalt = happening now, tint = waiting on the crew, quiet = closed or past.
const TONE: Record<Night['status'], string> = { voting: 's-sent', closed: 's-pre', booked: 's-served', live: 's-preparing', done: 's-pre' }

export function PlanHome() {
  const { profile, brewery, uid } = useApp()
  const { data: nights, error } = useLive(async () => {
    const { data, error } = await supabase.from('nights').select('*').order('created_at', { ascending: false }).limit(20)
    if (error) throw error
    return data as Night[]
  }, [{ table: 'nights' }], [], `plan:${uid}`)
  return (
    <Screen>
      <TopBar right={profile ? `Hi, ${profile.name}` : undefined} />
      <div className="stack">
        <h1>Nights out</h1>
        <p className="lead">Start a night, send one link in your WhatsApp group, and let the crew vote.</p>
      </div>
      <Link to="/plan/new" className="btn btn-primary btn-block">Start a new night</Link>
      {error && <p className="error" role="alert">{error}</p>}
      {!nights && !error && (
        <div className="panel nights" aria-busy="true" aria-label="Loading nights">
          {[0, 1, 2].map((i) => <div key={i} className="night-row"><div className="skeleton sk-label" /><div className="stack"><div className="skeleton sk-line" /><div className="skeleton sk-line short" /></div></div>)}
        </div>
      )}
      {nights?.length === 0 && <p className="empty">No nights yet. Your crews' nights land here too.</p>}
      {!!nights?.length && (
        <div className="panel nights">
          {nights.map((n) => {
            const b = brewery(n.winner)
            return (
              <Link key={n.id} to={`/n/${n.id}`} className="card-link night-row" aria-label={`${n.title}, ${fmtDate(n.night_date)}, ${STATUS[n.status]}`}>
                {b ? <Label b={b} size={56} /> : <div aria-hidden="true" className="label-tbd">?</div>}
                <div className="grow stack-xs">
                  <h3 className="h-card nm clamp3"><NoSplit text={n.title} /></h3>
                  <Meta parts={[fmtDate(n.night_date), n.slot, b?.name]} />
                  <span className={`status ${TONE[n.status]}`}>{STATUS[n.status]}</span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </Screen>
  )
}

export function PlanNew() {
  const { profile, breweries, menu, brewery } = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [today] = useState(() => new Date())
  // Two weeks ahead, the same window create_night accepts. Swipe the strip for later days.
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() + i); return d })
  const [title, setTitle] = useState(profile ? (params.get('book') === '1' ? `${profile.name}'s table` : `${profile.name}'s crew`) : 'Friday crew')
  const [date, setDate] = useState(iso(today))
  const [slot, setSlot] = useState('8:30 PM')
  const [size, setSize] = useState(6)
  const ranked = useMemo(() => profile ? [...breweries].sort((a, b) => breweryFit(b, menu, [profile]).score - breweryFit(a, menu, [profile]).score) : breweries, [breweries, menu, profile])
  const pre = params.get('b')
  const bookOnly = params.get('book') === '1' && !!pre // "Book a table": one brewery, no vote
  const [picks, setPicks] = useState<string[]>(() => {
    const ids = ranked.map((b) => b.id)
    return (pre ? [pre, ...ids.filter((i) => i !== pre)] : ids).slice(0, 3)
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function toggle(id: string) {
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? [...p.slice(1), id] : [...p, id]))
  }
  async function create() {
    setBusy(true); setErr(null)
    try {
      const id = await rpc<string>('create_night', { p_title: title.trim() || 'Crew night', p_date: date, p_slot: slot, p_size: size, p_shortlist: bookOnly ? [pre] : picks })
      if (bookOnly) await rpc('close_vote', { p_night: id }) // straight to the booking form
      nav(`/n/${id}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  return (
    <Screen>
      <TopBar right={<Link to="/plan" className="linkbtn">Cancel</Link>} />
      {bookOnly
        ? <div className="stack" style={{ gap: 6 }}><h1>Book a table</h1><p className="lead">{brewery(pre)?.name} · {brewery(pre)?.area}</p></div>
        : <h1>New night</h1>}
      <div className="field">
        <label htmlFor="t">Name the night</label>
        <input id="t" className="input" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <div className="between"><span className="flabel" id="day-l">Day</span><span className="muted small">{new Date(date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</span></div>
        <div className="daygrid" role="group" aria-labelledby="day-l">
          {days.map((d, i) => (
            <button key={i} className="daytile" aria-pressed={date === iso(d)}
              onClick={(e) => { setDate(iso(d)); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }}
              aria-label={d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}>
              <span className="dow">{i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="dn">{d.getDate()}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <div className="between"><span className="flabel" id="time-l">Time</span>{bookOnly && brewery(pre)?.tonight && <span className="small hint-amber">{brewery(pre)?.tonight}</span>}</div>
        <div className="timegrid" role="group" aria-labelledby="time-l">
          {['7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM'].map((s) => <button key={s} className="chip" aria-pressed={slot === s} onClick={() => setSlot(s)}>{s}</button>)}
        </div>
      </div>
      <div className="people-row">
        <div><strong>People</strong><p className="muted small">Your crew, you included</p></div>
        <div className="stepper" role="group" aria-label="How many of you">
          <button className="add" onClick={() => setSize(Math.max(2, size - 1))} disabled={size <= 2} aria-label="Fewer people">−</button>
          <strong className="size-count" aria-live="polite"><CountUp value={size} /></strong>
          <button className="add" onClick={() => setSize(Math.min(30, size + 1))} disabled={size >= 30} aria-label="More people">+</button>
        </div>
      </div>
      {!bookOnly && <section className="stack">
        <div className="between"><h2 className="h-sec">Shortlist</h2><span className="meta-line nowrap">{picks.length} of 3 · tap to swap</span></div>
        <p className="meta-line">Ranked by your taste. Once friends join, the vote shows how many taste cards each one fits.</p>
        <div className="panel picks">
          {ranked.map((b) => {
            const on = picks.includes(b.id)
            return (
              <button key={b.id} onClick={() => toggle(b.id)} aria-pressed={on} className="pick">
                <Label b={b} size={48} />
                <div className="grow stack-xs"><strong className="nm">{b.name}</strong><p className="meta-line">{b.area}</p>{b.tonight && <p className="tonight"><span className="dot" aria-hidden="true" />{b.tonight}</p>}</div>
                <span className={on ? 'rank on' : 'rank'}>{on ? picks.indexOf(b.id) + 1 : <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>}<span className="sr-only">{on ? ' in the shortlist' : 'Add'}</span></span>
              </button>
            )
          })}
        </div>
      </section>}
      {err && <p className="error" role="alert">{err}</p>}
      <button disabled={busy || picks.length === 0} onClick={create} className="btn btn-primary btn-block sticky-cta">
        {busy ? <><span className="spin" aria-hidden="true" />Creating…</> : bookOnly ? 'Hold the table' : 'Start the vote'}
      </button>
    </Screen>
  )
}
