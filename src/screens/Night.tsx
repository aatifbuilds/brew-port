import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar, InkStamp, Label, Spinner } from '../components/craft'
import { Screen, Sheet, TopBar } from '../components/Shell'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { allowed, breweryFit, recommend, rupees } from '../lib/reco'
import { rpc, supabase } from '../lib/supabase'
import type { Booking, Member, MenuItem, Night as NightT, OrderLine, Profile, Stamp, Vote } from '../lib/types'
import { ItemRow } from './Brewery'
import { fmtDate } from '../lib/format'

interface Data { night: NightT | null; members: Member[]; votes: Vote[]; booking: Booking | null; lines: OrderLine[]; crew: Profile[]; stamps: Stamp[] }

const shareUrl = (id: string) => `${window.location.origin}${window.location.pathname}#/n/${id}`
const STATUS_WORD: Record<OrderLine['status'], string> = { pre: 'Pre-order', sent: 'Sent to bar', preparing: 'Preparing', served: 'Served' }

export default function Night() {
  const { id = '' } = useParams()
  const { uid, profile, brewery, menu, item, toast } = useApp()
  const nav = useNavigate()
  const [preview, setPreview] = useState<{ title: string; host_name: string; members: number; status: string; night_date: string; slot: string } | null | undefined>(undefined)
  const [joining, setJoining] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const { data, reload, error: loadError } = useLive<Data>(async () => {
    const n = await supabase.from('nights').select('*').eq('id', id).maybeSingle()
    if (n.error) throw n.error
    if (!n.data) return { night: null, members: [], votes: [], booking: null, lines: [], crew: [], stamps: [] }
    const [m, v, b] = await Promise.all([
      supabase.from('night_members').select('*').eq('night_id', id).order('joined_at'),
      supabase.from('votes').select('*').eq('night_id', id),
      supabase.from('bookings').select('*').eq('night_id', id).maybeSingle(),
    ])
    const sub = m.error || v.error || b.error
    if (sub) throw sub
    const members = (m.data ?? []) as Member[]
    const ids = members.map((x) => x.user_id).filter(Boolean) as string[]
    const [p, l, s] = await Promise.all([
      ids.length ? supabase.from('profiles').select('*').in('id', ids) : Promise.resolve({ data: [] }),
      b.data ? supabase.from('order_lines').select('*').eq('booking_id', b.data.id).order('created_at') : Promise.resolve({ data: [] }),
      supabase.from('stamps').select('*').eq('night_id', id),
    ])
    return { night: n.data as NightT, members, votes: (v.data ?? []) as Vote[], booking: (b.data as Booking) ?? null, lines: (l.data ?? []) as OrderLine[], crew: (p.data ?? []) as Profile[], stamps: (s.data ?? []) as Stamp[] }
  }, [
    { table: 'nights', filter: `id=eq.${id}` },
    { table: 'night_members', filter: `night_id=eq.${id}` },
    { table: 'votes', filter: `night_id=eq.${id}` },
    { table: 'bookings', filter: `night_id=eq.${id}` },
    { table: 'order_lines' },
    { table: 'stamps' },
  ], [id])

  // Not a member yet: show who invited you, then join.
  useEffect(() => {
    if (data && !data.night) rpc<typeof preview[]>('night_preview', { p_night: id }).then((r) => setPreview((r as never[])[0] ?? null)).catch(() => setPreview(null))
  }, [data, id])

  async function join() {
    if (!profile) { nav(`/join?next=${encodeURIComponent(`/n/${id}`)}`); return }
    setJoining(true); setErr(null)
    try { await rpc('join_night', { p_night: id }); reload() } catch (e) { setErr((e as Error).message) } finally { setJoining(false) }
  }

  if (!data && loadError) return <Screen><TopBar /><h1>Couldn't load the night</h1><p className="error">{loadError}</p><button className="btn btn-primary" onClick={reload}>Try again</button></Screen>
  if (!data) return <Screen><TopBar /><Spinner /></Screen>

  if (!data.night) {
    if (preview === undefined) return <Screen><TopBar /><Spinner /></Screen>
    if (preview === null) return <Screen><TopBar /><h1>This night doesn't exist.</h1><p className="lead">The link may be cut off. Ask for it again on WhatsApp.</p><Link className="btn btn-ghost" to="/plan">Start your own night</Link></Screen>
    return (
      <Screen tabs={false}>
        <TopBar right="Opened from a link" />
        <h1>{preview.title}</h1>
        <p className="lead">{preview.host_name} invited you. {fmtDate(preview.night_date)} · {preview.slot} · {preview.members} in so far. Vote on the brewery: no app, no login, no phone number.</p>
        {preview.status !== 'voting' && <p className="panel">Voting has closed, but you can still join the table pass.</p>}
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" onClick={join} disabled={joining}>{joining ? 'Joining…' : profile ? `Join as ${profile.name}` : 'Join the vote'}</button>
      </Screen>
    )
  }

  const n = data.night
  const isHost = n.host === uid
  const me = data.members.find((m) => m.user_id === uid)
  const winner = brewery(n.winner)
  const title = <div className="stack" style={{ gap: 6 }}><h1>{n.title}</h1></div>

  return (
    <Screen>
      <TopBar right={n.status === 'live' ? 'At the table' : `${fmtDate(n.night_date)} · ${n.slot}`} />
      {title}
      {n.status === 'voting' && <Voting d={data} isHost={isHost} meId={me?.id} reload={reload} />}
      {n.status === 'closed' && winner && <Closed d={data} isHost={isHost} reload={reload} />}
      {(n.status === 'booked' || n.status === 'live' || n.status === 'done') && !data.booking && <p className="panel">Loading the table pass… <button className="linkbtn" onClick={reload}>Refresh</button></p>}
      {(n.status === 'booked' || n.status === 'live' || n.status === 'done') && winner && data.booking &&
        <TablePass d={data} me={me} isHost={isHost} winnerMenu={menu.filter((i) => i.brewery_id === winner.id)} item={item} toast={toast} reload={reload} />}
      <StampWatcher stamps={data.stamps} uid={uid} nightId={n.id} />
    </Screen>
  )
}

