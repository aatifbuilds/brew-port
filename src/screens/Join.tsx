import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Screen, TopBar } from '../components/Shell'
import { TasteBars } from '../components/craft'
import { useApp } from '../lib/app'
import { tasteSummary } from '../lib/reco'
import type { Diet, Profile } from '../lib/types'

type Draft = Omit<Profile, 'id'>
const START: Draft = { name: '', adult: true, fruity: 3, sour: 2, bitter: 2, roasty: 2, diet: 'nonveg', spice: 2, allergies: [], no_alcohol: false }

interface Q { key: string; title: string; hint: string; options: { label: string; sub: string; apply: (d: Draft) => Draft }[] }
const QUIZ: Q[] = [
  { key: 'fruity', title: 'Mango and citrus in your glass?', hint: 'Think hazy IPA or a witbier.', options: [
    { label: 'Yes, bring it', sub: 'Juicy, hazy', apply: (d) => ({ ...d, fruity: 5 }) },
    { label: 'A little', sub: 'A hint is nice', apply: (d) => ({ ...d, fruity: 3 }) },
    { label: 'Not for me', sub: 'Keep it clean', apply: (d) => ({ ...d, fruity: 1 }) },
  ] },
  { key: 'sour', title: 'How do you feel about sour?', hint: 'Goses and fruited sours, tart like kokum.', options: [
    { label: 'Love it', sub: 'The tarter the better', apply: (d) => ({ ...d, sour: 5 }) },
    { label: 'Curious', sub: 'I’d try one', apply: (d) => ({ ...d, sour: 3 }) },
    { label: 'Skip sour', sub: 'No thanks', apply: (d) => ({ ...d, sour: 0 }) },
  ] },
  { key: 'bitter', title: 'And bitterness?', hint: 'The hoppy bite of an IPA.', options: [
    { label: 'Hop me up', sub: 'Big and bitter', apply: (d) => ({ ...d, bitter: 5 }) },
    { label: 'Balanced', sub: 'Some bite', apply: (d) => ({ ...d, bitter: 3 }) },
    { label: 'Easy on it', sub: 'Smooth, soft', apply: (d) => ({ ...d, bitter: 1 }) },
  ] },
  { key: 'roasty', title: 'Light or dark?', hint: 'Lagers and wheats, or stouts and porters.', options: [
    { label: 'Light', sub: 'Crisp, golden', apply: (d) => ({ ...d, roasty: 0 }) },
    { label: 'Either', sub: 'Depends on the night', apply: (d) => ({ ...d, roasty: 2 }) },
    { label: 'Dark', sub: 'Coffee, cocoa', apply: (d) => ({ ...d, roasty: 5 }) },
  ] },
]

