// First-round swipe deck: one beer at a time, right (or +) adds it to the table pass, left (or ✕) skips.
// Buttons and arrow keys do the same as the drag (WCAG 2.5.7). Escape or Done closes.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { rupees } from '../lib/reco'
import { pour, swipeDecision, zeroPour } from '../lib/swipe'
import type { MenuItem } from '../lib/types'

export type DeckCard = { item: MenuItem; match: number | null; reason: string }

export function SwipeDeck({ cards, brewery, title, onAdd, onClose }: {
  cards: DeckCard[]; brewery: string; title: string; onAdd: (i: MenuItem) => Promise<void> | void; onClose: () => void
}) {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  const [added, setAdded] = useState<MenuItem[]>([])
  const [moving, setMoving] = useState(false)
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-220, 220], [-10, 10])
  const addInk = useTransform(x, [20, 110], [0, 1])
  const skipInk = useTransform(x, [-110, -20], [1, 0])
  const box = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.focus() }, [])

  const card = cards[i]
  const done = i >= cards.length

  async function decide(dir: 'add' | 'skip') {
    if (!card || moving) return
    setMoving(true)
    if (dir === 'add') { setAdded((a) => [...a, card.item]); void onAdd(card.item) }
    if (!reduce) await animate(x, dir === 'add' ? 480 : -480, { duration: 0.24, ease: [0.3, 0.7, 0.4, 1] })
    x.set(0); setI((n) => n + 1); setMoving(false)
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (!done && e.key === 'ArrowRight') { e.preventDefault(); void decide('add') }
    else if (!done && e.key === 'ArrowLeft') { e.preventDefault(); void decide('skip') }
  }

  // Portal to <body>: the screen's fade-in makes its own stacking context, which would trap the deck under the tab bar.
  return createPortal(
    <div className="deck" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} onKeyDown={key}>
      <div className="topbar">
        <button className="linkbtn" onClick={onClose}>Done</button>
        <span className="muted small" aria-live="polite">{done ? `${added.length} added` : `${i + 1} of ${cards.length} · ${added.length} added`}</span>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <h1 className="h1-sub">{title}</h1>
        <p className="muted small">Picked for you. Swipe right or tap + to add, left or ✕ to skip.</p>
      </div>

      {!done && card && <>
        <div className="deck-stage">
          {cards[i + 1] && <div className="deck-under" aria-hidden="true" />}
          <motion.div
            ref={cardRef} className="deck-card" style={{ x, rotate }}
            drag={moving ? false : 'x'} dragSnapToOrigin dragElastic={0.9}
            onDragEnd={(_, info) => { const d = swipeDecision(info.offset.x, info.velocity.x, cardRef.current?.offsetWidth ?? 340); if (d) void decide(d) }}
          >
            <motion.span className="deck-stamp add" style={{ opacity: addInk }} aria-hidden="true">ADD</motion.span>
            <motion.span className="deck-stamp skip" style={{ opacity: skipInk }} aria-hidden="true">SKIP</motion.span>
            <div className="deck-art" aria-hidden="true">
              <span className="deck-match">{card.match === null ? (card.item.kind === 'food' ? 'Pairs well' : 'Zero-proof') : `${card.match}% match`}</span>
              {card.item.kind === 'food' ? <Plate key={card.item.id} /> : <Glass item={card.item} key={card.item.id} />}
            </div>
            <div className="deck-body">
              <p className="muted small">{card.item.kind === 'beer' ? card.item.style : card.item.kind === 'soft' ? 'Zero-proof' : card.item.diet === 'veg' ? 'Veg' : card.item.diet === 'egg' ? 'Egg' : 'Non-veg'} · {brewery}</p>
              <h2>{card.item.name}</h2>
              <p className="deck-facts">{card.item.kind === 'beer' ? `${card.item.abv}% ABV · ${rupees(card.item.price)} a pint` : rupees(card.item.price)}</p>
              <p className="muted">{card.item.note}</p>
              {card.reason && <p className="deck-why">{card.reason}</p>}
            </div>
          </motion.div>
        </div>
        <div className="deck-actions">
          <button className="deck-btn skip" onClick={() => void decide('skip')} disabled={moving} aria-label={`Skip ${card.item.name}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <button className="deck-btn add" onClick={() => void decide('add')} disabled={moving} aria-label={`Add ${card.item.name}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        </div>
      </>}

      {done && <div className="stack-l">
        <section className="on-lime deck-ready" aria-live="polite">
          <h2>Round ready</h2>
          <p className="muted">{added.length ? `${added.length} ${added.every((a) => a.kind === 'beer') ? 'beer' : 'item'}${added.length > 1 ? 's' : ''} on your table pass, ready when you sit down.` : 'Nothing added. Start over, or add from the menu.'}</p>
          {added.map((a, k) => <div key={`${a.id}-${k}`} className="between deck-line"><span>{a.name}</span><span className="price">{rupees(a.price)}</span></div>)}
        </section>
        <button className="btn btn-primary btn-block" onClick={onClose}>Back to the pass</button>
        <button className="btn btn-ghost btn-block" onClick={() => { setI(0); setAdded([]) }}>Start over</button>
      </div>}
    </div>,
    document.body,
  )
}

function Glass({ item }: { item: MenuItem }) {
  const { liquid, foam } = item.kind === 'soft' ? zeroPour(item.name) : pour(item)
  return (
    <div className="glass">
      <div className="glass-liquid" style={{ background: liquid }}>
        <span className="glass-foam" style={{ background: foam }} />
        <span className="glass-bubble" style={{ left: '30%', animationDelay: '0.6s' }} />
        <span className="glass-bubble" style={{ left: '62%', animationDelay: '1.3s' }} />
      </div>
      <span className="glass-shine" />
    </div>
  )
}

function Plate() {
  return (
    <div className="plate" aria-hidden="true">
      <span className="plate-food" />
      <span className="plate-steam" /><span className="plate-steam" style={{ left: '56%', animationDelay: '0.7s' }} />
    </div>
  )
}
