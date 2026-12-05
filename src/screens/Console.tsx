import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Spinner } from '../components/craft'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { rupees } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import { SCALES, type Booking, type OrderLine, type Scale, type TableCall } from '../lib/types'

const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
const MIX_NAME: Record<Scale, string> = { fruity: 'Hazy and fruity', sour: 'Sour', bitter: 'Hoppy and bitter', roasty: 'Dark and roasty' }
const toMin = (slot: string) => { const [t, ap] = slot.split(' '); const [h, m] = t.split(':').map(Number); return ((h % 12) + (ap === 'PM' ? 12 : 0)) * 60 + m }

export default function Console() {
  const { breweries, uid, brewery } = useApp()
  const [bid, setBid] = useState(() => localStorage.getItem('bp-console') ?? 'copperline')
  const [pin, setPin] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: staffOf, reload: reloadStaff } = useLive(async () => {
    const { data } = await supabase.from('staff').select('brewery_id')
    return (data ?? []).map((r) => r.brewery_id as string)
  }, [], [uid])

  async function unlock() {
    setBusy(true); setErr(null)
    try {
      const ok = await rpc<boolean>('console_unlock', { p_brewery: bid, p_pin: pin })
      if (!ok) setErr('That PIN didn’t work.')
      else { localStorage.setItem('bp-console', bid); setPin(''); reloadStaff() }
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  if (!staffOf || !staffOf.includes(bid)) {
    return (
      <div className="app" style={{ justifyContent: 'center', maxWidth: 440 }}><main className="screen" style={{ flex: 'none', paddingBottom: 40 }}>
        <header className="topbar"><span className="logo">Brew<span>Port</span> <span style={{ color: 'var(--muted)' }}>for breweries</span></span></header>
        <h1>Brewery console</h1>
        <p className="lead">For floor staff and managers. Pick your brewery and enter the staff PIN.</p>
        <div className="field"><label htmlFor="br">Brewery</label>
          <select id="br" className="input" value={bid} onChange={(e) => setBid(e.target.value)}>
            {breweries.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.area}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="pin">Staff PIN</label>
          <input id="pin" className="input" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && unlock()} />
        </div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" onClick={unlock} disabled={busy || !pin}>{busy ? 'Checking…' : 'Open console'}</button>
        {staffOf && staffOf.length > 0 && <p className="muted">Unlocked already: {staffOf.map((s) => brewery(s)?.name).join(', ')}. <button className="linkbtn" onClick={() => setBid(staffOf[0])}>Open it</button></p>}
      </main></div>
    )
  }
  return <Tonight bid={bid} onSwitch={(b) => { setBid(b); localStorage.setItem('bp-console', b) }} staffOf={staffOf} />
}

