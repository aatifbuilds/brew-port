import { describe, expect, it } from 'vitest'
import { FLAVOURS, GROUPS, rankByFlavours } from './flavours'
import type { MenuItem } from './types'

const beer = (o: Partial<MenuItem>): MenuItem => ({
  id: 'x', brewery_id: 'b', name: 'X', kind: 'beer', style: null, abv: 5, note: '',
  fruity: 0, sour: 0, bitter: 0, roasty: 0, diet: 'veg', spice: 0, allergens: [], price: 400,
  signature: false, pairs_with: [], sort: 0, ...o,
})
const menu = [
  beer({ id: 'haze', name: 'Copper Haze', style: 'Hazy IPA', note: 'Mango, pine, soft finish', fruity: 5, bitter: 3, sort: 0 }),
  beer({ id: 'stout', name: 'Night Shift', style: 'Oatmeal stout', note: 'Cocoa, coffee, silky', roasty: 5, sort: 1 }),
  beer({ id: 'sour', name: 'Jamun Sour', style: 'Fruited sour', note: 'Tart jamun, salt', fruity: 4, sour: 5, sort: 2 }),
  beer({ id: 'fries', name: 'Fries', kind: 'food', note: 'Coffee rub' }),
]

describe('flavour wheel', () => {
  it('has unique flavour ids across groups', () => {
    expect(new Set(FLAVOURS.map((f) => f.id)).size).toBe(FLAVOURS.length)
    expect(GROUPS).toHaveLength(5)
  })
  it('ranks nothing until a flavour is picked', () => expect(rankByFlavours(menu, [])).toEqual([]))
  it('puts the coffee and cocoa beer first for roasty picks, with a reason', () => {
    const r = rankByFlavours(menu, ['coffee', 'cocoa'])
    expect(r[0].item.id).toBe('stout')
    expect(r[0].reason).toBe('Cocoa, coffee')
  })
  it('ranks the sour first for tart and berry, and never ranks food', () => {
    const r = rankByFlavours(menu, ['tart', 'berry'])
    expect(r[0].item.id).toBe('sour')
    expect(r.some((x) => x.item.kind === 'food')).toBe(false)
  })
  it('leaves out beers that match no picked flavour', () => {
    expect(rankByFlavours(menu, ['banana']).length).toBe(0)
  })
})
