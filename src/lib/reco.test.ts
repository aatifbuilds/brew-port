import { describe, expect, it } from 'vitest'
import { allowed, breweryFit, recommend, tasteMatch, tasteSummary, tier, zeroProofFit } from './reco'
import type { MenuItem, Profile } from './types'

const item = (o: Partial<MenuItem>): MenuItem => ({
  id: 'x', brewery_id: 'b', name: 'X', kind: 'food', style: null, abv: null, note: 'note',
  fruity: 0, sour: 0, bitter: 0, roasty: 0, diet: 'veg', spice: 1, allergens: [], price: 100,
  signature: false, pairs_with: [], sort: 0, ...o,
})
const person = (o: Partial<Profile> = {}): Profile => ({
  id: 'p', name: 'P', adult: true, fruity: 5, sour: 3, bitter: 1, roasty: 0,
  diet: 'nonveg', spice: 2, allergies: [], no_alcohol: false, taste_set: true, ...o,
})

const menu: MenuItem[] = [
  item({ id: 'b1', kind: 'beer', name: 'Haze', fruity: 5, sour: 1, bitter: 2, roasty: 0, note: 'Mango' }),
  item({ id: 'b2', kind: 'beer', name: 'Stout', fruity: 0, sour: 0, bitter: 3, roasty: 5, note: 'Coffee' }),
  item({ id: 'f1', name: 'Peanuts', diet: 'veg', allergens: ['nuts'], signature: true }),
  item({ id: 'f2', name: 'Wings', diet: 'nonveg', signature: true, pairs_with: ['b1'] }),
  item({ id: 'f3', name: 'Paneer', diet: 'veg', allergens: ['dairy'] }),
  item({ id: 'f4', name: 'Bhurji', diet: 'egg' }),
  item({ id: 'f5', name: 'Fries', diet: 'veg' }),
]

describe('allowed', () => {
  it('a vegetarian with a nut allergy never gets non-veg, egg or nut food', () => {
    const p = person({ diet: 'veg', allergies: ['nuts'] })
    const picks = recommend(menu, p, { kind: 'food', n: 10 })
    expect(picks.map((x) => x.item.id).sort()).toEqual(['f3', 'f5'])
  })
  it('an under-age guest or a non-drinker never sees beer', () => {
    expect(recommend(menu, person({ adult: false }), { kind: 'beer' })).toHaveLength(0)
    expect(recommend(menu, person({ no_alcohol: true }), { kind: 'beer' })).toHaveLength(0)
    expect(allowed(item({ kind: 'soft' }), person({ adult: false }))).toBe(true)
  })
})

describe('recommend', () => {
  it('every pick has a reason', () => {
    for (const kind of ['beer', 'food'] as const) {
      for (const pick of recommend(menu, person(), { kind, n: 10 })) expect(pick.reason.length).toBeGreaterThan(3)
    }
  })
  it('ranks the closest beer first', () => {
    expect(recommend(menu, person(), { kind: 'beer' })[0].item.id).toBe('b1')
    expect(recommend(menu, person({ fruity: 0, roasty: 5, bitter: 3, sour: 0 }), { kind: 'beer' })[0].item.id).toBe('b2')
  })
  it('names the pairing with a beer on the table', () => {
    const top = recommend(menu, person(), { kind: 'food', tableBeers: [menu[0]] })[0]
    expect(top.item.id).toBe('f2')
    expect(top.reason).toBe('Pairs with the Haze')
  })
  it('counts crew fans for a beer', () => {
    const crew = [person(), person({ id: 'q' }), person({ id: 'r', fruity: 0, roasty: 5, bitter: 3, sour: 0 })]
    expect(recommend(menu, crew[0], { kind: 'beer', crew })[0].reason).toBe('Matches 2 of 3 of you')
  })
})

describe('taste and tiers', () => {
  it('scores identical taste 100', () => expect(tasteMatch(person(), person())).toBe(100))
  it('writes a plain summary', () => expect(tasteSummary(person())).toBe('Hazy, fruity, sour-curious, easy on the bitter'))
  it('tiers count distinct breweries, not visits', () => {
    expect(tier([{ brewery_id: 'a' }, { brewery_id: 'a' }, { brewery_id: 'b' }]).name).toBe('Explorer')
    expect(tier(['a', 'b', 'c'].map((brewery_id) => ({ brewery_id }))).name).toBe('Regular')
    expect(tier('abcdefgh'.split('').map((brewery_id) => ({ brewery_id }))).name).toBe('Local')
  })
})

describe('brewery fit', () => {
  const brew = (id: string) => ({ id, name: id, area: 'A', tagline: '', vibe: [], price_band: 2, hours: '', tonight: null, brand: { bg: '', ink: '', accent: '', motif: 'dots' as const, mark: '' }, cutoff_minutes: 30, sort: 0 })
  // "hoppy" has a perfect beer for the drinker and nothing else; "garden" has zero-proof drinks and veg dishes.
  const menu = [
    item({ id: 'h1', brewery_id: 'hoppy', kind: 'beer', fruity: 5, sour: 3, bitter: 1, roasty: 0 }),
    item({ id: 'g1', brewery_id: 'garden', kind: 'soft' }), item({ id: 'g2', brewery_id: 'garden', kind: 'soft' }),
    item({ id: 'g3', brewery_id: 'garden', kind: 'food' }), item({ id: 'g4', brewery_id: 'garden', kind: 'food' }), item({ id: 'g5', brewery_id: 'garden', kind: 'food' }),
    item({ id: 'g6', brewery_id: 'garden', kind: 'food', diet: 'nonveg' }),
  ]
  const zoya = person({ no_alcohol: true, diet: 'veg' })
  it('ranks a non-drinker by zero-proof drinks and dishes, not beer', () => {
    expect(breweryFit(brew('garden'), menu, [zoya]).score).toBeGreaterThan(breweryFit(brew('hoppy'), menu, [zoya]).score)
    expect(zeroProofFit(brew('garden'), menu, zoya)).toMatchObject({ drinks: 2, dishes: 3 })
  })
  it('ranks a drinker by beer taste', () => {
    expect(breweryFit(brew('hoppy'), menu, [person()]).score).toBeGreaterThan(breweryFit(brew('garden'), menu, [person()]).score)
  })
  it('skips people who joined with just a name', () => {
    const fit = breweryFit(brew('hoppy'), menu, [person(), person({ taste_set: false })])
    expect(fit).toMatchObject({ fans: 1, of: 1 })
  })
})
