import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Avatar, CountUp, InkStamp, Label, Meta } from '../components/craft'
import { Screen, Sheet, TopBar } from '../components/Shell'
import { QuickEntrySheet } from '../components/QuickEntry'
import { useApp } from '../lib/app'
import { useLive } from '../lib/live'
import { allowed, breweryFit, recommend, rupees, tasteMatch } from '../lib/reco'
import { SwipeDeck, type DeckCard } from '../components/SwipeDeck'
import { PassQR } from '../components/PassQR'
import { rpc, supabase } from '../lib/supabase'
import type { Booking, LineShare, Member, MenuItem, Night as NightT, OrderLine, Profile, Stamp, TableCall, Vote } from '../lib/types'
import { splitBill, splitEqually } from '../lib/bill'
import { ItemRow } from './Brewery'
import { fmtDate } from '../lib/format'
import { storyData, storyPreview } from '../lib/stories'

interface Data { night: NightT | null; members: Member[]; votes: Vote[]; booking: Booking | null; lines: OrderLine[]; crew: Profile[]; stamps: Stamp[]; calls: TableCall[]; shares: LineShare[] }

const shareUrl = (id: string) => `${window.location.origin}${window.location.pathname}#/n/${id}`
const STATUS_WORD: Record<OrderLine['status'], string> = { pre: 'Pre-order', sent: 'Sent to bar', preparing: 'Preparing', served: 'Served' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// DEV only: #/n/story-<state> shows a fake night for design review (no database writes).
const storyOf = (id: string) => (import.meta.env.DEV && id.startsWith('story-') ? id.slice(6) : null)

function NightSkeleton() {
  return (
    <Screen>
      <TopBar />
      <div className="stack" aria-busy="true" aria-label="Loading the night"><div className="skeleton sk-h1" /><div className="skeleton sk-line" /></div>
      <div className="skeleton sk-ticket" />
      <div className="skeleton sk-btn" />
    </Screen>
  )
}

export default function Night() {
  const { id = '' } = useParams()
  const { uid, profile, brewery, menu, item, toast } = useApp()
  const story = storyOf(id)
  const [preview, setPreview] = useState<{ title: string; host_name: string; members: number; status: string; night_date: string; slot: string } | null | undefined>(() => (import.meta.env.DEV && story ? storyPreview(story) : undefined))
  const [joining, setJoining] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [needName, setNeedName] = useState<(() => unknown) | null>(null)

  const { data, reload, error: loadError } = useLive<Data>(async () => {
    if (import.meta.env.DEV && story) return storyData(story, uid, menu)
    // A cut-off or mistyped WhatsApp link is "not found", not a database error.
    if (!UUID.test(id)) return { night: null, members: [], votes: [], booking: null, lines: [], crew: [], stamps: [], calls: [], shares: [] }
    const n = await supabase.from('nights').select('*').eq('id', id).maybeSingle()
    if (n.error) throw n.error
    if (!n.data) return { night: null, members: [], votes: [], booking: null, lines: [], crew: [], stamps: [], calls: [], shares: [] }
    const [m, v, b] = await Promise.all([
      supabase.from('night_members').select('*').eq('night_id', id).order('joined_at'),
      supabase.from('votes').select('*').eq('night_id', id),
      supabase.from('bookings').select('*').eq('night_id', id).maybeSingle(),
    ])
    const sub = m.error || v.error || b.error
    if (sub) throw sub
    const members = (m.data ?? []) as Member[]
    const ids = members.map((x) => x.user_id).filter(Boolean) as string[]
    const [p, l, s, c] = await Promise.all([
      ids.length ? supabase.from('profiles').select('*').in('id', ids) : Promise.resolve({ data: [] }),
      b.data ? supabase.from('order_lines').select('*').eq('booking_id', b.data.id).order('created_at') : Promise.resolve({ data: [] }),
      supabase.from('stamps').select('*').eq('night_id', id),
      b.data ? supabase.from('table_calls').select('*').eq('booking_id', b.data.id).is('done_at', null) : Promise.resolve({ data: [] }),
    ])
    const lineIds = ((l.data ?? []) as OrderLine[]).map((x) => x.id)
    const sh = lineIds.length ? await supabase.from('line_shares').select('*').in('line_id', lineIds) : { data: [] }
    return { night: n.data as NightT, members, votes: (v.data ?? []) as Vote[], booking: (b.data as Booking) ?? null, lines: (l.data ?? []) as OrderLine[], crew: (p.data ?? []) as Profile[], stamps: (s.data ?? []) as Stamp[], calls: (c.data ?? []) as TableCall[], shares: (sh.data ?? []) as LineShare[] }
  }, [
    { table: 'nights', filter: `id=eq.${id}` },
    { table: 'night_members', filter: `night_id=eq.${id}` },
    { table: 'votes', filter: `night_id=eq.${id}` },
    { table: 'bookings', filter: `night_id=eq.${id}` },
    { table: 'order_lines' },
    { table: 'stamps' },
    { table: 'table_calls' },
    { table: 'line_shares' },
  ], [id], import.meta.env.DEV && story ? undefined : `night:${id}:${uid}`)

  // Not a member yet: show who invited you, then join.
  useEffect(() => {
    if (data && !data.night && !story && UUID.test(id)) rpc<typeof preview[]>('night_preview', { p_night: id }).then((r) => setPreview((r as never[])[0] ?? null)).catch(() => setPreview(null))
  }, [data, id, story])

  // First-timers give a name in a sheet, then join straight away: no quiz, no second Join button.
  function join() {
    if (profile) doJoin(); else setNeedName(() => doJoin)
  }
  async function doJoin() {
    setJoining(true); setErr(null)
    try { await rpc('join_night', { p_night: id }); reload() } catch (e) { setErr((e as Error).message) } finally { setJoining(false) }
  }

  if (!data && loadError) return <Screen><TopBar /><h1>Couldn't load the night</h1><p className="lead">Check your connection and try again.</p><button className="btn btn-primary" onClick={reload}>Try again</button></Screen>
  if (!data) return <NightSkeleton />

  if (!data.night) {
    if (preview === null || (!story && !UUID.test(id))) return <Screen><TopBar /><h1>This night doesn't exist.</h1><p className="lead">The link may be cut off. Ask for it again on WhatsApp.</p><Link className="btn btn-ghost" to="/plan">Start your own night</Link></Screen>
    if (preview === undefined) return <NightSkeleton />
    if (preview.status === 'done') return <Screen tabs={false}><TopBar /><h1>{preview.title}</h1><p className="lead">This night has ended. {preview.host_name}'s crew has closed the table.</p><Link className="btn btn-primary btn-block" to="/plan">Start your own night</Link></Screen>
    return (
      <Screen tabs={false}>
        <TopBar />
        <h1>{preview.title}</h1>
        <p className="lead subline">{preview.host_name} invited you.</p>
        <dl className="invite-data">
          <div><dt>Date</dt><dd>{fmtDate(preview.night_date)}</dd></div>
          <div><dt>Time</dt><dd>{preview.slot}</dd></div>
          <div><dt>In so far</dt><dd>{preview.members}</dd></div>
        </dl>
        <p className="lead">Vote on the brewery: no app, no login, no phone number.</p>
        <p className="muted small">Your pass lives in this browser, so keep opening the link here.</p>
        {(preview.status === 'closed' || preview.status === 'booked') && <p className="panel">Voting has closed, but you can still join the table pass.</p>}
        {preview.status === 'live' && <p className="panel">The crew is at the table now. Join to order with them.</p>}
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" onClick={join} disabled={joining}>{joining ? 'Joining…' : profile ? `Join as ${profile.name}` : 'Join the vote'}</button>
        <QuickEntrySheet action={needName} onClose={() => setNeedName(null)} title="Join the vote" cta="Join the vote" />
      </Screen>
    )
  }

  const n = data.night
  const isHost = n.host === uid
  const me = data.members.find((m) => m.user_id === uid)
  const winner = brewery(n.winner)

  return (
    <Screen>
      <TopBar right={n.status === 'live' ? 'At the table' : `${fmtDate(n.night_date)} · ${n.slot}`} />
      <h1 className={n.status === 'booked' || n.status === 'live' || n.status === 'done' ? 'h1-sub' : undefined}>{n.title}</h1>
      {n.status === 'voting' && <Voting d={data} isHost={isHost} meId={me?.id} reload={reload} />}
      {n.status === 'closed' && winner && <Closed d={data} isHost={isHost} reload={reload} />}
      {(n.status === 'booked' || n.status === 'live' || n.status === 'done') && !data.booking && <p className="panel">Loading the table pass… <button className="linkbtn" onClick={reload}>Refresh</button></p>}
      {(n.status === 'booked' || n.status === 'live' || n.status === 'done') && winner && data.booking &&
        <TablePass d={data} me={me} isHost={isHost} winnerMenu={menu.filter((i) => i.brewery_id === winner.id)} item={item} toast={toast} reload={reload} />}
      <StampWatcher stamps={data.stamps} uid={uid} nightId={n.id} demo={import.meta.env.DEV && story === 'stamp' ? { id: 'story', user_id: uid ?? '', brewery_id: 'copperline', stamp_date: n.night_date, kind: 'first', night_id: n.id, created_at: '' } : undefined} />
    </Screen>
  )
}

function Voting({ d, isHost, meId, reload }: { d: Data; isHost: boolean; meId?: string; reload: () => void }) {
  const [params] = useSearchParams()
  const rehearse = params.has('rehearse')
  const { brewery, menu, toast, profile } = useApp()
  const n = d.night!
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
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
    <p className="lead subline"><CountUp value={d.votes.length} /> of {Math.max(n.party_size, d.members.length)} voted</p>
    <div className="avatars" aria-label="Crew">
      {d.members.map((m) => <Avatar key={m.id} name={m.name} voted={voted.has(m.id)} demo={m.demo} />)}
      {Array.from({ length: Math.min(pending, 8) }, (_, i) => <span key={i} className="avatar pending" aria-label="not joined yet">?</span>)}
    </div>

    <section className="panel" aria-label="Vote">
      <div className="stack" style={{ gap: 2, marginBottom: 4 }}><h2 className="h-sec">Where tonight?</h2><span className="code muted">{deadline}</span></div>
      {n.shortlist.map((bid) => {
        const b = brewery(bid)!
        const fit = breweryFit(b, menu, d.crew)
        const c = counts[bid] ?? 0
        return (
          <button key={bid} className={`vote${bid === top && c > 0 ? ' lead' : ''}`} disabled={!!busy}
            onClick={() => act('vote', () => rpc('cast_vote', { p_night: n.id, p_brewery: bid }))} aria-pressed={myVote === bid}>
            <div className="vote-top">
              <span className="grow"><span className="name">{b.name}</span><span className="area">{b.area}</span></span>
              {myVote === bid && <span className="mine"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>You</span>}
              <strong className="vote-count"><CountUp value={c} /></strong>
            </div>
            <div className="track"><motion.div className="fill" style={{ transformOrigin: 'left' }} initial={{ scaleX: 0 }} animate={{ scaleX: c / max }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} /></div>
            <span className="why">{[fit.of > 1 ? `Suits ${fit.fans} of ${fit.of} taste cards` : fit.of === 1 && fit.fans ? 'Suits your taste card' : null, b.tonight?.toLowerCase()].filter(Boolean).join(' · ') || b.area}</span>
          </button>
        )
      })}
      <p className="muted small" style={{ marginTop: 6 }}>{myVote ? `Vote counted. Tap another to change it. ${isHost ? 'Close the vote when the crew is in.' : 'The host closes the vote.'}` : 'Tap a brewery to vote.'}</p>
    </section>
    {myVote && profile && !profile.taste_set && <Link to={`/join?next=${encodeURIComponent(`/n/${n.id}`)}`} className="panel card-link stack-xs">
      <strong>Get picks that fit you</strong><span className="muted small">Optional: a few quick taste cards, and the table pass suggests what you'd like.</span>
    </Link>}

    {err && <p className="error" role="alert">{err}</p>}
    <div className="stack">
      <button className="btn btn-primary btn-block" onClick={share}>Share on WhatsApp</button>
      <button className="btn btn-ghost btn-block" onClick={() => navigator.clipboard.writeText(url).then(() => toast('Link copied'), () => toast(`Couldn't copy. Press and hold to copy: ${url}`))}>Copy the link</button>
    </div>
    {isHost && <section className="panel stack">
      <h3>You're the host</h3>
      <p className="muted">Close the vote when enough people are in. Ties go to the better taste match.</p>
      {!confirmClose
        ? <button className="btn btn-primary btn-block" disabled={!!busy || d.votes.length === 0}
            onClick={() => (d.votes.length < Math.max(n.party_size, d.members.length) ? setConfirmClose(true) : act('close', () => rpc('close_vote', { p_night: n.id })))}>{busy === 'close' ? 'Closing…' : 'Close the vote'}</button>
        : <div className="stack danger-box" role="alertdialog" aria-label="Close the vote early?">
            <p>Only {d.votes.length} of {Math.max(n.party_size, d.members.length)} voted. Once it's closed, nobody else can vote.</p>
            <button className="btn btn-primary btn-block" disabled={!!busy} onClick={() => { setConfirmClose(false); act('close', () => rpc('close_vote', { p_night: n.id })) }}>Close anyway</button>
            <button className="btn btn-ghost btn-block" onClick={() => setConfirmClose(false)} autoFocus>Wait for the crew</button>
          </div>}
      {rehearse && <button className="linkbtn quiet" disabled={!!busy} onClick={() => act('demo', () => rpc('demo_fill', { p_night: n.id }))}>Rehearsal: add 4 practice votes</button>}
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
    <motion.section className="on-lime winner" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
      <Label b={b} size={72} />
      <div className="stack" style={{ gap: 4, minWidth: 0 }}>
        <p style={{ fontWeight: 600 }}>The crew's pick</p>
        <h2>{b.name}</h2>
        <p className="muted small">{c} of {d.votes.length} votes · {b.area}</p>
      </div>
    </motion.section>
    {isHost ? <section className="panel stack-l">
      <h2 className="h-sec">Book the table</h2>
      <p className="muted">{fmtDate(n.night_date)} at {n.slot}, for {Math.max(n.party_size, d.members.length)}. The brewery confirms it on their side.</p>
      <div className="field"><span className="flabel">Seating</span>
        <div className="seatgrid" role="group" aria-label="Seating">
          {[['indoor', 'Indoor', 'Talk over beers'], ['outdoor', 'Outdoor', 'Open air'], ['screen', 'Near the screen', 'Best for a match']].map(([v, l, s]) => (
            <button key={v} className="seatcard" aria-pressed={seating === v} onClick={() => setSeating(v)}><strong>{l}</strong><span>{s}</span></button>
          ))}
        </div>
      </div>
      <div className="field"><span className="flabel">Occasion</span>
        <div className="seg" role="group" aria-label="Occasion">
          {[['none', 'Just us'], ['birthday', 'Birthday'], ['team', 'Team outing']].map(([v, l]) => <button key={v} aria-pressed={occasion === v} onClick={() => setOccasion(v)}>{l}</button>)}
        </div>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn btn-primary btn-block" disabled={busy} onClick={book}>{busy ? 'Requesting…' : 'Request the table'}</button>
    </section> : <p className="panel">{host} is booking the table. The table pass shows up here the moment it's requested.</p>}
  </>
}

function TablePass({ d, me, isHost, winnerMenu, item, toast, reload }: { d: Data; me?: Member; isHost: boolean; winnerMenu: MenuItem[]; item: (id: string) => MenuItem | undefined; toast: (m: string) => void; reload: () => void }) {
  const { brewery, profile } = useApp()
  const n = d.night!, bk = d.booking!
  const b = brewery(bk.brewery_id)!
  const [sheet, setSheet] = useState(false)
  const [busy, setBusy] = useState(false)
  // Optimistic +1/−1 per item so the stepper answers instantly; cleared when fresh lines arrive.
  const [delta, setDelta] = useState<Record<string, number>>({})
  const [seenLines, setSeenLines] = useState(d.lines)
  if (seenLines !== d.lines) { setSeenLines(d.lines); setDelta({}) }
  const live = bk.status === 'seated'
  const closed = bk.status === 'closed' || n.status === 'done'
  const code = bk.id.slice(0, 6).toUpperCase()

  const tableBeers = d.lines.map((l) => item(l.item_id)).filter((i): i is MenuItem => !!i && i.kind === 'beer')
  const crewPicks = profile ? {
    beer: recommend(winnerMenu, profile, { kind: 'beer', crew: d.crew.length > 1 ? d.crew : undefined, n: 3 }),
    food: recommend(winnerMenu, profile, { kind: 'food', crew: d.crew.length > 1 ? d.crew : undefined, tableBeers, n: 4 }),
  } : { beer: [], food: [] }
  const canDrink = !!profile && profile.adult && !profile.no_alcohol
  const [deck, setDeck] = useState(false)
  // Drinkers get beers ranked by taste; people who don't drink get the zero-proof drinks and food picked for them.
  const deckCards: DeckCard[] = !profile ? [] : canDrink
    ? recommend(winnerMenu, profile, { kind: 'beer', crew: d.crew.length > 1 ? d.crew : undefined, n: 8 }).map((p) => ({ item: p.item, reason: p.reason, match: Math.max(0, tasteMatch(p.item, profile)) }))
    : [
      ...winnerMenu.filter((i) => i.kind === 'soft').map((i) => ({ item: i, reason: '', match: null })),
      ...recommend(winnerMenu, profile, { kind: 'food', n: 3 }).map((p) => ({ item: p.item, reason: p.reason, match: null })),
    ]

  const mineOf = (itemId: string) => d.lines.filter((l) => l.member_id === me?.id && l.item_id === itemId)
  const countOf = (itemId: string) => Math.max(0, mineOf(itemId).reduce((s, l) => s + l.qty, 0) + (delta[itemId] ?? 0))
  const removable = (itemId: string) => mineOf(itemId).filter((l) => l.status === 'pre' || l.status === 'sent').sort((a, b) => b.created_at.localeCompare(a.created_at))[0]

  async function add(i: MenuItem) {
    const first = countOf(i.id) === 0
    setBusy(true); setDelta((x) => ({ ...x, [i.id]: (x[i.id] ?? 0) + 1 }))
    try { await rpc('add_order', { p_booking: bk.id, p_item: i.id, p_qty: 1 }); if (first && !sheet && !deck) toast(`${i.name} ${live ? 'sent to the bar' : 'added to the pass'}`); reload() }
    catch (e) { setDelta((x) => ({ ...x, [i.id]: (x[i.id] ?? 0) - 1 })); toast((e as Error).message) } finally { setBusy(false) }
  }
  async function removeOne(itemId: string) {
    const l = removable(itemId)
    if (!l) { toast('That one is already with the kitchen'); return }
    setBusy(true); setDelta((x) => ({ ...x, [itemId]: (x[itemId] ?? 0) - l.qty }))
    try { await rpc('remove_order', { p_line: l.id }); reload() }
    catch (e) { setDelta((x) => ({ ...x, [itemId]: (x[itemId] ?? 0) + l.qty })); toast((e as Error).message) } finally { setBusy(false) }
  }
  async function remove(l: OrderLine) {
    setBusy(true)
    try { await rpc('remove_order', { p_line: l.id }); reload() } catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  const openCall = (reason: string) => d.calls.find((c) => c.reason === reason)
  async function call(reason: 'water' | 'help' | 'bill') {
    setBusy(true)
    try { await rpc('call_staff', { p_booking: bk.id, p_reason: reason }); toast(reason === 'bill' ? 'Bill requested. Staff are on their way.' : 'Staff are on their way.'); reload() }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  const rowProps = (i: MenuItem) => ({ onAdd: () => add(i), count: countOf(i.id), onRemove: removable(i.id) ? () => removeOne(i.id) : undefined, busy })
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
    .map(([nm, q]) => (q > 1 ? `${q} × ${nm}` : nm))
  const bill = splitBill(d.lines, d.members, d.shares, (id) => item(id)?.price ?? 0)
  const [splitMode, setSplitMode] = useState<'items' | 'equal'>(() => (localStorage.getItem('pp-split') === 'equal' ? 'equal' : 'items'))
  const pickSplit = (m: 'items' | 'equal') => { setSplitMode(m); localStorage.setItem('pp-split', m) }
  const billRows = splitMode === 'equal' ? splitEqually(bill.total, d.members).map((x) => ({ ...x, items: [] as typeof bill.people[number]['items'] })) : bill.people
  const [openMine, setOpenMine] = useState(false)
  const sharersOf = (lineIds: string[]) => [...new Set(d.shares.filter((s) => lineIds.includes(s.line_id)).map((s) => s.member_id))]
  async function toggleShare(lines: OrderLine[], on: boolean) {
    setBusy(true)
    try { for (const l of lines) await rpc('share_line', { p_line: l.id, p_on: on }); reload() }
    catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  // One row per person, item and status: "2 × Paneer tikka · You · Pre-order".
  const groups = Object.values(d.lines.reduce<Record<string, { key: string; item_id: string; member_id: string | null; member_name: string; status: OrderLine['status']; qty: number; lines: OrderLine[] }>>((acc, l) => {
    const key = `${l.member_id}|${l.item_id}|${l.status}`
    acc[key] ??= { key, item_id: l.item_id, member_id: l.member_id, member_name: l.member_name, status: l.status, qty: 0, lines: [] }
    acc[key].qty += l.qty; acc[key].lines.push(l)
    return acc
  }, {}))
  const statusWord = { requested: 'Requested', confirmed: 'Confirmed', seated: 'Seated', closed: 'Closed', declined: 'Declined' }[bk.status]

  return <>
    <section className="ticket" aria-label="Table pass">
      <div className="t-top">
        <div className="t-head">
          <h2>{b.name}</h2>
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
        <p className="muted small">{bk.status === 'closed' ? 'Table closed' : live ? 'On the table tonight' : 'Ready when you sit down'}</p>
        {summary.length ? <Meta parts={summary} className="t-sum" /> : <p className="t-sum">{live ? 'Nothing yet. Tap Order a round below.' : 'Nothing yet. Add the first round below.'}</p>}
        <div className="t-foot">
          <p className="muted small">{live ? 'Order from your own phone' : closed ? 'Thanks for coming' : "Picked from everyone's taste cards · change it until you sit down"}</p>
          {bk.status === 'requested' ? <span className="muted small">Code after confirming</span> : <span className="code" aria-label={`Table code ${code}`}>{code}</span>}
        </div>
      </div>
    </section>

    {me && (bk.status === 'confirmed' || bk.status === 'seated') && (() => {
      const mine = d.lines.filter((l) => l.member_id === me.id)
      const list = (kinds: string[]) => Object.entries(mine.reduce<Record<string, number>>((acc, l) => { const it = item(l.item_id); if (it && kinds.includes(it.kind)) acc[it.name] = (acc[it.name] ?? 0) + l.qty; return acc }, {}))
        .map(([nm, q]) => (q > 1 ? `${q} × ${nm}` : nm)).join(', ')
      const seat = Math.max(1, d.members.findIndex((m) => m.id === me.id) + 1)
      const day = new Date(n.night_date + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).toUpperCase()
      return <PassQR value={`pourport:${bk.id}:${me.id}`} name={me.name} seat={seat} of={Math.max(bk.party_size, d.members.length)}
        drinks={list(['beer', 'soft'])} food={list(['food'])} total={mine.reduce((s, l) => s + (item(l.item_id)?.price ?? 0) * l.qty, 0)} date={`${day} · ${n.slot.toUpperCase()}`} />
    })()}

    {!closed && <div className="stack">
      {deckCards.length > 0 && <button className="btn btn-primary btn-block pick-round" onClick={() => setDeck(true)}>
        {live ? 'Swipe a round' : 'Pick the first round'}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>}
      <button className={`btn ${deckCards.length > 0 ? 'btn-ghost' : 'btn-primary'} btn-block`} disabled={busy} onClick={() => setSheet(true)}>{live ? 'Order a round' : 'Add a dish to the pass'}</button>
      {live ? <button className="btn btn-ghost btn-block" disabled={busy} onClick={sameAgain}>Same again for me</button>
        : <button className="btn btn-ghost btn-block" onClick={forward}>Forward to the group</button>}
      {live && <div className="calls" role="group" aria-label="Call staff">
        {([['water', 'Water', 'Water coming'], ['help', 'Call staff', 'Staff coming'], ['bill', 'Bring the bill', 'Bill on its way']] as const).map(([r, label, waiting]) => {
          const open = openCall(r)
          return <button key={r} className={`btn btn-small ${open ? 'btn-primary' : 'btn-ghost'}`} disabled={busy || !!open} onClick={() => call(r)} aria-pressed={!!open}>{open ? waiting : label}</button>
        })}
      </div>}
      {!live && <p className="hint">{bk.status === 'requested' ? `Waiting for ${b.name} to confirm. This page updates by itself.` : `Show the code ${code} when you arrive. Staff seat the table and your pre-order goes to the bar.`}</p>}
    </div>}

    {d.lines.length > 0 && <section className="panel stack" aria-label="Orders">
      <div className="between"><h2 className="h-sec">{live || closed ? 'The table' : 'The pre-order'}</h2><span className="muted small">{d.lines.length} item{d.lines.length === 1 ? '' : 's'}</span></div>
      <AnimatePresence initial={false}>
        {groups.map((g) => {
          const it = item(g.item_id)
          const mine = g.member_id === me?.id
          const newest = g.lines[g.lines.length - 1]
          return (
            <motion.div key={g.key} className="item" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, height: 'auto' }} exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} style={{ overflow: 'hidden' }}>
              <span className="nm">{g.qty > 1 ? `${g.qty} × ` : ''}{it?.name}</span>
              <span className="sub">{mine ? 'You' : g.member_name}{(() => { const ids = sharersOf(g.lines.map((l) => l.id)); return ids.length ? ` · shared with ${ids.map((id) => (id === me?.id ? 'you' : d.members.find((x) => x.id === id)?.name ?? 'a friend')).join(', ')}` : '' })()}</span>
              <span className="side">
                {g.status !== 'pre' && <span className={`status s-${g.status}`}>{STATUS_WORD[g.status]}</span>}
                {!mine && me && (() => { const had = g.lines.every((l) => d.shares.some((s) => s.line_id === l.id && s.member_id === me.id)); return <button className={`chip share-chip`} aria-pressed={had} disabled={busy} onClick={() => toggleShare(g.lines, !had)}>{had ? 'You had some' : 'I had some'}</button> })()}
                {(mine || isHost) && (g.status === 'pre' || g.status === 'sent') && <button className="linkbtn small" disabled={busy} onClick={() => remove(newest)}>{g.qty > 1 ? 'Remove one' : 'Remove'}</button>}
              </span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </section>}

    {(live || closed) && d.lines.length > 0 && <section className="panel stack" aria-label="Bill" style={{ gap: 0 }}>
      <div className="between" style={{ paddingBottom: 10 }}><h2 className="h-sec">The bill</h2><span className="bill-total"><CountUp value={bill.total} format={rupees} /></span></div>
      <div className="seg" role="group" aria-label="How to split" style={{ marginBottom: 10 }}>
        <button aria-pressed={splitMode === 'items'} onClick={() => pickSplit('items')}>By what you had</button>
        <button aria-pressed={splitMode === 'equal'} onClick={() => pickSplit('equal')}>Split equally</button>
      </div>
      {bill.total === 0 && <p className="muted">Nothing served yet. The bill fills in as the kitchen serves.</p>}
      {bill.total > 0 && billRows.map(({ member: m, total: t, items }) => {
        const isMe = !!m.user_id && m.id === me?.id
        return <div key={m.id}>
          <button type="button" className={`bill-row${isMe ? ' me' : ''}`} disabled={!isMe || splitMode === 'equal'} aria-expanded={isMe && splitMode === 'items' ? openMine : undefined} onClick={() => setOpenMine(!openMine)}>
            <span>{isMe ? 'You' : m.name}{isMe && splitMode === 'items' ? <span className="muted small"> · {openMine ? 'hide' : 'see'} items</span> : null}</span><span className="price"><CountUp value={t} format={rupees} /></span>
          </button>
          {isMe && openMine && splitMode === 'items' && <ul className="bill-items">{items.map((x) => <li key={x.line_id}><span>{x.qty > 1 ? `${x.qty} × ` : ''}{item(x.item_id)?.name}{x.sharedWith > 1 ? ` (split ${x.sharedWith} ways)` : ''}</span><span>{rupees(Math.round(x.share))}</span></li>)}</ul>}
        </div>
      })}
      {bill.pending > 0 && <p className="muted small" style={{ paddingTop: 8 }}>{bill.pending} item{bill.pending === 1 ? '' : 's'} still on the way, not counted yet.</p>}
      <p className="muted small" style={{ paddingTop: 10 }}>{splitMode === 'equal' ? 'Everyone pays the same. ' : 'Tap "I had some" on a shared dish to split it. '}An estimate from served items. The brewery's bill is final. Pay at the counter.</p>
    </section>}

    {closed && <Link to="/passport" className="btn btn-primary btn-block">See your passport</Link>}

    {deck && <SwipeDeck cards={deckCards} brewery={b.name} title={live ? 'Next round' : 'First round'} onAdd={add} onClose={() => setDeck(false)} />}

    <Sheet open={sheet} onClose={() => setSheet(false)} title={live ? 'Order a round' : 'Add to the pass'}>
      <p className="muted" style={{ marginBottom: 10 }}>{d.crew.length > 1 ? `For the table, from ${d.crew.length} taste cards` : 'For you, from your taste card'}</p>
      {canDrink && crewPicks.beer.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} {...rowProps(p.item)} />)}
      {crewPicks.food.map((p) => <ItemRow key={p.item.id} item={p.item} why={p.reason} {...rowProps(p.item)} />)}
      <h3 className="more">Everything else</h3>
      {winnerMenu.filter((i) => !profile || allowed(i, profile)).filter((i) => ![...crewPicks.beer, ...crewPicks.food].some((p) => p.item.id === i.id))
        .map((i) => <ItemRow key={i.id} item={i} {...rowProps(i)} />)}
    </Sheet>
  </>
}

/* When a stamp lands for this brewery while you're on the night page, it thunks onto the screen. */
function StampWatcher({ stamps, uid, nightId, demo }: { stamps: Stamp[]; uid: string | null; nightId: string; demo?: Stamp }) {
  const { brewery } = useApp()
  const seen = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Stamp | null>(null)
  const demoId = demo?.id
  const demoRef = useRef(demo)
  useEffect(() => { if (!demoId) return; const t = window.setTimeout(() => setFresh(demoRef.current ?? null), 500); return () => window.clearTimeout(t) }, [demoId])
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
          <div className="panel stamp-card" onClick={(e) => e.stopPropagation()}>
            <InkStamp b={b} date={fresh.stamp_date} kind={fresh.kind} fresh size={170} />
            <h2>Stamp collected</h2>
            <p className="muted">{fresh.kind === 'first' ? `Your first visit to ${b.name}.` : `${b.name}, again.`} Your whole crew got one too.</p>
            <Link className="btn btn-primary btn-block" to="/passport">Open my passport</Link>
            <button className="linkbtn" onClick={() => setFresh(null)}>Back to the table</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