function Voting({ d, isHost, meId, reload }: { d: Data; isHost: boolean; meId?: string; reload: () => void }) {
  const { brewery, menu, toast } = useApp()
  const n = d.night!
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const counts = useMemo(() => Object.fromEntries(n.shortlist.map((b) => [b, d.votes.filter((v) => v.brewery_id === b).length])), [n, d.votes])
  const myVote = d.votes.find((v) => v.member_id === meId)?.brewery_id
  const max = Math.max(1, ...Object.values(counts))
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
  const voted = new Set(d.votes.map((v) => v.member_id))
  const pending = Math.max(0, n.party_size - d.members.length)
  const url = shareUrl(n.id)
  const [nowMs] = useState(() => Date.now())
  const past = new Date(n.deadline).getTime() < nowMs
  const deadline = past ? 'Host closes it' : `Closes ${new Date(n.deadline).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key); setErr(null)
    try { await fn(); reload() } catch (e) { setErr((e as Error).message) } finally { setBusy(null) }
  }
  async function share() {
    const text = `${n.title}: vote on where we go tonight. One tap, no app or login.`
    if (navigator.share) { try { await navigator.share({ title: n.title, text, url }); return } catch { /* cancelled */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener')
  }

  return <>
    <p className="lead" style={{ marginTop: -10 }}>{d.votes.length} of {Math.max(n.party_size, d.members.length)} voted · no app or login needed</p>
    <div className="avatars" aria-label="Crew">
      {d.members.map((m) => <Avatar key={m.id} name={m.name} voted={voted.has(m.id)} demo={m.demo} />)}
      {Array.from({ length: Math.min(pending, 8) }, (_, i) => <span key={i} className="avatar pending" aria-label="not joined yet">?</span>)}
    </div>

    <section className="panel" aria-label="Vote">
      <div className="between" style={{ marginBottom: 4 }}><h2>Where tonight?</h2><span className="muted" style={{ fontSize: '0.92rem' }}>{deadline}</span></div>
      {n.shortlist.map((bid) => {
        const b = brewery(bid)!
        const fit = breweryFit(b, menu, d.crew)
        const c = counts[bid] ?? 0
        return (
          <button key={bid} className={`vote${bid === top && c > 0 ? ' lead' : ''}`} disabled={!!busy}
            onClick={() => act('vote', () => rpc('cast_vote', { p_night: n.id, p_brewery: bid }))} aria-pressed={myVote === bid}>
            <div className="between">
              <span><span className="name">{b.name}</span> <span className="area">· {b.area}</span></span>
              <span className="mine-row">{myVote === bid && <span className="mine">Your vote</span>}<strong style={{ fontVariantNumeric: 'tabular-nums' }}>{c}</strong></span>
            </div>
            <div className="track"><motion.div className="fill" style={{ transformOrigin: 'left' }} initial={{ scaleX: 0 }} animate={{ scaleX: c / max }} transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }} /></div>
            <span className="why">{d.crew.length > 1 ? `Matches ${fit.fans} of ${fit.of} taste cards` : 'Fits your taste card'}{b.tonight ? ` · ${b.tonight.toLowerCase()}` : ''}</span>
          </button>
        )
      })}
      <p className="muted" style={{ fontSize: '0.88rem', marginTop: 6 }}>{myVote ? 'Tap another to change your vote.' : 'Tap a brewery to vote.'}</p>
    </section>

    {err && <p className="error" role="alert">{err}</p>}
    <div className="stack">
      <button className="btn btn-primary btn-block" onClick={share}>Share on WhatsApp</button>
      <button className="btn btn-ghost btn-block" onClick={() => navigator.clipboard.writeText(url).then(() => toast('Link copied'))}>Copy the link</button>
    </div>
    {isHost && <section className="paper stack">
      <h3>You're the host</h3>
      <p className="muted" style={{ fontSize: '0.95rem' }}>Close the vote when enough people are in. Ties go to the better taste match.</p>
      <button className="btn btn-dark btn-block" disabled={!!busy || d.votes.length === 0} onClick={() => act('close', () => rpc('close_vote', { p_night: n.id }))}>{busy === 'close' ? 'Closing…' : 'Close the vote'}</button>
      <button className="linkbtn" style={{ color: 'var(--ink-muted)', fontWeight: 600, fontSize: '0.88rem' }} disabled={!!busy} onClick={() => act('demo', () => rpc('demo_fill', { p_night: n.id }))}>Rehearsal only: add 4 sample votes</button>
    </section>}
  </>
}

function Closed({ d, isHost, reload }: { d: Data; isHost: boolean; reload: () => void }) {
  const { brewery } = useApp()
  const n = d.night!
  const b = brewery(n.winner)!
  const [seating, setSeating] = useState('indoor')
  const [occasion, setOccasion] = useState('none')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const host = d.members.find((m) => m.user_id === n.host)?.name ?? 'The host'
  const c = d.votes.filter((v) => v.brewery_id === b.id).length

  async function book() {
    setBusy(true); setErr(null)
    try { await rpc('request_booking', { p_night: n.id, p_seating: seating, p_occasion: occasion }); reload() } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return <>
    <motion.section className="panel row" style={{ gap: 16 }} initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
      <Label b={b} size={84} />
      <div className="grow stack" style={{ gap: 4 }}>
        <h2>{b.name}</h2>
        <p style={{ fontWeight: 600 }}>The crew's pick</p>
        <p className="muted" style={{ fontSize: '0.92rem' }}>{c} of {d.votes.length} votes · {b.area}</p>
      </div>
    </motion.section>
    {isHost ? <section className="paper stack-l">
      <h2>Book the table</h2>
      <p className="muted">{fmtDate(n.night_date)} at {n.slot}, for {Math.max(n.party_size, d.members.length)}. The brewery confirms it on their side.</p>
      <div className="field"><span className="flabel">Seating</span>
        <div className="seg" role="group" aria-label="Seating" style={{ background: 'var(--cream-2)', borderColor: 'transparent' }}>
          {[['indoor', 'Indoor'], ['outdoor', 'Outdoor'], ['screen', 'Near the screen']].map(([v, l]) => <button key={v} aria-pressed={seating === v} onClick={() => setSeating(v)} style={{ color: seating === v ? 'var(--cream)' : 'var(--ink-muted)', background: seating === v ? 'var(--ink)' : 'transparent' }}>{l}</button>)}
        </div>
      </div>
      <div className="field"><span className="flabel">Occasion</span>
        <div className="seg" role="group" aria-label="Occasion" style={{ background: 'var(--cream-2)', borderColor: 'transparent' }}>
          {[['none', 'Just us'], ['birthday', 'Birthday'], ['team', 'Team outing']].map(([v, l]) => <button key={v} aria-pressed={occasion === v} onClick={() => setOccasion(v)} style={{ color: occasion === v ? 'var(--cream)' : 'var(--ink-muted)', background: occasion === v ? 'var(--ink)' : 'transparent' }}>{l}</button>)}
        </div>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn btn-dark btn-block" disabled={busy} onClick={book}>{busy ? 'Requesting…' : 'Request the table'}</button>
    </section> : <p className="panel">{host} is booking the table. The table pass shows up here the moment it's requested.</p>}
  </>
}

function TablePass({ d, me, isHost, winnerMenu, item, toast, reload }: { d: Data; me?: Member; isHost: boolean; winnerMenu: MenuItem[]; item: (id: string) => MenuItem | undefined; toast: (m: string) => void; reload: () => void }) {
  const { brewery, profile } = useApp()
  const n = d.night!, bk = d.booking!
  const b = brewery(bk.brewery_id)!
  const [sheet, setSheet] = useState(false)
  const [busy, setBusy] = useState(false)
  const live = bk.status === 'seated'
  const closed = bk.status === 'closed' || n.status === 'done'
  const code = bk.id.slice(0, 6).toUpperCase()

  const tableBeers = d.lines.map((l) => item(l.item_id)).filter((i): i is MenuItem => !!i && i.kind === 'beer')
  const crewPicks = profile ? {
    beer: recommend(winnerMenu, profile, { kind: 'beer', crew: d.crew.length > 1 ? d.crew : undefined, n: 3 }),
    food: recommend(winnerMenu, profile, { kind: 'food', crew: d.crew.length > 1 ? d.crew : undefined, tableBeers, n: 4 }),
  } : { beer: [], food: [] }
  const canDrink = !!profile && profile.adult && !profile.no_alcohol

  async function add(i: MenuItem) {
    setBusy(true)
    try { await rpc('add_order', { p_booking: bk.id, p_item: i.id, p_qty: 1 }); toast(`${i.name} ${live ? 'sent to the bar' : 'added to the pass'}`); reload() }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  async function remove(l: OrderLine) {
    try { await rpc('remove_order', { p_line: l.id }); reload() } catch (e) { toast((e as Error).message) }
  }
  async function sameAgain() {
    // Repeat exactly my latest batch of drinks. Every order action carries one batch id,
    // so a repeat copies the last repeat, never the whole history.
    const mine = d.lines.filter((l) => l.member_id === me?.id && item(l.item_id)?.kind !== 'food')
    const newest = [...mine].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
    const again = newest ? mine.filter((l) => l.batch === newest.batch) : []
    if (!again.length) { toast('Order a drink first'); return }
    setBusy(true)
    try { const batch = crypto.randomUUID(); for (const l of again) await rpc('add_order', { p_booking: bk.id, p_item: l.item_id, p_qty: l.qty, p_batch: batch }); toast('Same again, sent to the bar'); reload() }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  async function forward() {
    const url = shareUrl(n.id)
    const text = `Table pass for ${b.name}, ${fmtDate(n.night_date)} ${n.slot}. Add what you'd like before we get there:`
    if (navigator.share) { try { await navigator.share({ title: n.title, text, url }); return } catch { /* cancelled */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener')
  }

  const summary = Object.entries(d.lines.reduce<Record<string, number>>((acc, l) => { const nm = item(l.item_id)?.name ?? 'Item'; acc[nm] = (acc[nm] ?? 0) + l.qty; return acc }, {}))
    .map(([nm, q]) => (q > 1 ? `${q} × ${nm}` : nm)).join(' · ')
  const byPerson = d.members.map((m) => {
    const lines = d.lines.filter((l) => l.member_id === m.id)
    return { m, lines, total: lines.reduce((s, l) => s + (item(l.item_id)?.price ?? 0) * l.qty, 0) }
  }).filter((x) => x.lines.length)
  const total = byPerson.reduce((s, x) => s + x.total, 0)
  const statusWord = { requested: 'Requested', confirmed: 'Confirmed', seated: 'Seated', closed: 'Closed', declined: 'Declined' }[bk.status]
  const cutoff = (() => { const [t, ap] = n.slot.split(' '); const [h, mm] = t.split(':').map(Number); const H = (h % 12) + (ap === 'PM' ? 12 : 0) - 1; return `${((H + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${H >= 12 ? 'PM' : 'AM'}` })()

  return <>
    <motion.section className="paper ticket" aria-label="Table pass" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
      <div className="t-top">
        <div className="between">
          <h2 style={{ fontSize: '2.2rem' }}>{b.name}</h2>
          <span className={`status ${bk.status === 'requested' ? 's-pre' : bk.status === 'confirmed' ? 's-preparing' : 's-served'}`} aria-live="polite">{statusWord}</span>
        </div>
        <dl className="meta">
          <div><dt>Date</dt><dd>{fmtDate(n.night_date)}</dd></div>
          <div><dt>Time</dt><dd>{n.slot}</dd></div>
          <div><dt>Table</dt><dd>For {bk.party_size}</dd></div>
        </dl>
      </div>
      <div className="perf" />
      <div className="t-bot stack" style={{ gap: 6 }}>
        <p className="muted" style={{ fontSize: '0.92rem' }}>{live ? 'On the table tonight' : 'Ready when you sit down'}</p>
        <p style={{ fontWeight: 600, fontSize: '1.05rem' }}>{summary || 'Nothing yet. Add the first round below.'}</p>
        <div className="between" style={{ marginTop: 6 }}>
          <p className="muted" style={{ fontSize: '0.88rem' }}>{live ? 'Order from your own phone' : closed ? 'Thanks for coming' : `Picked from everyone's taste cards · edit until ${cutoff}`}</p>
          <span className="code" aria-label={`Table code ${code}`}>{code}</span>
        </div>
      </div>
    </motion.section>

    {!closed && <div className="stack">
      <button className="btn btn-primary btn-block" disabled={busy} onClick={() => setSheet(true)}>{live ? 'Order a round' : 'Add a dish to the pass'}</button>
      {live ? <button className="btn btn-ghost btn-block" disabled={busy} onClick={sameAgain}>Same again for me</button>
        : <button className="btn btn-ghost btn-block" onClick={forward}>Forward to the group</button>}
      {!live && <p className="muted" style={{ fontSize: '0.9rem', textAlign: 'center' }}>Show the code {code} when you arrive. Staff seat the table and your pre-order goes to the bar.</p>}
    </div>}

    {d.lines.length > 0 && <section className="panel stack" aria-label="Orders">
      <div className="between"><h2>{live || closed ? 'The table' : 'The pre-order'}</h2><span className="muted" style={{ fontSize: '0.9rem' }}>{d.lines.length} item{d.lines.length === 1 ? '' : 's'}</span></div>
      <AnimatePresence initial={false}>
        {d.lines.map((l) => {
          const it = item(l.item_id)
          const mine = l.member_id === me?.id
          return (
            <motion.div key={l.id} className="item" layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }} style={{ overflow: 'hidden' }}>
              <span className="nm">{l.qty > 1 ? `${l.qty} × ` : ''}{it?.name}</span>
              <span className="sub">{mine ? 'You' : l.member_name}{l.round > 0 ? ` · round ${l.round}` : ''}</span>
              <span className="side">
                <span className={`status s-${l.status}`}>{STATUS_WORD[l.status]}</span>
                {(mine || isHost) && (l.status === 'pre' || l.status === 'sent') && <button className="linkbtn" style={{ padding: '0 4px', minHeight: 44, fontSize: '0.88rem' }} onClick={() => remove(l)}>Remove</button>}
              </span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </section>}

    {(live || closed) && byPerson.length > 0 && <section className="paper stack" aria-label="Bill">
      <div className="between"><h2>The bill</h2><span className="price" style={{ fontSize: '1.3rem' }}>{rupees(total)}</span></div>
      {byPerson.map(({ m, total: t }) => <div key={m.id} className="between"><span>{m.user_id && m.id === me?.id ? 'You' : m.name}</span><span className="price">{rupees(t)}</span></div>)}
      <p className="muted" style={{ fontSize: '0.88rem' }}>An estimate from what each person ordered. The brewery's bill is final. Pay at the counter.</p>
    </section>}

    {closed && <Link to="/passport" className="btn btn-primary btn-block">See your passport</Link>}

    <Sheet open={sheet} onClose={() => setSheet(false)} title={live ? 'Order a round' : 'Add to the pass'}>
      <p className="muted" style={{ marginBottom: 10 }}>{d.crew.length > 1 ? `For the table, from ${d.crew.length} taste cards` : 'For you, from your taste card'}</p>
      {canDrink && crewPicks.beer.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} onAdd={() => add(p.item)} />)}
      {crewPicks.food.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} onAdd={() => add(p.item)} />)}
      <h3 style={{ marginTop: 22 }}>Everything else</h3>
      {winnerMenu.filter((i) => !profile || allowed(i, profile)).filter((i) => ![...crewPicks.beer, ...crewPicks.food].some((p) => p.item.id === i.id))
        .map((i) => <ItemRow key={i.id} item={i} onAdd={() => add(i)} />)}
    </Sheet>
  </>
}

