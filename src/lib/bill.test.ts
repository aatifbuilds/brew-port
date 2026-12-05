import { describe, expect, it } from 'vitest'
import { splitBill, splitEqually } from './bill'
import type { LineShare, Member, OrderLine } from './types'

const m = (id: string): Member => ({ id, night_id: 'n', user_id: id, name: id, demo: false })
const line = (id: string, member_id: string | null, item_id: string, status: OrderLine['status'] = 'served', qty = 1): OrderLine =>
  ({ id, booking_id: 'b', member_id, member_name: member_id ?? '', item_id, qty, round: 1, status, created_at: '', batch: null })
const share = (line_id: string, member_id: string): LineShare => ({ line_id, member_id, created_at: '' })
const PRICES: Record<string, number> = { beer: 400, nachos: 300, fries: 250 }
const price = (i: string) => PRICES[i]
const crew = [m('asha'), m('neel'), m('ravi')]
const totalOf = (b: ReturnType<typeof splitBill>, id: string) => b.people.find((p) => p.member.id === id)?.total ?? 0

describe('bill splitting', () => {
  it('without shares, everyone pays for what they ordered', () => {
    const b = splitBill([line('1', 'asha', 'beer'), line('2', 'neel', 'fries')], crew, [], price)
    expect([totalOf(b, 'asha'), totalOf(b, 'neel'), b.total]).toEqual([400, 250, 650])
  })
  it('a shared dish splits evenly among the orderer and everyone who had some', () => {
    const b = splitBill([line('1', 'asha', 'nachos')], crew, [share('1', 'neel'), share('1', 'ravi')], price)
    expect([totalOf(b, 'asha'), totalOf(b, 'neel'), totalOf(b, 'ravi')]).toEqual([100, 100, 100])
  })
  it('only served items count; the rest are pending', () => {
    const b = splitBill([line('1', 'asha', 'beer'), line('2', 'asha', 'nachos', 'preparing'), line('3', 'neel', 'fries', 'pre')], crew, [], price)
    expect([b.total, b.pending, totalOf(b, 'asha')]).toEqual([400, 2, 400])
  })
  it('rounded shares always add up to the table total', () => {
    const b = splitBill([line('1', 'asha', 'beer')], crew, [share('1', 'neel'), share('1', 'ravi')], price) // 400 / 3
    expect(b.people.reduce((s, p) => s + p.total, 0)).toBe(400)
    expect(b.people.every((p) => Number.isInteger(p.total))).toBe(true)
  })
  it('a dish whose orderer left is shared by the whole table', () => {
    const b = splitBill([line('1', null, 'fries')], crew.slice(0, 2), [], price)
    expect([totalOf(b, 'asha'), totalOf(b, 'neel')]).toEqual([125, 125])
  })
  it('split equally adds up exactly', () => {
    const e = splitEqually(1000, crew)
    expect(e.reduce((s, p) => s + p.total, 0)).toBe(1000)
    expect(e.map((p) => p.total).sort()).toEqual([333, 333, 334])
  })
})
