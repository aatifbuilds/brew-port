// Two-ring flavour wheel: groups inside, flavours outside. Tap a flavour to toggle it, tap a group to
// toggle all of its flavours. Each segment is a focusable button for keyboards and screen readers.
import type { KeyboardEvent } from 'react'
import { GROUPS, type Group } from '../lib/flavours'

const C = 180
const R = { hole: 60, in0: 64, in1: 122, out0: 126, out1: 178 }
const total = GROUPS.reduce((n, g) => n + g.flavours.length, 0)
const STEP = 360 / total

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180
const pt = (r: number, deg: number) => [C + r * Math.cos(rad(deg)), C + r * Math.sin(rad(deg))]
function arc(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0)
  const big = a1 - a0 > 180 ? 1 : 0
  return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z`
}
// Lay the groups and their flavours round the circle, starting at the top.
const LAYOUT = (() => {
  let a = 0
  return GROUPS.map((g) => {
    const start = a
    const flavours = g.flavours.map((f) => { const a0 = a; a += STEP; return { f, a0, a1: a } })
    return { g, a0: start, a1: a, flavours }
  })
})()

const press = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } }

export function FlavourWheel({ picked, onChange }: { picked: string[]; onChange: (next: string[]) => void }) {
  const has = (id: string) => picked.includes(id)
  const toggle = (id: string) => onChange(has(id) ? picked.filter((p) => p !== id) : [...picked, id])
  const toggleGroup = (g: Group) => {
    const ids = g.flavours.map((f) => f.id)
    const all = ids.every(has)
    onChange(all ? picked.filter((p) => !ids.includes(p)) : [...new Set([...picked, ...ids])])
  }

  return (
    <svg className="fw" viewBox="0 0 360 360" role="group" aria-label="Flavour wheel">
      {LAYOUT.map(({ g, a0, a1, flavours }) => {
        const on = g.flavours.some((f) => has(f.id))
        const all = g.flavours.every((f) => has(f.id))
        const [tx, ty] = pt((R.in0 + R.in1) / 2, (a0 + a1) / 2)
        const lines = g.label.includes(' & ') ? [g.label.split(' & ')[0] + ' &', g.label.split(' & ')[1]] : [g.label]
        return (
          <g key={g.id}>
            <g className="fw-seg" role="button" tabIndex={0} aria-pressed={all} aria-label={`${g.label}: all ${g.flavours.length} flavours`}
              onClick={() => toggleGroup(g)} onKeyDown={press(() => toggleGroup(g))}>
              <path d={arc(R.in0, R.in1, a0, a1)} style={{ fill: on ? g.colour : 'var(--surface-2)' }} />
              <text x={tx} y={ty - (lines.length - 1) * 7.5} textAnchor="middle" dominantBaseline="middle" className="fw-group" style={{ fill: on ? g.ink : 'var(--text)' }}>
                {lines.map((l, i) => <tspan key={l} x={tx} dy={i ? 15 : 0}>{l}</tspan>)}
              </text>
            </g>
            {flavours.map(({ f, a0: b0, a1: b1 }) => {
              const mid = (b0 + b1) / 2
              const [x, y] = pt((R.out0 + R.out1) / 2, mid)
              const flip = mid > 180
              const sel = has(f.id)
              return (
                <g key={f.id} className="fw-seg" role="button" tabIndex={0} aria-pressed={sel} aria-label={f.label}
                  onClick={() => toggle(f.id)} onKeyDown={press(() => toggle(f.id))}>
                  <path d={arc(R.out0, R.out1, b0, b1)} style={{ fill: sel ? g.colour : 'var(--surface)' }} />
                  <text className="fw-flavour" textAnchor="middle" dominantBaseline="middle"
                    transform={`translate(${x} ${y}) rotate(${flip ? mid + 90 : mid - 90})`} style={{ fill: sel ? g.ink : 'var(--muted)' }}>{f.label}</text>
                </g>
              )
            })}
          </g>
        )
      })}
      <circle cx={C} cy={C} r={R.hole} style={{ fill: 'var(--text)' }} />
      <text x={C} y={C - 6} textAnchor="middle" dominantBaseline="middle" className="fw-count" style={{ fill: 'var(--bg)' }} aria-live="polite">{picked.length}</text>
      <text x={C} y={C + 22} textAnchor="middle" className="fw-picked" style={{ fill: 'var(--bg)' }}>PICKED</text>
    </svg>
  )
}
