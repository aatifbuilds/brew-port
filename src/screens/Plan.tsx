import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Label } from '../components/craft'
import { Screen, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { breweryFit } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import { fmtDate } from '../lib/format'
import type { Night } from '../lib/types'

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const STATUS: Record<Night['status'], string> = { voting: 'Voting', closed: 'Vote closed', booked: 'Table pass', live: 'At the table', done: 'Done' }

export function PlanHome() {
  const { profile, brewery } = useApp()
  const { data: nights } = useLive(async () => {
    const { data, error } = await supabase.from('nights').select('*').order('created_at', { ascending: false }).limit(20)
    if (error) throw error
    return data as Night[]
  }, [{ table: 'nights' }], [])
  return (
    <Screen>
      <TopBar right={profile ? `Hi, ${profile.name}` : undefined} />
      <div className="stack">
        <h1>Nights out</h1>
        <p className="lead">Start a night, send one link, let the crew vote. Nobody has to run the table.</p>
      </div>
      <Link to="/plan/new" className="btn btn-primary btn-block">Start a new night</Link>
      <div className="stack">
        {nights?.length === 0 && <p className="empty">No nights yet. Your crews' nights land here too.</p>}
        {nights?.map((n) => {
          const b = brewery(n.winner)
          return (
            <Link key={n.id} to={`/n/${n.id}`} className="card-link" aria-label={`${n.title}, ${fmtDate(n.night_date)}, ${STATUS[n.status]}`}>
              <article className="panel row" style={{ padding: 16, gap: 14 }}>
                {b ? <Label b={b} size={56} /> : <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: 14, border: '2px dashed var(--faint)', display: 'grid', placeItems: 'center', fontFamily: 'var(--display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--muted)' }}>?</div>}
                <div className="grow">
                  <h3>{n.title}</h3>
                  <p className="muted" style={{ fontSize: '0.92rem' }}>{fmtDate(n.night_date)} · {n.slot}{b ? ` · ${b.name}` : ''}</p>
                </div>
                <span className="tag amber">{STATUS[n.status]}</span>
              </article>
            </Link>
          )
        })}
      </div>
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
      <div className="field">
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
        <div className="row panel" style={{ padding: 8, justifyContent: 'space-between' }}>
          <button className="btn btn-ghost btn-small" onClick={() => setSize(Math.max(2, size - 1))} aria-label="Fewer people" style={{ fontSize: '1.6rem', minWidth: 52 }}>−</button>
          <strong style={{ fontFamily: 'var(--display)', fontSize: '2rem', fontVariantNumeric: 'tabular-nums' }} aria-live="polite">{size}</strong>
          <button className="btn btn-ghost btn-small" onClick={() => setSize(Math.min(30, size + 1))} aria-label="More people" style={{ fontSize: '1.6rem', minWidth: 52 }}>+</button>
        </div>
      </div>
      {!bookOnly && <div className="stack">
        <div className="between"><h2>Shortlist</h2><span className="muted" style={{ fontSize: '0.9rem' }}>{picks.length} of 3 · tap to swap</span></div>
        <p className="muted" style={{ fontSize: '0.95rem' }}>Ranked by your taste. Once friends join, the vote shows how many taste cards each one fits.</p>
        {ranked.map((b) => {
          const on = picks.includes(b.id)
          return (
            <button key={b.id} onClick={() => toggle(b.id)} aria-pressed={on} className="panel row card-link"
              style={{ padding: 12, gap: 14, textAlign: 'left', cursor: 'pointer', borderColor: on ? 'var(--amber)' : 'var(--line)', borderWidth: on ? 2 : 1 }}>
              <Label b={b} size={52} />
              <div className="grow"><strong>{b.name}</strong><p className="muted" style={{ fontSize: '0.9rem' }}>{b.area}{b.tonight ? ` · ${b.tonight}` : ''}</p></div>
              <span className={`status ${on ? 's-preparing' : 's-pre'}`}>{on ? `#${picks.indexOf(b.id) + 1}` : 'Add'}</span>
            </button>
          )
        })}
      </div>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn btn-primary btn-block" disabled={busy || picks.length === 0} onClick={create} style={{ position: 'sticky', bottom: 'calc(env(safe-area-inset-bottom) + 84px)', boxShadow: '0 -12px 24px 6px var(--ground)' }}>
        {busy ? 'Creating…' : bookOnly ? 'Continue to booking' : 'Start the vote'}
      </button>
    </Screen>
  )
}
