import { describe, expect, it } from 'vitest'
import { pour, swipeDecision, zeroPour } from './swipe'

describe('swipe deck', () => {
  it('adds past 30% to the right and skips past 30% to the left', () => {
    expect(swipeDecision(120, 0, 340)).toBe('add')
    expect(swipeDecision(-120, 0, 340)).toBe('skip')
  })
  it('springs back on a short, slow drag', () => expect(swipeDecision(60, 100, 340)).toBeNull())
  it('counts a fast flick even when the drag is short', () => {
    expect(swipeDecision(30, 900, 340)).toBe('add')
    expect(swipeDecision(-30, -900, 340)).toBe('skip')
  })
  it('ignores a flick against the drag direction', () => expect(swipeDecision(40, -900, 340)).toBeNull())
  it('pours stouts dark and sours red', () => {
    expect(pour({ fruity: 0, sour: 0, roasty: 5, bitter: 2 }).liquid).toBe('#2A160C')
    expect(pour({ fruity: 4, sour: 5, roasty: 0, bitter: 0 }).liquid).toBe('#9C3D5E')
  })
  it('pours zero-proof drinks by what is in them', () => {
    expect(zeroPour('Jamun & lime fizz').liquid).toBe('#6E2C5A')
    expect(zeroPour('Something new').liquid).toBe('#3B2A1E')
  })
})
