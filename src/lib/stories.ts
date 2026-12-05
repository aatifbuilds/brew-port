// DEV-only fake nights for design review: open #/n/story-<state> on the dev server.
// Nothing here touches the database, and production builds never call it (guarded by import.meta.env.DEV).
import type { LineShare, Booking, Member, MenuItem, Night, OrderLine, Profile, Stamp, TableCall, Vote } from './types'

export const STORY_STATES = ['invite', 'vote', 'vote-guest', 'closed', 'closed-guest', 'requested', 'confirmed', 'live', 'done', 'stamp'] as const
export type StoryState = typeof STORY_STATES[number]

export interface StoryData {
  night: Night | null; members: Member[]; votes: Vote[]; booking: Booking | null; lines: OrderLine[]
  crew: Profile[]; stamps: Stamp[]; calls: TableCall[]; shares: LineShare[]
}

const today = () => new Date().toISOString().slice(0, 10)
const at = (minsAgo: number) => new Date(Date.now() - minsAgo * 60000).toISOString()

export function storyPreview(state: string) {
  if (state !== 'invite') return undefined
  return { title: 'Friday at the brewery', host_name: 'Asha', members: 3, status: 'voting', night_date: today(), slot: '8:00 pm' }
}

export function storyData(state: string, uid: string | null, menu: MenuItem[]): StoryData {
  const empty: StoryData = { night: null, members: [], votes: [], booking: null, lines: [], crew: [], stamps: [], calls: [], shares: [] }
  if (state === 'invite') return empty
  const guest = state.endsWith('-guest')
  const host = guest ? 'someone-else' : (uid ?? 'me')
  const shortlist = ['copperline', 'saltmarsh', 'hopshed', 'northyard']
  const names = ['Asha', 'Neel', 'Priya', 'Kabir', 'Meera']
  const members: Member[] = names.map((name, i) => ({ id: `m${i}`, night_id: 'story', user_id: i === 0 ? uid : `u${i}`, name, demo: false }))
  const votes: Vote[] = [['m0', 'copperline'], ['m1', 'copperline'], ['m2', 'saltmarsh'], ['m3', 'copperline']].map(([m, b]) => ({ night_id: 'story', member_id: m, brewery_id: b }))
  const status: Night['status'] = state.startsWith('vote') ? 'voting' : state.startsWith('closed') ? 'closed' : state === 'requested' || state === 'confirmed' ? 'booked' : state === 'live' ? 'live' : 'done'
  const night: Night = {
    id: `story-${state}`, host, title: 'Friday at the brewery', night_date: today(), slot: '8:00 pm', party_size: 6,
    shortlist, deadline: new Date(Date.now() + 90 * 60000).toISOString(), status, winner: status === 'voting' ? null : 'copperline',
  }
  if (status === 'voting' || status === 'closed') return { ...empty, night, members, votes }

  const bStatus: Booking['status'] = state === 'requested' ? 'requested' : state === 'confirmed' ? 'confirmed' : state === 'live' ? 'seated' : 'closed'
  const booking: Booking = {
    id: 'a1b2c3d4-0000-4000-8000-000000000000', night_id: night.id, brewery_id: 'copperline', group_name: 'Asha', party_size: 6,
    booked_for: today(), slot: '8:00 pm', seating: 'indoor', occasion: 'none', taste: '', taste_mix: {}, visits: 0, preorder_note: null,
    status: bStatus, sample: false, created_at: at(60),
  }
  const items = menu.filter((i) => i.brewery_id === 'copperline')
  const beer = items.filter((i) => i.kind === 'beer'), food = items.filter((i) => i.kind === 'food')
  const pick = (arr: MenuItem[], i: number) => arr[i % Math.max(1, arr.length)]?.id ?? 'x'
  const lineStatus = (i: number): OrderLine['status'] => state === 'live' ? (['served', 'served', 'preparing', 'sent', 'pre'] as const)[i % 5] : state === 'done' || state === 'stamp' ? 'served' : 'pre'
  const raw: [number, MenuItem[], number, number][] = [[0, beer, 0, 2], [1, beer, 1, 1], [2, food, 0, 1], [3, beer, 2, 1], [0, food, 1, 1], [4, beer, 0, 1]]
  const lines: OrderLine[] = state === 'requested' ? [] : raw.map(([m, arr, k, qty], i) => ({
    id: `l${i}`, booking_id: booking.id, member_id: `m${m}`, member_name: names[m], item_id: pick(arr, k), qty, round: 1,
    status: lineStatus(i), created_at: at(50 - i), batch: `b${i}`,
  }))
  const calls: TableCall[] = state === 'live' ? [{ id: 'c1', booking_id: booking.id, member_name: 'Neel', reason: 'water', created_at: at(2), done_at: null }] : []
  return { ...empty, night, members, votes, booking, lines, calls }
}

// A sample taste card for screens that change when you have one (Discover, Brewery). DEV only.
export const STORY_PROFILE: Profile = { id: 'story', name: 'Asha', adult: true, fruity: 5, sour: 3, bitter: 2, roasty: 1, diet: 'nonveg', spice: 1, allergies: [], no_alcohol: false, taste_set: true }