/* When a stamp lands for this brewery while you're on the night page, it thunks onto the screen. */
function StampWatcher({ stamps, uid, nightId }: { stamps: Stamp[]; uid: string | null; nightId: string }) {
  const { brewery } = useApp()
  const seen = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Stamp | null>(null)
  useEffect(() => {
    // Only a stamp for THIS night that wasn't there when the page opened counts as "just landed".
    const mine = stamps.filter((s) => s.user_id === uid && s.night_id === nightId)
    if (seen.current === null) { seen.current = new Set(mine.map((s) => s.id)); return }
    const nu = mine.find((s) => !seen.current!.has(s.id))
    mine.forEach((s) => seen.current!.add(s.id))
    if (nu) { setFresh(nu); if (navigator.vibrate) navigator.vibrate([30, 40, 60]) }
  }, [stamps, uid, nightId])
  const b = brewery(fresh?.brewery_id)
  return (
    <AnimatePresence>
      {fresh && b && (
        <motion.div className="scrim" style={{ display: 'grid', placeItems: 'center', zIndex: 110 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setFresh(null)}>
          <div className="paper stack" style={{ alignItems: 'center', textAlign: 'center', width: 'min(340px, 86vw)', padding: 28 }} onClick={(e) => e.stopPropagation()}>
            <InkStamp b={b} date={fresh.stamp_date} kind={fresh.kind} fresh size={170} />
            <h2>Stamp collected</h2>
            <p className="muted">{fresh.kind === 'first' ? `Your first visit to ${b.name}.` : `${b.name}, again.`} Your whole crew got one too.</p>
            <Link className="btn btn-dark btn-block" to="/passport">Open my passport</Link>
            <button className="linkbtn" onClick={() => setFresh(null)}>Back to the table</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
