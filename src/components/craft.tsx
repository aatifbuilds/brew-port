import { animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { SCALES, type Brand, type Brewery, type Scale } from '../lib/types'

/* A generated craft-beer label for each brewery: its own colours, a printed pattern, its mark. */
function Motif({ brand, w, h }: { brand: Brand; w: number; h: number }) {
  const c = brand.accent
  switch (brand.motif) {
    case 'rays':
      return <g opacity="0.55">{Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2
        return <path key={i} d={`M${w / 2} ${h * 0.95} L${w / 2 + Math.cos(a) * w} ${h * 0.95 + Math.sin(a) * w} L${w / 2 + Math.cos(a + 0.12) * w} ${h * 0.95 + Math.sin(a + 0.12) * w} Z`} fill={c} />
      })}</g>
    case 'waves':
      return <g fill="none" stroke={c} strokeWidth="3" opacity="0.6">{Array.from({ length: 7 }, (_, i) => (
        <path key={i} d={`M-10 ${18 + i * 16} q 15 -10 30 0 t 30 0 t 30 0 t 30 0 t 30 0`} />
      ))}</g>
    case 'hops':
      return <g fill={c} opacity="0.5">{Array.from({ length: 12 }, (_, i) => {
        const x = (i % 4) * 34 + 10 + ((Math.floor(i / 4) % 2) * 17), y = Math.floor(i / 4) * 40 + 16
        return <g key={i} transform={`translate(${x} ${y})`}><ellipse rx="7" ry="11" /><ellipse cy="-9" rx="5" ry="6" opacity="0.7" /></g>
      })}</g>
    case 'grid':
      return <g stroke={c} strokeWidth="2" opacity="0.45">{Array.from({ length: 9 }, (_, i) => (
        <g key={i}><line x1={i * 16} y1="0" x2={i * 16} y2={h} /><line x1="0" y1={i * 16} x2={w} y2={i * 16} /></g>
      ))}</g>
    case 'peaks':
      return <g fill={c} opacity="0.55"><path d={`M0 ${h} L28 ${h * 0.45} L46 ${h * 0.7} L72 ${h * 0.3} L100 ${h * 0.68} L${w} ${h * 0.5} L${w} ${h} Z`} /><path d={`M0 ${h} L20 ${h * 0.75} L50 ${h * 0.9} L80 ${h * 0.72} L${w} ${h * 0.88} L${w} ${h} Z`} opacity="0.6" /></g>
    case 'dots':
    default:
      return <g fill={c} opacity="0.5">{Array.from({ length: 30 }, (_, i) => (
        <circle key={i} cx={(i % 6) * 22 + 8 + (Math.floor(i / 6) % 2) * 11} cy={Math.floor(i / 6) * 26 + 10} r={4 + (i % 3)} />
      ))}</g>
  }
}

