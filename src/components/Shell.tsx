import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useApp } from '../lib/app'

export function Logo() {
  return <Link to="/" className="logo" aria-label="PourPort home">Pour<span>Port</span></Link>
}

export function TopBar({ right }: { right?: ReactNode }) {
  return <header className="topbar"><Logo />{right && <div className="muted" style={{ fontSize: '0.95rem', textAlign: 'right' }}>{right}</div>}</header>
}

export function Tabs() {
  const tabs = [['/plan', 'Plan'], ['/passport', 'Passport'], ['/discover', 'Discover'], ['/events', 'Events'], ['/me', 'You']]
  return (
    <nav className="tabs" aria-label="Main">
      {tabs.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
    </nav>
  )
}

let firstScreen = true

export function Screen({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  const { toastMsg } = useApp()
  // One entrance per visit: blocks that arrive after the first 300ms (data replacing a skeleton)
  // are marked data-late and only fade in. Blocks already on screen are never touched, so nothing replays.
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = main.current
    if (!el) return
    // After a tap to a new screen (not on first load): name the page after its heading and move focus
    // there, so screen readers announce the new screen (WCAG 2.4.2, 2.4.3).
    const first = firstScreen
    firstScreen = false
    let named = false
    const announce = () => {
      const h1 = el.querySelector('h1')
      if (named || !h1) return
      named = true
      document.title = `${h1.textContent?.trim()} · PourPort`
      if (!first) { h1.tabIndex = -1; h1.focus({ preventScroll: true }) }
    }
    announce()
    const watch = new MutationObserver(announce)
    watch.observe(el, { childList: true, subtree: true })
    let obs: MutationObserver | undefined
    const t = window.setTimeout(() => {
      obs = new MutationObserver((records) => {
        for (const r of records) r.addedNodes.forEach((n) => { if (n instanceof HTMLElement) n.setAttribute('data-late', '') })
      })
      obs.observe(el, { childList: true })
    }, 300)
    return () => { window.clearTimeout(t); obs?.disconnect(); watch.disconnect() }
  }, [])
  return (
    <div className="app">
      <motion.main ref={main} className="screen" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}>
        {children}
      </motion.main>
      {tabs && <Tabs />}
      <AnimatePresence>
        {toastMsg && (
          <motion.div className="toast" role="status" key={toastMsg}
            initial={{ opacity: 0, y: 12, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 8, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
          <motion.div
            className="sheet paper" role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: '100%', x: '-50%' }} animate={{ y: 0, x: '-50%' }} exit={{ y: '100%', x: '-50%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) onClose() }}
          >
            <div className="grab" />
            <div className="between" style={{ marginBottom: 6 }}>
              <h2>{title}</h2>
              <button className="linkbtn" onClick={onClose}>Done</button>
            </div>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
