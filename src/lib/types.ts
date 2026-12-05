export type Diet = 'veg' | 'egg' | 'nonveg'
export type Scale = 'fruity' | 'sour' | 'bitter' | 'roasty'
export const SCALES: Scale[] = ['fruity', 'sour', 'bitter', 'roasty']

export interface Brand { bg: string; ink: string; accent: string; motif: 'rays' | 'waves' | 'hops' | 'grid' | 'peaks' | 'dots'; mark: string }

export interface Brewery {
  id: string; name: string; area: string; tagline: string; vibe: string[]
  price_band: number; hours: string; tonight: string | null; brand: Brand; cutoff_minutes: number; sort: number
}

export interface MenuItem {
  id: string; brewery_id: string; name: string; kind: 'beer' | 'food' | 'soft'
  style: string | null; abv: number | null; note: string
  fruity: number; sour: number; bitter: number; roasty: number
  diet: Diet; spice: number; allergens: string[]; price: number; signature: boolean; pairs_with: string[]; sort: number
}

export interface Profile {
  id: string; name: string; adult: boolean
  fruity: number; sour: number; bitter: number; roasty: number
  diet: Diet; spice: number; allergies: string[]; no_alcohol: boolean
  /** false = joined with just a name; beer taste unknown. */
  taste_set: boolean
}

export interface Night {
  id: string; host: string; title: string; night_date: string; slot: string; party_size: number
  shortlist: string[]; deadline: string; status: 'voting' | 'closed' | 'booked' | 'live' | 'done'; winner: string | null
}
export interface Member { id: string; night_id: string; user_id: string | null; name: string; demo: boolean }
export interface Vote { night_id: string; member_id: string; brewery_id: string }

export interface Booking {
  id: string; night_id: string | null; brewery_id: string; group_name: string; party_size: number
  booked_for: string; slot: string; seating: string; occasion: string; taste: string
  taste_mix: Partial<Record<Scale, number>> & { veg?: number; no_alcohol?: number; allergies?: string[] }
  visits: number; preorder_note: string | null
  status: 'requested' | 'confirmed' | 'seated' | 'closed' | 'declined'; sample: boolean; created_at: string
}
export interface OrderLine {
  id: string; booking_id: string; member_id: string | null; member_name: string; item_id: string
  qty: number; round: number; status: 'pre' | 'sent' | 'preparing' | 'served'; created_at: string; batch: string | null
}
export interface Stamp { id: string; user_id: string; brewery_id: string; stamp_date: string; kind: string; night_id: string | null; created_at: string }
export interface TableCall { id: string; booking_id: string; member_name: string; reason: 'water' | 'help' | 'bill'; created_at: string; done_at: string | null }
export interface EventRSVP { event_id: string; user_id: string; code: string; created_at: string }
export interface EventRow { id: string; brewery_id: string; title: string; kind: string; starts_at: string; price: number; seats_left: number; alcohol: boolean }
export interface LineShare { line_id: string; member_id: string; created_at: string }