function Tonight({ bid, staffOf, onSwitch }: { bid: string; staffOf: string[]; onSwitch: (b: string) => void }) {
  const { brewery, item, menu } = useApp()
  const b = brewery(bid)!
  const [now] = useState(() => new Date())
  const [sel, setSel] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [view, setView] = useState<'tonight' | 'upcoming'>('tonight')
  const { data, reload } = useLive(async () => {
    // Tonight plus every later day (seeded rows count as tonight, whatever day the seed ran).
    const day = today()
    const bk = await supabase.from('bookings').select('*').eq('brewery_id', bid).or(`booked_for.gte.${day},sample.eq.true`)
    if (bk.error) throw bk.error
    const all = (bk.data as Booking[]).sort((x, y) => x.booked_for.localeCompare(y.booked_for) || toMin(x.slot) - toMin(y.slot) || x.created_at.localeCompare(y.created_at))
    const bookings = all.filter((x) => x.sample || x.booked_for === day)
    const upcoming = all.filter((x) => !x.sample && x.booked_for > day)
    const ids = all.filter((x) => !x.sample).map((x) => x.id)
    const [lr, cr] = ids.length ? await Promise.all([
      supabase.from('order_lines').select('*').in('booking_id', ids).order('created_at'),
      supabase.from('table_calls').select('*').in('booking_id', ids).is('done_at', null).order('created_at'),
    ]) : [{ data: [] }, { data: [] }]
    return { bookings, upcoming, lines: (lr.data ?? []) as OrderLine[], calls: (cr.data ?? []) as TableCall[] }
  }, [{ table: 'bookings', filter: `brewery_id=eq.${bid}` }, { table: 'order_lines' }, { table: 'table_calls' }], [bid])

  const stats = useMemo(() => {
    if (!data) return null
    const active = data.bookings.filter((x) => x.status !== 'declined')
    const guests = active.reduce((s, x) => s + x.party_size, 0)
    const pre = data.lines.reduce((s, l) => s + (item(l.item_id)?.price ?? 0) * l.qty, 0)
    const returning = active.filter((x) => x.visits > 1).length
    const weights = Object.fromEntries(SCALES.map((k) => [k, active.reduce((s, x) => s + (x.taste_mix[k] ?? 0) * x.party_size, 0)])) as Record<Scale, number>
    const sum = SCALES.reduce((s, k) => s + weights[k], 0) || 1
    const mix = SCALES.map((k) => ({ k, pct: Math.round((weights[k] / sum) * 100) })).sort((a, c) => c.pct - a.pct)
    const lead = mix[0]?.k ?? 'fruity'
    const keep = menu.filter((m) => m.brewery_id === bid && m.kind === 'beer').sort((x, y) => y[lead] - x[lead])[0]
    return { active, guests, pre, returning, mix, keep }
  }, [data, item, menu, bid])

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key); setErr(null)
    try { await fn(); reload() } catch (e) { setErr((e as Error).message) } finally { setBusy(null) }
  }

  if (!data || !stats) return <div className="console"><aside /><main><Spinner /></main></div>
  const rows = view === 'tonight' ? data.bookings : data.upcoming
  const pending = data.upcoming.filter((x) => x.status === 'requested').length
  const dayLabel = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const selected = [...data.bookings, ...data.upcoming].find((x) => x.id === sel) ?? null
  const selLines = selected ? data.lines.filter((l) => l.booking_id === selected.id) : []

  return (
    <div className="console">
      <aside>
        <span className="logo" style={{ fontSize: '1.6rem' }}>Brew<span>Port</span> for breweries</span>
        <p className="muted" style={{ marginBottom: 18 }}>{b.name} · {b.area}</p>
        <div className="navs stack" style={{ gap: 4 }}>
          <button type="button" className={`navitem${view === 'tonight' ? ' on' : ''}`} aria-current={view === 'tonight' ? 'page' : undefined} onClick={() => { setView('tonight'); setSel(null) }}>Tonight</button>
          <button type="button" className={`navitem${view === 'upcoming' ? ' on' : ''}`} aria-current={view === 'upcoming' ? 'page' : undefined} onClick={() => { setView('upcoming'); setSel(null) }}>Upcoming{pending > 0 && <span className="callbadge">{pending} new</span>}</button>
        </div>
        {staffOf.length > 1 && <select className="input" style={{ marginTop: 16 }} value={bid} onChange={(e) => onSwitch(e.target.value)} aria-label="Switch brewery">{staffOf.map((s) => <option key={s} value={s}>{brewery(s)?.name}</option>)}</select>}
        <div style={{ marginTop: 'auto' }} className="stack">
          <Link to="/" className="muted" style={{ fontSize: '0.9rem' }}>Open the guest app</Link>
        </div>
      </aside>
      <main>
        <div className="between" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="stack" style={{ gap: 8 }}>
            <h1>Tonight, {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: '1.1rem' }}>Who's coming, what they've pre-ordered, and what they like.</p>
          </div>
          <span className="cstat seated"><span className="live-dot" style={{ background: 'var(--amber)' }} />Live</span>
        </div>

        <section className="kpis" aria-label="Tonight in numbers">
          <div><div className="k">Tables booked</div><div className="v">{stats.active.length}</div><div className="s">{stats.guests} guests</div></div>
          <div><div className="k">Pre-ordered</div><div className="v">{rupees(stats.pre)}</div><div className="s">From live tables, before arrival</div></div>
          <div><div className="k">Returning groups</div><div className="v">{stats.returning} of {stats.active.length}</div><div className="s">With a past stamp here</div></div>
          <div><div className="k">Group size</div><div className="v">{(stats.guests / Math.max(1, stats.active.length)).toFixed(1)}</div><div className="s">Average per booking</div></div>
        </section>

        {err && <p className="error" role="alert" style={{ color: 'var(--burgundy)', background: 'rgba(142,44,60,0.08)' }}>{err}</p>}

        <div className="cgrid">
          <section className="ctable" aria-label="Bookings and pre-orders">
            <h2 style={{ marginBottom: 12 }}>Bookings and pre-orders</h2>
            <table>
              <thead><tr><th>Time</th><th>Group</th><th>Size</th><th>Pre-order</th><th>Taste</th><th>Visits</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
              <tbody>
                {rows.map((x) => {
                  const lines = data.lines.filter((l) => l.booking_id === x.id)
                  const pre = x.sample ? x.preorder_note : lines.length ? Object.entries(lines.reduce<Record<string, number>>((a, l) => { const nm = item(l.item_id)?.name ?? '?'; a[nm] = (a[nm] ?? 0) + l.qty; return a }, {})).map(([nm, q]) => (q > 1 ? `${q} ${nm}` : nm)).slice(0, 3).join(', ') + (lines.length > 3 ? '…' : '') : null
                  const action = x.status === 'requested' ? ['confirmed', 'Confirm'] : x.status === 'confirmed' ? ['seated', 'Seat'] : x.status === 'seated' ? ['closed', 'Close'] : null
                  return (
                    <tr key={x.id} className={`${!x.sample ? 'clickable' : ''}${sel === x.id ? ' sel' : ''}`} onClick={() => !x.sample && setSel(x.id)}>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{view === 'upcoming' && <span style={{ display: 'block', fontWeight: 600, color: 'var(--ink-muted)', fontSize: '0.85rem' }}>{dayLabel(x.booked_for)}</span>}{x.slot.replace(' PM', '')}</td>
                      <td style={{ fontWeight: 600 }}>{!x.sample && <span className="live-dot" title="Booked on Brew Port" />}{x.group_name}{data.calls.filter((c) => c.booking_id === x.id).map((c) => <span key={c.id} className="callbadge">{c.reason === 'bill' ? 'Bill' : c.reason === 'water' ? 'Water' : 'Help'}</span>)}</td>
                      <td>{x.party_size}</td>
                      <td style={{ color: pre ? 'var(--ink)' : 'var(--ink-muted)' }}>{pre ?? 'None yet'}</td>
                      <td>{x.taste}</td>
                      <td>{ord(x.visits)}</td>
                      <td><span className={`cstat ${x.status}`}>{x.status === 'confirmed' && (x.sample ? x.preorder_note : lines.length) ? 'Pass ready' : x.status[0].toUpperCase() + x.status.slice(1)}</span></td>
                      <td onClick={(e) => e.stopPropagation()}>{action && <button className="btn btn-dark btn-small" disabled={!!busy} onClick={() => act(x.id, () => rpc('staff_set_booking', { p_booking: x.id, p_status: action[0] }))}>{busy === x.id ? '…' : action[1]}</button>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="empty" style={{ color: 'var(--ink-muted)' }}>{view === 'tonight' ? 'No bookings tonight yet.' : 'No bookings for the coming days yet.'}</p>}
          </section>

          <div className="stack-l">
            <AnimatePresence mode="wait">
              {selected ? (
                <motion.section key={selected.id} className="whitecard stack" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} aria-label="Table orders">
                  <div className="between"><h2>{selected.group_name}</h2><button className="linkbtn" style={{ color: 'var(--amber-ink)' }} onClick={() => setSel(null)}>Close</button></div>
                  <p style={{ color: 'var(--ink-muted)' }}>{selected.party_size} guests · {selected.seating} · {selected.occasion !== 'none' ? selected.occasion : 'no occasion'}</p>
                  {data.calls.filter((c) => c.booking_id === selected.id).map((c) => (
                    <div key={c.id} className="between" style={{ background: 'rgba(142,44,60,0.1)', borderRadius: 12, padding: '8px 12px' }}>
                      <strong style={{ color: 'var(--burgundy)' }}>{c.reason === 'bill' ? 'Bill requested' : c.reason === 'water' ? 'Water, please' : 'Needs help'} · {c.member_name}</strong>
                      <button className="btn btn-dark btn-small" disabled={!!busy} onClick={() => act(c.id, () => rpc('staff_clear_call', { p_call: c.id }))}>Done</button>
                    </div>
                  ))}
                  {(selected.taste_mix.allergies?.length ?? 0) > 0 && <p style={{ fontWeight: 700, color: 'var(--burgundy)' }}>Allergies at this table: {selected.taste_mix.allergies!.join(', ')}</p>}
                  {(selected.taste_mix.veg ?? 0) > 0 && <p style={{ color: 'var(--ink-muted)', fontSize: '0.92rem' }}>{selected.taste_mix.veg} vegetarian{selected.taste_mix.no_alcohol ? ` · ${selected.taste_mix.no_alcohol} not drinking` : ''}</p>}
                  {selLines.length === 0 && <p style={{ color: 'var(--ink-muted)' }}>No orders yet.</p>}
                  {selLines.map((l) => {
                    const nextS = l.status === 'sent' ? ['preparing', 'Start'] : l.status === 'preparing' ? ['served', 'Served'] : null
                    return (
                      <div key={l.id} className="item" style={{ borderColor: 'rgba(28,21,15,0.1)' }}>
                        <span className="nm">{l.qty > 1 ? `${l.qty} × ` : ''}{item(l.item_id)?.name}</span>
                        <span className="sub" style={{ color: 'var(--ink-muted)' }}>{l.member_name}{l.round ? ` · round ${l.round}` : ' · pre-order'}</span>
                        <span className="side">
                          {nextS ? <button className="btn btn-dark btn-small" disabled={!!busy || selected.status !== 'seated'} onClick={() => act(l.id, () => rpc('staff_set_line', { p_line: l.id, p_status: nextS[0] }))}>{nextS[1]}</button>
                            : <span className={`status s-${l.status}`} style={l.status === 'pre' ? { background: 'rgba(28,21,15,0.08)', color: 'var(--ink-muted)' } : undefined}>{l.status === 'pre' ? 'Waits for seating' : 'Served'}</span>}
                        </span>
                      </div>
                    )
                  })}
                  {selected.status === 'confirmed' && selLines.length > 0 && <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>Seat the table to send the pre-order to the bar.</p>}
                </motion.section>
              ) : (
                <motion.section key="mix" className="mix stack" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-label="Tonight's taste mix">
                  <h2>Tonight's taste mix</h2>
                  {stats.mix.map(({ k, pct }) => (
                    <div key={k} className="bar">
                      <div className="between"><span>{MIX_NAME[k]}</span><strong>{pct}%</strong></div>
                      <div className="track"><motion.div className="fill" style={{ background: 'var(--amber)' }} initial={{ scaleX: 0 }} animate={{ scaleX: pct / 100 }} transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }} /></div>
                    </div>
                  ))}
                  <p className="muted" style={{ marginTop: 6 }}>{MIX_NAME[stats.mix[0].k]} leads tonight.{stats.keep ? ` Keep the ${stats.keep.name} tap full.` : ''}</p>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>Tap a table with a red dot to see and serve its orders.</p>
                </motion.section>
              )}
            </AnimatePresence>
            <section className="whitecard stack">
              <h2>Guests see you first when it fits</h2>
              <p style={{ color: 'var(--ink-muted)' }}>Brew Port ranks {b.name} for crews whose taste cards match your taps. Group taste only: names stay private unless a guest joins your membership.</p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