export function Label({ b, size = 96, className = 'label-art', decorative = false }: { b: Brewery; size?: number; className?: string; decorative?: boolean }) {
  const w = 120, h = 120
  return (
    <div className={className} style={{ width: size, height: size }} {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${b.name} label` })}>
      <svg viewBox={`0 0 ${w} ${h}`} width={size} height={size}>
        <rect width={w} height={h} fill={b.brand.bg} />
        <Motif brand={b.brand} w={w} h={h} />
        <rect x="9" y="9" width={w - 18} height={h - 18} rx="10" fill="none" stroke={b.brand.ink} strokeWidth="2" opacity="0.8" />
        <circle cx={w / 2} cy={h / 2} r="30" fill={b.brand.bg} stroke={b.brand.ink} strokeWidth="2.5" />
        <text x={w / 2} y={h / 2 + (b.brand.mark.length > 2 ? 8 : 10)} textAnchor="middle" fontFamily="Unbounded, Arial Black, sans-serif" fontWeight="900" fontSize={b.brand.mark.length > 2 ? 22 : 28} fill={b.brand.ink}>{b.brand.mark}</text>
        <text x={w / 2} y={h - 16} textAnchor="middle" fontFamily="Instrument Sans, sans-serif" fontWeight="800" fontSize="9" letterSpacing="2" fill={b.brand.ink}>BLR</text>
      </svg>
    </div>
  )
}

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)

/* An ink stamp: double ring, the brewery name around the edge, its mark and the date.
   A fresh stamp lands like a club hand-stamp: from 1.8x, blurred and tilted, down to the page with an amber glow that settles. */
const OUT = [0.16, 1, 0.3, 1] as const
export function InkStamp({ b, date, kind = 'visit', fresh = false, size = 104, fluid = false }: { b: Brewery; date: string; kind?: string; fresh?: boolean; size?: number; fluid?: boolean }) {
  const reduce = useReducedMotion()
  const rot = (hash(b.id + date) % 14) - 7
  const ink = kind === 'first' ? 'var(--stamp-first)' : 'var(--cobalt-text)'
  const id = `arc-${b.id}-${date}`
  const d = new Date(date + 'T12:00:00')
  const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).toUpperCase()
  const name = b.name.replace(' Brewery', '').replace(' Brewing', '').toUpperCase()
  const land = fresh && !reduce
  return (
    <motion.div
      initial={land ? { scale: 1.8, opacity: 0, rotate: rot - 2, filter: 'blur(8px) drop-shadow(0 0 0px rgb(240 160 48 / 0))' } : fresh ? { opacity: 0, rotate: rot } : false}
      animate={land
        ? { scale: 1, opacity: 1, rotate: rot, filter: ['blur(8px) drop-shadow(0 0 0px rgb(240 160 48 / 0))', 'blur(0px) drop-shadow(0 0 18px rgb(240 160 48 / 0.75))', 'blur(0px) drop-shadow(0 0 4px rgb(240 160 48 / 0.25))'] }
        : { scale: 1, opacity: 1, rotate: rot }}
      transition={land ? { duration: 0.8, ease: OUT, filter: { duration: 1.6, times: [0, 0.4, 1], ease: OUT } } : fresh ? { duration: 0.15 } : { duration: 0 }}
      style={fluid ? { width: '100%', aspectRatio: '1', color: ink } : { width: size, height: size, color: ink }}
      role="img"
      aria-label={`${b.name} stamp, ${label}${kind === 'first' ? ', first visit' : ''}`}
    >
      <svg viewBox="0 0 120 120" width={fluid ? '100%' : size} height={fluid ? '100%' : size} style={{ filter: 'url(#ink-rough)', display: 'block' }}>
        <defs><path id={id} d="M60 101 A41 41 0 1 1 60 19 A41 41 0 1 1 60 101" /></defs>
        <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth="3.5" />
        <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" strokeWidth="2" />
        <text fontFamily="Instrument Sans, sans-serif" fontWeight="800" fontSize="9.5" letterSpacing="1.6" fill="currentColor">
          <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{`${name} · ${b.area.toUpperCase()}`}</textPath>
        </text>
        <text x="60" y="63" textAnchor="middle" fontFamily="Unbounded, Arial Black, sans-serif" fontWeight="900" fontSize={b.brand.mark.length > 2 ? 19 : 25} fill="currentColor">{b.brand.mark}</text>
        <text x="60" y="78" textAnchor="middle" fontFamily="Instrument Sans, sans-serif" fontWeight="800" fontSize="7.5" letterSpacing="0.6" fill="currentColor">{label}</text>
        {kind === 'first' && <text x="60" y="38" textAnchor="middle" fontFamily="Instrument Sans, sans-serif" fontWeight="800" fontSize="6.5" letterSpacing="1.2" fill="currentColor">FIRST</text>}
      </svg>
    </motion.div>
  )
}

/* Shared SVG filter that roughens stamp edges like real ink on paper. Render once. */
export function InkDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="ink-rough">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feComponentTransfer in="n" result="speck"><feFuncA type="discrete" tableValues="1 1 1 0.35 1 1" /></feComponentTransfer>
        <feComposite in="d" in2="speck" operator="in" />
      </filter>
    </svg>
  )
}

const LEVEL: Record<number, string> = { 0: 'Skip', 1: 'Low', 2: 'Okay', 3: 'Like', 4: 'Love', 5: 'Love' }
export function TasteBars({ t, animate = true }: { t: Record<Scale, number>; animate?: boolean }) {
  return (
    <div className="bars">
      {SCALES.map((k) => (
        <div className="bar" key={k}>
          <div className="between"><span style={{ textTransform: 'capitalize' }}>{k}</span><span className="muted">{LEVEL[Math.round(t[k])]}</span></div>
          <div className="track">
            <motion.div className="fill" initial={animate ? { scaleX: 0 } : false} animate={{ scaleX: Math.max(0.06, t[k] / 5) }} transition={{ duration: 0.6, ease: OUT }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function Avatar({ name, voted, demo }: { name: string; voted?: boolean; demo?: boolean }) {
  return (
    <span className={`avatar${demo ? ' demo' : ''}`} title={name}>
      {name.trim().charAt(0).toUpperCase()}
      {voted && <span className="tick" aria-label="voted" />}
    </span>
  )
}

export function Spinner() { return <div className="spinner" role="status" aria-label="Loading" /> }

/* Text that never splits a hyphenated word ("Board-game" stays on one line). */
export function NoSplit({ text }: { text: string }) {
  return <>{text.split(/(\S*-\S*)/).map((w, i) => (w.includes('-') ? <span key={i} className="nowrap">{w}</span> : w))}</>
}

/* A meta line ("Sports · Hopshed · Sat, 5 Dec, 8:00 pm"): each part stays whole and only wraps at the dots. */
export function Meta({ parts, className = 'meta-line' }: { parts: (string | false | null | undefined)[]; className?: string }) {
  const list = parts.filter(Boolean) as string[]
  return <p className={`${className} dots`}><span className="mw">{list.map((p, i) => <span key={i} className="mi"><span className="nowrap">{p}</span> </span>)}</span></p>
}

/* A number that counts up over 600ms when it changes (not on first render). Reduced motion: jumps. */
export function CountUp({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (reduce || from.current === value) { from.current = value; return }
    const ctl = animate(from.current, value, { duration: 0.6, ease: OUT, onUpdate: (v) => setShown(Math.round(v)) })
    from.current = value
    return () => ctl.stop()
  }, [value, reduce])
  return <span className="num">{format(reduce ? value : shown)}</span>
}
