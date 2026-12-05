// Swipe deck helpers: when a drag counts as add or skip, and what colour a beer pours.
import type { MenuItem } from './types'

/** A drag past 30% of the card width, or a fast flick, decides; anything else springs back. */
export function swipeDecision(offsetX: number, velocityX: number, width: number): 'add' | 'skip' | null {
  const far = Math.abs(offsetX) > width * 0.3
  const flick = Math.abs(velocityX) > 500 && Math.sign(velocityX) === Math.sign(offsetX || velocityX)
  if (!far && !flick) return null
  const dir = far ? offsetX : velocityX
  return dir > 0 ? 'add' : 'skip'
}

/** Liquid and foam colours for the glass on a card, from the beer's taste scores. */
export function pour(b: Pick<MenuItem, 'fruity' | 'sour' | 'roasty' | 'bitter'>): { liquid: string; foam: string } {
  if (b.roasty >= 4) return { liquid: '#2A160C', foam: '#D9B48A' }
  if (b.sour >= 4) return { liquid: '#9C3D5E', foam: '#F6D9E4' }
  if (b.roasty >= 2) return { liquid: '#A4501C', foam: '#F2E2C0' }
  if (b.fruity >= 4) return { liquid: '#F2B33D', foam: '#FFF3DC' }
  return { liquid: '#EBC352', foam: '#FFF8E6' }
}

/** Colours for zero-proof drinks, by what is in them. */
export function zeroPour(name: string): { liquid: string; foam: string } {
  const n = name.toLowerCase()
  if (n.includes('jamun')) return { liquid: '#6E2C5A', foam: '#E9C6DD' }
  if (n.includes('kokum')) return { liquid: '#B23A48', foam: '#F6D3D8' }
  if (n.includes('coconut')) return { liquid: '#EFE6CF', foam: '#FFFFFF' }
  if (n.includes('ginger')) return { liquid: '#C98A2B', foam: '#F7E6C4' }
  return { liquid: '#3B2A1E', foam: '#E8D9C2' }
}
