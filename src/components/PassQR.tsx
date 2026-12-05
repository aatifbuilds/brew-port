// A guest's own pass at the table: a real QR code (table code + guest) staff scan for that guest's rounds,
// with the guest's drinks, food and running total. Only their own order, never anyone else's.
import { useMemo } from 'react'
import qrcode from 'qrcode-generator'
import { rupees } from '../lib/reco'

export function PassQR({ value, name, seat, of, drinks, food, total, date }: {
  value: string; name: string; seat: number; of: number; drinks: string; food: string; total: number; date: string
}) {
  const cells = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(value); q.make()
    const n = q.getModuleCount(), on: [number, number][] = []
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) on.push([c, r])
    return { n, on }
  }, [value])
  return (
    <section className="on-lime passqr" aria-label="Your pass">
      <div className="passqr-code">
        <svg viewBox={`-2 -2 ${cells.n + 4} ${cells.n + 4}`} role="img" aria-label={`QR code for ${name}'s orders`}>
          <rect x="-2" y="-2" width={cells.n + 4} height={cells.n + 4} fill="#FFFDF8" />
          <path d={cells.on.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')} fill="#1A1208" />
        </svg>
        <svg className="passqr-stamp" viewBox="0 0 120 120" aria-hidden="true">
          <defs><path id="passqr-arc" d="M60 100 A40 40 0 1 1 60 20 A40 40 0 1 1 60 100" /></defs>
          <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="3" />
          <circle cx="60" cy="60" r="32" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <text fontFamily="Instrument Sans, sans-serif" fontWeight="700" fontSize="9" letterSpacing="1.6" fill="currentColor"><textPath href="#passqr-arc" startOffset="50%" textAnchor="middle">POURPORT · BENGALURU · POURPORT</textPath></text>
          <text x="60" y="62" textAnchor="middle" fontFamily="Unbounded, sans-serif" fontWeight="900" fontSize="13" fill="currentColor">ENTRY</text>
          <text x="60" y="76" textAnchor="middle" fontFamily="Instrument Sans, sans-serif" fontWeight="700" fontSize="7.5" letterSpacing="0.8" fill="currentColor">{date}</text>
        </svg>
      </div>
      <p className="passqr-who">{name} · seat {seat} of {of}</p>
      <p className="muted small passqr-hint">Staff scan this for your rounds. It carries only your order.</p>
      <dl className="passqr-rows">
        <div><dt>Drinks</dt><dd>{drinks || 'Nothing yet'}</dd></div>
        <div><dt>Food</dt><dd>{food || 'Nothing yet'}</dd></div>
        <div><dt>So far</dt><dd className="price">{rupees(total)}</dd></div>
      </dl>
    </section>
  )
}