export default function Join() {
  const { saveProfile, profile } = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/discover'
  const [step, setStep] = useState<'welcome' | 'age' | 'name' | 'quiz' | 'food' | 'card'>(profile ? 'card' : 'welcome')
  const [d, setD] = useState<Draft>(profile ? { ...profile } : START)
  const [q, setQ] = useState(0)
  const [dob, setDob] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const fromLink = next.startsWith('/n/')
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10))

  function checkAge() {
    if (!dob) { setErr('Enter your date of birth'); return }
    const born = new Date(dob), now = new Date()
    let age = now.getFullYear() - born.getFullYear()
    if (now < new Date(now.getFullYear(), born.getMonth(), born.getDate())) age--
    if (isNaN(age) || age < 10 || age > 110) { setErr('That date doesn’t look right'); return }
    setErr(null)
    setD({ ...d, adult: age >= 21 })
    setStep('name')
  }

  async function finish() {
    setSaving(true); setErr(null)
    try { await saveProfile(d); setStep('card') } catch (e) { setErr((e as Error).message) } finally { setSaving(false) }
  }

  const progress = { welcome: 0, age: 1, name: 2, quiz: 3 + q, food: 7, card: 8 }[step]

  return (
    <Screen tabs={false}>
      <TopBar right={fromLink ? 'Opened from a link' : undefined} />
      <div className="track" aria-hidden="true" style={{ height: 4, background: 'var(--ground-3)', borderRadius: 99, overflow: 'hidden' }}>
        <motion.div style={{ height: '100%', background: 'var(--amber)', transformOrigin: 'left' }} animate={{ scaleX: progress / 8 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step + q} className="stack-l"
          initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>

          {step === 'welcome' && <>
            <h1>{fromLink ? 'Your crew is picking a brewery.' : 'Plan the night, not the table.'}</h1>
            <p className="lead">{fromLink
              ? 'Answer four quick taste questions so the picks fit you too. No app, no phone number.'
              : 'Pick a brewery with your crew from one WhatsApp link, pre-order the first round, and collect a stamp at every brewery in Bengaluru.'}</p>
            <div className="paper stack">
              <p className="kicker">Takes about 30 seconds</p>
              <p>Four taste cards, your food rules, done. We never ask for your phone number.</p>
            </div>
            <button className="btn btn-primary btn-block" onClick={() => setStep('age')}>Start with my taste</button>
          </>}

          {step === 'age' && <>
            <h1>First, your age.</h1>
            <p className="lead">Karnataka's legal drinking age is 21. Under 21, you'll still see food, soft drinks and events.</p>
            <div className="field">
              <label htmlFor="dob">Date of birth</label>
              <input id="dob" className="input" type="date" value={dob} max={todayIso} onChange={(e) => setDob(e.target.value)} />
            </div>
            {err && <p className="error" role="alert">{err}</p>}
            <button className="btn btn-primary btn-block" onClick={checkAge}>Continue</button>
          </>}

          {step === 'name' && <>
            <h1>What should your crew call you?</h1>
            <p className="lead">Just a first name. It shows on the vote and the table pass.</p>
            <div className="field">
              <label htmlFor="nm">First name</label>
              <input id="nm" className="input" autoComplete="given-name" maxLength={40} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && d.name.trim()) setStep(d.adult ? 'quiz' : 'food') }} />
            </div>
            <button className="btn btn-primary btn-block" disabled={!d.name.trim()} onClick={() => { setD({ ...d, name: d.name.trim() }); setStep(d.adult ? 'quiz' : 'food') }}>Continue</button>
          </>}

          {step === 'quiz' && <>
            <p className="kicker">Taste card {q + 1} of {QUIZ.length}</p>
            <h1>{QUIZ[q].title}</h1>
            <p className="lead">{QUIZ[q].hint}</p>
            <div className="stack">
              {QUIZ[q].options.map((o) => (
                <button key={o.label} className="paper card-link" style={{ textAlign: 'left', border: 0, cursor: 'pointer', padding: '18px 20px' }}
                  onClick={() => { setD(o.apply(d)); if (q < QUIZ.length - 1) setQ(q + 1); else setStep('food') }}>
                  <span style={{ display: 'block', fontFamily: 'var(--display)', fontWeight: 800, fontSize: '1.6rem', lineHeight: 1 }}>{o.label}</span>
                  <span className="muted" style={{ fontSize: '0.95rem' }}>{o.sub}</span>
                </button>
              ))}
            </div>
            <div className="between">
              <button className="linkbtn" onClick={() => (q > 0 ? setQ(q - 1) : setStep('name'))}>Back</button>
              <button className="linkbtn" onClick={() => { setD({ ...d, no_alcohol: true }); setStep('food') }}>I don't drink alcohol</button>
            </div>
          </>}

          {step === 'food' && <>
            <p className="kicker">Last card</p>
            <h1>Your food rules.</h1>
            <div className="field">
              <span className="kicker" style={{ textTransform: 'none', letterSpacing: 0, fontSize: '0.92rem' }}>I eat</span>
              <div className="seg" role="group" aria-label="Diet">
                {([['veg', 'Veg'], ['egg', 'Egg + veg'], ['nonveg', 'Non-veg']] as [Diet, string][]).map(([v, l]) => (
                  <button key={v} aria-pressed={d.diet === v} onClick={() => setD({ ...d, diet: v })}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="kicker" style={{ textTransform: 'none', letterSpacing: 0, fontSize: '0.92rem' }}>Spice</span>
              <div className="seg" role="group" aria-label="Spice level">
                {['Mild', 'Medium', 'Hot', 'Andhra'].map((l, i) => (
                  <button key={l} aria-pressed={d.spice === i} onClick={() => setD({ ...d, spice: i })}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="kicker" style={{ textTransform: 'none', letterSpacing: 0, fontSize: '0.92rem' }}>Allergies (never shown to you)</span>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                {['nuts', 'gluten', 'dairy'].map((a) => (
                  <button key={a} className="chip" aria-pressed={d.allergies.includes(a)} style={{ textTransform: 'capitalize' }}
                    onClick={() => setD({ ...d, allergies: d.allergies.includes(a) ? d.allergies.filter((x) => x !== a) : [...d.allergies, a] })}>{a}</button>
                ))}
              </div>
            </div>
            {err && <p className="error" role="alert">{err}</p>}
            <button className="btn btn-primary btn-block" disabled={saving} onClick={finish}>{saving ? 'Saving…' : 'Make my taste card'}</button>
          </>}

          {step === 'card' && <>
            <h1>{d.name}'s taste card</h1>
            <div className="paper stack-l">
              <div className="between"><h2>Your taste</h2>{!d.adult || d.no_alcohol ? <span className="tag">Food + soft drinks</span> : null}</div>
              <p style={{ fontWeight: 700, fontSize: '1.15rem' }}>{d.no_alcohol || !d.adult ? 'Great food, zero-proof drinks' : tasteSummary(d)}</p>
              {d.adult && !d.no_alcohol && <TasteBars t={d} />}
              <p className="muted" style={{ fontSize: '0.92rem' }}>{d.diet === 'veg' ? 'Vegetarian' : d.diet === 'egg' ? 'Egg + veg' : 'Eats everything'} · spice {['mild', 'medium', 'hot', 'Andhra-hot'][d.spice]}{d.allergies.length ? ` · no ${d.allergies.join(', ')}` : ''}</p>
            </div>
            <button className="btn btn-primary btn-block" onClick={() => nav(next, { replace: true })}>{fromLink ? 'Go to the vote' : 'Find a brewery'}</button>
            {profile && <button className="linkbtn" onClick={() => { setStep('quiz'); setQ(0) }}>Retake the quiz</button>}
          </>}
        </motion.div>
      </AnimatePresence>
    </Screen>
  )
}
