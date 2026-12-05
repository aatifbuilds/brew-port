// Bill splitting (spec F9). Only served items count. A dish's cost splits evenly among the person who
// ordered it and everyone who tapped "I had some"; whole rupees, and the people's totals always add up
// to the table total (the rupee or two of rounding goes to the biggest share).
import type { LineShare, Member, OrderLine } from './types'

export interface PersonBill { member: Member; total: number; items: { line_id: string; item_id: string; qty: number; share: number; sharedWith: number }[] }
export interface Bill { people: PersonBill[]; total: number; pending: number }

export function splitBill(lines: OrderLine[], members: Member[], shares: LineShare[], price: (itemId: string) => number): Bill {
  const exact = new Map<string, number>(members.map((m) => [m.id, 0]))
  const items = new Map<string, PersonBill['items']>(members.map((m) => [m.id, []]))
  const served = lines.filter((l) => l.status === 'served')
  let total = 0
  for (const l of served) {
    const cost = price(l.item_id) * l.qty
    total += cost
    const owner = l.member_id && exact.has(l.member_id) ? l.member_id : null
    const sharers = shares.filter((s) => s.line_id === l.id && exact.has(s.member_id) && s.member_id !== owner).map((s) => s.member_id)
    // Nobody left who ordered it (they deleted their data): the whole table shares it.
    const payers = owner ? [owner, ...sharers] : members.map((m) => m.id)
    if (!payers.length) continue
    const each = cost / payers.length
    for (const id of payers) {
      exact.set(id, exact.get(id)! + each)
      items.get(id)!.push({ line_id: l.id, item_id: l.item_id, qty: l.qty, share: each, sharedWith: payers.length })
    }
  }
  const people = members.map((m) => ({ member: m, total: exact.get(m.id)!, items: items.get(m.id)! }))
  roundToTotal(people, total)
  return { people: people.filter((p) => p.items.length), total, pending: lines.length - served.length }
}

/** Everyone pays the same. */
export function splitEqually(total: number, members: Member[]): { member: Member; total: number }[] {
  const people = members.map((member) => ({ member, total: members.length ? total / members.length : 0 }))
  roundToTotal(people, total)
  return people
}

/** Round each person to whole rupees, then put the leftover on one person so the sum equals the total. */
function roundToTotal(people: { total: number }[], total: number) {
  if (!people.length) return
  for (const p of people) p.total = Math.round(p.total)
  const diff = total - people.reduce((s, p) => s + p.total, 0)
  if (diff) {
    // The biggest share absorbs the rupee or two of rounding: least noticeable.
    const top = people.reduce((a, b) => (b.total > a.total ? b : a))
    top.total += diff
  }
}
