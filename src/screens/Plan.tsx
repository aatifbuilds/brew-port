import { useLayoutEffect, useMemo, useRef, useState } from 'react'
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
        <p className="lead">Start a night, send one link, let the crew vote. Nobody has to run the table.</p>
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
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = new Date(today); d.setDate(d.getDate() + i); return d })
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
  // Bring the chosen date and time into view (8:30 PM starts off-screen at 330px).
  const whenRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    whenRef.current?.querySelectorAll<HTMLElement>('.chiprow').forEach((row) => {
      const on = row.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2
    })
  }, [])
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
      <h1>{bookOnly ? `Book ${brewery(pre)?.name ?? 'a table'}` : 'New night'}</h1>
      <div className="field">
        <label htmlFor="t">Name the night</label>
        <input id="t" className="input" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field" ref={whenRef}>
        <span className="flabel">When</span>
        <div className="chiprow" role="group" aria-label="Date">
          {days.map((d, i) => <button key={i} className="chip" aria-pressed={date === iso(d)} onClick={() => setDate(iso(d))}>{i === 0 ? 'Tonight' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</button>)}
        </div>
        <div className="chiprow" role="group" aria-label="Time">
          {['7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM'].map((s) => <button key={s} className="chip" aria-pressed={slot === s} onClick={() => setSlot(s)}>{s}</button>)}
        </div>
      </div>
      <div className="field">
        <span className="flabel">How many of you</span>
        <div className="size-stepper">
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
        {busy ? <><span className="spin" aria-hidden="true" />Creating…</> : bookOnly ? 'Continue to booking' : 'Start the vote'}
      </button>
    </Screen>
  )
}
