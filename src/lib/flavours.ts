// The flavour wheel on the Brewery page: five groups, each split into flavours, and a ranking of a
// brewery's beers by the flavours someone taps. Browsing only: nothing here is saved.
import type { MenuItem } from './types'

type Axis = 'fruity' | 'sour' | 'bitter' | 'roasty'
export type Flavour = { id: string; label: string; words: string[]; axis?: Axis }
export type Group = { id: string; label: string; colour: string; ink: string; flavours: Flavour[] }

// Colours are fixed in both themes (they are the beer, not the page); each ink passes 4.5:1 on its colour.
export const GROUPS: Group[] = [
  { id: 'hops', label: 'Hops', colour: '#E8A317', ink: '#1A1208', flavours: [
    { id: 'citrus', label: 'Citrus', words: ['citrus', 'lemon', 'orange', 'grapefruit', 'lime', 'peel'] },
    { id: 'tropical', label: 'Tropical', words: ['mango', 'passionfruit', 'pineapple', 'guava', 'tropical'], axis: 'fruity' },
    { id: 'pine', label: 'Pine', words: ['pine', 'resin', 'grassy', 'dipa', 'west coast'], axis: 'bitter' },
    { id: 'floral', label: 'Floral', words: ['floral', 'honey', 'coriander', 'spice'] },
  ] },
  { id: 'malt', label: 'Malt', colour: '#3B2416', ink: '#F5EFE6', flavours: [
    { id: 'bready', label: 'Bready', words: ['bread', 'biscuit', 'bready', 'kellerbier', 'helles', 'dortmunder'] },
    { id: 'caramel', label: 'Caramel', words: ['caramel', 'toffee', 'nutty', 'amber', 'honeyed'] },
    { id: 'toast', label: 'Toast', words: ['toast', 'roast', 'smoke', 'campfire', 'vienna'], axis: 'roasty' },
    { id: 'cocoa', label: 'Cocoa', words: ['cocoa', 'chocolate', 'porter'], axis: 'roasty' },
    { id: 'coffee', label: 'Coffee', words: ['coffee', 'espresso', 'stout'], axis: 'roasty' },
  ] },
  { id: 'yeast', label: 'Yeast', colour: '#B8692A', ink: '#1A1208', flavours: [
    { id: 'banana', label: 'Banana', words: ['banana', 'hefeweizen', 'weizen'] },
    { id: 'clove', label: 'Clove', words: ['clove', 'witbier'] },
    { id: 'funky', label: 'Funky', words: ['oak', 'barrel', 'funk', 'saison', 'farmhouse'] },
  ] },
  { id: 'sour', label: 'Sour & fruit', colour: '#D2694F', ink: '#1A1208', flavours: [
    { id: 'tart', label: 'Tart', words: ['tart', 'gose', 'berliner', 'kokum', 'salt'], axis: 'sour' },
    { id: 'berry', label: 'Berry', words: ['berry', 'cherry', 'jamun', 'dark fruit'] },
    { id: 'stone', label: 'Peach', words: ['peach', 'guava', 'raw mango', 'apricot'], axis: 'fruity' },
  ] },
  { id: 'body', label: 'Body', colour: '#A8977F', ink: '#1A1208', flavours: [
    { id: 'crisp', label: 'Crisp', words: ['crisp', 'clean', 'dry', 'snappy', 'lager', 'pilsner', 'light'] },
    { id: 'silky', label: 'Silky', words: ['silky', 'soft', 'oats', 'oatmeal', 'creamy', 'hazy'] },
    { id: 'full', label: 'Full', words: ['imperial', 'full', 'barrel-aged', 'dunkel'] },
  ] },
]

export const FLAVOURS: (Flavour & { group: Group })[] = GROUPS.flatMap((g) => g.flavours.map((f) => ({ ...f, group: g })))

const text = (b: MenuItem) => `${b.name} ${b.style ?? ''} ${b.note}`.toLowerCase()

/** Beers ranked by how many picked flavours they show; a word in the note or style counts most,
 *  a high taste score on the flavour's axis adds a little. Beers matching nothing are left out. */
export function rankByFlavours(items: MenuItem[], picked: string[]): { item: MenuItem; reason: string; score: number }[] {
  const chosen = FLAVOURS.filter((f) => picked.includes(f.id))
  if (!chosen.length) return []
  return items
    .filter((i) => i.kind === 'beer')
    .map((item) => {
      const t = text(item)
      const hits: string[] = []
      let score = 0
      for (const f of chosen) {
        const word = f.words.some((w) => t.includes(w))
        const axis = f.axis ? item[f.axis] : 0
        if (word) score += 3
        if (axis >= 4) score += 1.5
        if (word || axis >= 4) hits.push(f.label.toLowerCase())
      }
      const reason = hits.length ? `${hits[0][0].toUpperCase()}${hits[0].slice(1)}${hits.length > 1 ? `, ${hits.slice(1).join(', ')}` : ''}` : ''
      return { item, reason, score }
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.item.sort - b.item.sort)
}
