import { useState } from 'react'
import { useApp } from '../lib/app'
import { NEW_PROFILE } from '../lib/profile'
import { Sheet } from './Shell'

/** The only thing a first-timer fills in: a first name and "21 or over?". The taste quiz is optional, later. */
export function QuickEntryForm({ cta, onSaved, hint = 'Your crew sees it on the vote and the table pass.' }: { cta: string; onSaved: () => void | Promise<void>; hint?: string }) {
  const { saveProfile } = useApp()
  const [name, setName] = useState('')
  const [adult, setAdult] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const ready = !!name.trim() && adult !== null

  async function submit() {
    if (!ready) return
    setSaving(true); setErr(null)
    try {
      await saveProfile({ ...NEW_PROFILE, name: name.trim(), adult: adult! })
      await onSaved()
    } catch (e) { setErr((e as Error).message); setSaving(false) }
  }

  return (
    <form className="stack-l" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="field">
        <label htmlFor="qe-name">Your first name</label>
        <input id="qe-name" className="input" autoComplete="given-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <p className="muted small">{hint}</p>
      </div>
      <div className="field">
        <span className="flabel" id="qe-age">Are you 21 or over?</span>
        <div className="seg" role="group" aria-labelledby="qe-age">
          <button type="button" aria-pressed={adult === true} onClick={() => setAdult(true)}>Yes</button>
          <button type="button" aria-pressed={adult === false} onClick={() => setAdult(false)}>No</button>
        </div>
        <p className="muted small">The legal drinking age here is 21. Under 21, you still get food, soft drinks and events.</p>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <button type="submit" className="btn btn-primary btn-block" disabled={!ready || saving}>{saving ? 'Saving…' : cta}</button>
      <p className="muted small" style={{ textAlign: 'center' }}>No app, no sign-up, no phone number.</p>
    </form>
  )
}

/** Opens when an action needs a name first; runs the action once the name is saved. */
export function QuickEntrySheet({ action, onClose, title, cta, hint }: { action: (() => unknown) | null; onClose: () => void; title: string; cta: string; hint?: string }) {
  const { profile } = useApp()
  return (
    <Sheet open={!!action && !profile} onClose={onClose} title={title}>
      <QuickEntryForm cta={cta} hint={hint} onSaved={async () => { const run = action; onClose(); await run?.() }} />
    </Sheet>
  )
}
