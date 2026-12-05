import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useApp } from '../lib/app'

export function Logo() {
  return <Link to="/" className="logo" aria-label="Brew Port home">Brew<span>Port</span></Link>
}

export function TopBar({ right }: { right?: ReactNode }) {
  return <header className="topbar"><Logo />{right && <div className="muted" style={{ fontSize: '0.95rem', textAlign: 'right' }}>{right}</div>}</header>
}

export function Tabs() {
  const tabs = [['/plan', 'Plan'], ['/passport', 'Passport'], ['/discover', 'Discover'], ['/events', 'Events']]
  return (
    <nav className="tabs" aria-label="Main">
      {tabs.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
    </nav>
  )
}

export function Screen({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  const { toastMsg } = useApp()
  return (
    <div className="app">
      <motion.main className="screen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
        {children}
        <p className="demo-note">Case-study demo · sample breweries · not a real service</p>
      </motion.main>
      {tabs && <Tabs />}
      <AnimatePresence>
        {toastMsg && (
          <motion.div className="toast" role="status" key={toastMsg}
            initial={{ opacity: 0, y: 12, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 8, x: '-50%' }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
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
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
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
