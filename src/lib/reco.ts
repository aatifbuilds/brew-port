// Rule-based recommendations (spec F10): match taste tags, filter by diet, allergies and age,
// boost the brewery's signatures and pairings. Every pick carries a plain-words reason.
import { SCALES, type Brewery, type MenuItem, type Profile, type Scale, type Stamp } from './types'

type Taste = Pick<Profile, Scale>

const DIET_OK: Record<Profile['diet'], MenuItem['diet'][]> = {
  veg: ['veg'], egg: ['veg', 'egg'], nonveg: ['veg', 'egg', 'nonveg'],
}

/** Can this person have this item at all? Allergies and diet apply to food; age and no-alcohol to beer. */
export function allowed(item: MenuItem, p: Pick<Profile, 'diet' | 'allergies' | 'adult' | 'no_alcohol'>): boolean {
  if (item.kind === 'beer') return p.adult && !p.no_alcohol
  if (item.kind === 'food') {
    if (!DIET_OK[p.diet].includes(item.diet)) return false
    if (item.allergens.some((a) => p.allergies.includes(a))) return false
  }
  return true
}

/** 0..100: how close a beer's taste is to a person's taste. */
export function tasteMatch(item: Taste, t: Taste): number {
  const dist = SCALES.reduce((s, k) => s + Math.abs(item[k] - t[k]), 0) // 0..20
  return Math.round(100 - dist * 5)
}

export const SCALE_WORDS: Record<Scale, [string, string]> = {
  fruity: ['fruity', 'not fruity'], sour: ['sour', 'no sour'], bitter: ['hoppy', 'easy on the bitter'], roasty: ['roasty', 'light'],
}

export function tasteSummary(t: Taste): string {
  const parts: string[] = []
  if (t.fruity >= 4) parts.push('Hazy, fruity')
  else if (t.fruity >= 3) parts.push('Fruity')
  if (t.sour >= 3) parts.push('sour-curious')
  if (t.roasty >= 4) parts.push('dark and roasty')
  if (t.bitter >= 4) parts.push('loves the hops')
  else if (t.bitter <= 1) parts.push('easy on the bitter')
  if (!parts.length) parts.push('Crisp and easy-going')
  const s = parts.join(', ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export interface Pick_ { item: MenuItem; reason: string; score: number }

/** Picks for one person (or a crew's averaged taste), each with its reason. */
export function recommend(items: MenuItem[], p: Profile, opts: { kind: 'beer' | 'food'; n?: number; tableBeers?: MenuItem[]; crewSize?: number; crew?: Profile[] } ): Pick_[] {
  const n = opts.n ?? 3
  const pool = items.filter((i) => i.kind === opts.kind && allowed(i, p))
  const scored = pool.map((item) => {
    if (item.kind === 'beer') {
      let score = tasteMatch(item, p)
      let reason = `Matches your taste: ${item.note.toLowerCase()}`
      if (opts.crew && opts.crew.length > 1) {
        const fans = opts.crew.filter((c) => allowed(item, c) && tasteMatch(item, c) >= 75).length
        score = score / 2 + (fans / opts.crew.length) * 50
        reason = `Matches ${fans} of ${opts.crew.length} of you`
      }
      if (item.signature) { score += 6; if (score < 80) reason = "Brewer's pick" }
      return { item, score, reason }
    }
    let score = 50 + (item.signature ? 15 : 0) - Math.abs(item.spice - p.spice) * 8
    let reason = item.signature ? "Chef's pick" : 'Fits your diet and spice level'
    const pairing = opts.tableBeers?.find((b) => item.pairs_with.includes(b.id))
    if (pairing) { score += 25; reason = `Pairs with the ${pairing.name}` }
    if (opts.crew && opts.crew.length > 1) {
      const ok = opts.crew.filter((c) => allowed(item, c)).length
      score += (ok / opts.crew.length) * 20
      if (!pairing) reason = ok === opts.crew.length ? 'Everyone at the table can have this' : `${ok} of ${opts.crew.length} can have this`
    }
    return { item, score, reason }
  })
  return scored.sort((a, b) => b.score - a.score || a.item.sort - b.item.sort).slice(0, n)
}

/** Average taste of a crew (the members who have a profile). */
export function crewTaste(crew: Profile[]): Taste {
  if (!crew.length) return { fruity: 3, sour: 2, bitter: 2, roasty: 2 }
  const avg = (k: Scale) => crew.reduce((s, c) => s + c[k], 0) / crew.length
  return { fruity: avg('fruity'), sour: avg('sour'), bitter: avg('bitter'), roasty: avg('roasty') }
}

/** What a brewery has for someone who isn't drinking alcohol: zero-proof drinks and dishes they can eat. */
export function zeroProofFit(brewery: Brewery, menu: MenuItem[], p: Pick<Profile, 'diet' | 'allergies' | 'adult' | 'no_alcohol'>): { drinks: number; dishes: number; score: number } {
  const items = menu.filter((m) => m.brewery_id === brewery.id)
  const drinks = items.filter((i) => i.kind === 'soft').length
  const dishes = items.filter((i) => i.kind === 'food' && allowed(i, p)).length
  return { drinks, dishes, score: Math.min(100, 40 + drinks * 10 + dishes * 4) }
}

const notDrinking = (c: Pick<Profile, 'adult' | 'no_alcohol'>) => c.no_alcohol || !c.adult

/** How well a brewery suits a crew. Drinkers count by their best beer match; non-drinkers by the
 *  zero-proof drinks and dishes they can have. People who joined with just a name (no taste) are skipped:
 *  `of` is how many taste cards were counted. */
export function breweryFit(brewery: Brewery, menu: MenuItem[], crew: Profile[]): { fans: number; of: number; score: number } {
  const beers = menu.filter((m) => m.brewery_id === brewery.id && m.kind === 'beer')
  let fans = 0, total = 0, of = 0
  for (const c of crew) {
    if (notDrinking(c)) {
      const z = zeroProofFit(brewery, menu, c)
      total += z.score; of++
      if (z.drinks >= 2 && z.dishes >= 3) fans++
      continue
    }
    if (c.taste_set === false) continue
    const best = Math.max(0, ...beers.map((b) => tasteMatch(b, c)))
    total += best; of++
    if (best >= 80) fans++
  }
  return { fans, of, score: of ? total / of : 50 }
}

export type TierName = 'Explorer' | 'Regular' | 'Local'
/** Tiers count distinct breweries, never spend (spec: Regular at 3, Local at 8). */
export function tier(stamps: Pick<Stamp, 'brewery_id'>[]): { name: TierName; breweries: number; next: TierName | null; toNext: number } {
  const breweries = new Set(stamps.map((s) => s.brewery_id)).size
  if (breweries >= 8) return { name: 'Local', breweries, next: null, toNext: 0 }
  if (breweries >= 3) return { name: 'Regular', breweries, next: 'Local', toNext: 8 - breweries }
  return { name: 'Explorer', breweries, next: 'Regular', toNext: 3 - breweries }
}

/** The next brewery to try: the best fit the person hasn't stamped yet. */
export function nextBrewery(breweries: Brewery[], menu: MenuItem[], p: Profile, stamps: Pick<Stamp, 'brewery_id'>[]) {
  const seen = new Set(stamps.map((s) => s.brewery_id))
  const ranked = breweries.filter((b) => !seen.has(b.id))
    .map((b) => ({ b, fit: breweryFit(b, menu, [p]).score }))
    .sort((a, b) => b.fit - a.fit)
  return ranked[0]?.b ?? null
}

export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
