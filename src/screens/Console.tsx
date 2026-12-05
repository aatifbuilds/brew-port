import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'

function ConsoleLogo() {
  return <span className="clogo"><span className="logo">Pour<span>Port</span></span><span className="clogo-sub">for breweries</span></span>
}
import { CountUp, Meta } from '../components/craft'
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
  useEffect(() => { const t = document.title; document.title = 'PourPort for breweries · Staff'; return () => { document.title = t } }, [])
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: staffOf, reload: reloadStaff } = useLive(async () => {
    const { data } = await supabase.from('staff').select('brewery_id')
    return (data ?? []).map((r) => r.brewery_id as string)
  }, [], [uid], `staff:${uid}`)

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
      <div className="app csignin"><main className="screen">
        <header className="topbar"><ConsoleLogo /></header>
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
        <button className="btn btn-primary btn-block" onClick={unlock} disabled={busy || !pin}>{busy ? <><span className="spin" aria-hidden="true" />Checking…</> : 'Open console'}</button>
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
  }, [{ table: 'bookings', filter: `brewery_id=eq.${bid}` }, { table: 'order_lines' }, { table: 'table_calls' }], [bid], `console:${bid}`)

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

  // On a phone the orders panel sits under the table: bring it into view when a table is picked.
  useEffect(() => {
    if (!sel || !window.matchMedia('(max-width: 900px)').matches) return
    const t = window.setTimeout(() => document.querySelector('[aria-label="Table orders"]')?.scrollIntoView({ block: 'start' }), 260) // after the mix panel fades out
    return () => window.clearTimeout(t)
  }, [sel])

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key); setErr(null)
    try { await fn(); reload() } catch (e) { setErr((e as Error).message) } finally { setBusy(null) }
  }

  if (!data || !stats) return (
    <div className="console"><aside><ConsoleLogo /></aside>
      <main aria-busy="true" aria-label="Loading tonight"><div className="skeleton sk-h1" /><div className="skeleton sk-kpis" /><div className="skeleton sk-table" /></main>
    </div>
  )
  const rows = view === 'tonight' ? data.bookings : data.upcoming
  const pending = data.upcoming.filter((x) => x.status === 'requested').length
  const dayLabel = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const selected = [...data.bookings, ...data.upcoming].find((x) => x.id === sel) ?? null
  const selLines = selected ? data.lines.filter((l) => l.booking_id === selected.id) : []

  return (
    <div className="console">
      <aside>
        <ConsoleLogo />
        <p className="meta-line cbrew">{b.name} · {b.area}</p>
        <div className="navs">
          <button type="button" className={`navitem${view === 'tonight' ? ' on' : ''}`} aria-current={view === 'tonight' ? 'page' : undefined} onClick={() => { setView('tonight'); setSel(null) }}>Tonight</button>
          <button type="button" className={`navitem${view === 'upcoming' ? ' on' : ''}`} aria-current={view === 'upcoming' ? 'page' : undefined} onClick={() => { setView('upcoming'); setSel(null) }}>Upcoming{pending > 0 && <span className="callbadge">{pending} new</span>}</button>
        </div>
        {staffOf.length > 1 && <select className="input cswitch" value={bid} onChange={(e) => onSwitch(e.target.value)} aria-label="Switch brewery">{staffOf.map((s) => <option key={s} value={s}>{brewery(s)?.name}</option>)}</select>}
      </aside>
      <main>
        <div className="chead">
          <div className="stack-xs">
            <h1>Tonight, {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</h1>
            <p className="lead">Who's coming, what they've pre-ordered, and what they like.</p>
          </div>
          <span className="cstat seated live"><span className="live-dot" aria-hidden="true" />Live</span>
        </div>

        <section className="kpis" aria-label="Tonight in numbers">
          <div><div className="k">Tables booked</div><div className="v"><CountUp value={stats.active.length} /></div><div className="s">{stats.guests} guests</div></div>
          <div><div className="k">Pre-ordered</div><div className="v"><CountUp value={stats.pre} format={rupees} /></div><div className="s">From live tables, before arrival</div></div>
          <div><div className="k">Returning groups</div><div className="v">{stats.returning} of {stats.active.length}</div><div className="s">With a past stamp here</div></div>
          <div><div className="k">Group size</div><div className="v">{(stats.guests / Math.max(1, stats.active.length)).toFixed(1)}</div><div className="s">Average per booking</div></div>
        </section>

        {err && <p className="error" role="alert">{err}</p>}

        <div className="cgrid">
          <section className="ctable" aria-label="Bookings and pre-orders">
            <h2 className="h-sec">Bookings and pre-orders</h2>
            <table>
              <thead><tr><th>Time</th><th>Group</th><th>Pre-order</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
              <tbody>
                {rows.map((x) => {
                  const lines = data.lines.filter((l) => l.booking_id === x.id)
                  const pre = x.sample ? x.preorder_note : lines.length ? Object.entries(lines.reduce<Record<string, number>>((a, l) => { const nm = item(l.item_id)?.name ?? '?'; a[nm] = (a[nm] ?? 0) + l.qty; return a }, {})).map(([nm, q]) => (q > 1 ? `${q} ${nm}` : nm)).slice(0, 3).join(', ') + (lines.length > 3 ? '…' : '') : null
                  const action = x.status === 'requested' ? ['confirmed', 'Confirm'] : x.status === 'confirmed' ? ['seated', 'Seat'] : x.status === 'seated' ? ['closed', 'Close'] : null
                  return (
                    <tr key={x.id} className={`${!x.sample ? 'clickable' : ''}${sel === x.id ? ' sel' : ''}`} onClick={() => !x.sample && setSel(x.id)}>
                      <td className="c-time">{view === 'upcoming' && <span className="c-day">{dayLabel(x.booked_for)}</span>}{x.slot.replace(' PM', '')}</td>
                      <td className="c-group">
                        <span className="c-name">{!x.sample && <span className="live-dot" title="Booked on PourPort" />}{x.group_name}{data.calls.filter((c) => c.booking_id === x.id).map((c) => <span key={c.id} className="callbadge">{c.reason === 'bill' ? 'Bill' : c.reason === 'water' ? 'Water' : 'Help'}</span>)}</span>
                        <Meta parts={[`${x.party_size} guests`, `${ord(x.visits)} visit`, x.taste]} />
                      </td>
                      <td className={pre ? 'c-pre' : 'c-pre none'}>{pre ?? 'None yet'}</td>
                      <td className="c-stat"><span className={`cstat ${x.status}`}>{x.status === 'confirmed' && (x.sample ? x.preorder_note : lines.length) ? 'Pass ready' : x.status[0].toUpperCase() + x.status.slice(1)}</span></td>
                      <td className="c-act" onClick={(e) => e.stopPropagation()}>{action && <button className="btn btn-primary btn-small" disabled={!!busy} onClick={() => act(x.id, () => rpc('staff_set_booking', { p_booking: x.id, p_status: action[0] }))}>{busy === x.id ? <span className="spin" aria-label="Saving" /> : action[1]}</button>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="empty">{view === 'tonight' ? 'No bookings tonight yet.' : 'No bookings for the coming days yet.'}</p>}
          </section>

          <div className="stack-l">
            <AnimatePresence mode="wait">
              {selected ? (
                <motion.section key={selected.id} className="whitecard stack" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} aria-label="Table orders">
                  <div className="between"><h2 className="h-sec nm">{selected.group_name}</h2><button className="linkbtn" onClick={() => setSel(null)}>Close</button></div>
                  <p className="meta-line">{selected.party_size} guests · {selected.seating} · {selected.occasion !== 'none' ? selected.occasion : 'no occasion'}</p>
                  {data.calls.filter((c) => c.booking_id === selected.id).map((c) => (
                    <div key={c.id} className="call-row">
                      <strong>{c.reason === 'bill' ? 'Bill requested' : c.reason === 'water' ? 'Water, please' : 'Needs help'} · {c.member_name}</strong>
                      <button className="btn btn-danger btn-small" disabled={!!busy} onClick={() => act(c.id, () => rpc('staff_clear_call', { p_call: c.id }))}>Done</button>
                    </div>
                  ))}
                  {(selected.taste_mix.allergies?.length ?? 0) > 0 && <p className="allergy">Allergies at this table: {selected.taste_mix.allergies!.join(', ')}</p>}
                  {(selected.taste_mix.veg ?? 0) > 0 && <p className="meta-line">{selected.taste_mix.veg} vegetarian{selected.taste_mix.no_alcohol ? ` · ${selected.taste_mix.no_alcohol} not drinking` : ''}</p>}
                  {selLines.length === 0 && <p className="meta-line">No orders yet.</p>}
                  {selLines.map((l) => {
                    // Show the current status AND the next step as a verb: a one-word "Served" button read like a status.
                    const nextS = l.status === 'sent' ? ['preparing', 'Start preparing'] : l.status === 'preparing' ? ['served', 'Mark served'] : null
                    const label = { pre: 'Waits for seating', sent: 'New', preparing: 'Preparing', served: 'Served' }[l.status]
                    return (
                      <div key={l.id} className="item">
                        <span className="nm">{l.qty > 1 ? `${l.qty} × ` : ''}{item(l.item_id)?.name}</span>
                        <span className="sub">{l.member_name}{l.round ? ` · round ${l.round}` : ' · pre-order'}</span>
                        <span className="side">
                          <span className={`status s-${l.status}`}>{label}</span>
                          {nextS && <button className="btn btn-primary btn-small" disabled={!!busy || selected.status !== 'seated'} onClick={() => act(l.id, () => rpc('staff_set_line', { p_line: l.id, p_status: nextS[0] }))}>{nextS[1]}</button>}
                        </span>
                      </div>
                    )
                  })}
                  {selected.status === 'confirmed' && selLines.length > 0 && <p className="meta-line">Seat the table to send the pre-order to the bar.</p>}
                </motion.section>
              ) : (
                <motion.section key="mix" className="mix stack" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-label="Tonight's taste mix">
                  <h2 className="h-sec">Tonight's taste mix</h2>
                  {stats.mix.map(({ k, pct }) => (
                    <div key={k} className="bar">
                      <div className="between"><span>{MIX_NAME[k]}</span><strong>{pct}%</strong></div>
                      <div className="track"><motion.div className="fill" initial={{ scaleX: 0 }} animate={{ scaleX: pct / 100 }} transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }} /></div>
                    </div>
                  ))}
                  <p className="muted">{MIX_NAME[stats.mix[0].k]} leads tonight.{stats.keep ? ` Keep the ${stats.keep.name} tap full.` : ''}</p>
                  <p className="meta-line">Tap a table with a green dot to see and serve its orders.</p>
                </motion.section>
              )}
            </AnimatePresence>
            <section className="whitecard stack">
              <h2 className="h-sec">Guests see you first when it fits</h2>
              <p className="muted">PourPort ranks {b.name} for crews whose taste cards match your taps. Group taste only: names stay private unless a guest joins your membership.</p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
