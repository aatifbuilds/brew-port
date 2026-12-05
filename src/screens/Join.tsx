import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Screen, TopBar } from '../components/Shell'
import { TasteBars } from '../components/craft'
import { useApp } from '../lib/app'
import { tasteSummary } from '../lib/reco'
import type { Diet, Profile } from '../lib/types'

type Draft = Omit<Profile, 'id'>
type Step = 'welcome' | 'age' | 'name' | 'drink' | 'quiz' | 'food' | 'card'
const START: Draft = { name: '', adult: true, fruity: 3, sour: 2, bitter: 2, roasty: 2, diet: 'nonveg', spice: 1, allergies: [], no_alcohol: false }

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
  // DEV only: ?story=<step>[&q=n] opens a step directly for design review (nothing is saved).
  const story = import.meta.env.DEV ? (params.get('story') as Step | null) : null
  const [step, setStep] = useState<Step>(story ?? (profile ? 'card' : 'welcome'))
  const [d, setD] = useState<Draft>(profile ? { ...profile } : import.meta.env.DEV && story ? { ...START, name: 'Asha', fruity: 5, sour: 3, allergies: ['nuts'] } : START)
  const [q, setQ] = useState(() => (import.meta.env.DEV && story === 'quiz' ? Number(params.get('q') ?? 0) : 0))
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

  const progress = { welcome: 0, age: 1, name: 2, drink: 3, quiz: 4 + q, food: 8, card: 9 }[step]

  return (
    <Screen tabs={false}>
      <TopBar right={fromLink ? 'Opened from a link' : undefined} />
      <div className="progress" aria-hidden="true">
        <motion.div animate={{ scaleX: progress / 9 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step + q} className="stack-l"
          initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}>

          {step === 'welcome' && <>
            <h1>{fromLink ? 'Your crew is picking a brewery.' : 'Plan a brewery night with your crew.'}</h1>
            <p className="lead">{fromLink
              ? 'Answer a few quick taste questions so the picks fit you too. No app, no sign-up.'
              : 'Pick a brewery with your crew from one WhatsApp link, pre-order the first round, and collect a stamp at every brewery in Bengaluru.'}</p>
            <div className="panel">
              <p><strong>About 30 seconds.</strong> A few taste cards and your food rules. No sign-up to vote.</p>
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
              <input id="nm" className="input" autoComplete="given-name" maxLength={40} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && d.name.trim()) setStep(d.adult ? 'drink' : 'food') }} />
            </div>
            <button className="btn btn-primary btn-block" disabled={!d.name.trim()} onClick={() => { setD({ ...d, name: d.name.trim() }); setStep(d.adult ? 'drink' : 'food') }}>Continue</button>
          </>}

          {step === 'drink' && <>
            <h1>What are you drinking?</h1>
            <p className="lead">Either way you get the same nights, tables and stamps. We only change what we suggest.</p>
            <div className="stack">
              <button className="choice" onClick={() => { setD({ ...d, no_alcohol: false }); setQ(0); setStep('quiz') }}>
                <span className="choice-label">Beer, mostly</span>
                <span className="muted">Four quick cards on what you like in a glass</span>
              </button>
              <button className="choice" onClick={() => { setD({ ...d, no_alcohol: true }); setStep('food') }}>
                <span className="choice-label">Nothing alcoholic</span>
                <span className="muted">Zero-proof drinks and food, no beer suggestions</span>
              </button>
            </div>
          </>}

          {step === 'quiz' && <>
            <h1>{QUIZ[q].title}</h1>
            <p className="lead">{QUIZ[q].hint} <span className="code nowrap">Card {q + 1} of {QUIZ.length}.</span></p>
            <div className="stack">
              {QUIZ[q].options.map((o) => (
                <button key={o.label} className="choice"
                  onClick={() => { setD(o.apply(d)); if (q < QUIZ.length - 1) setQ(q + 1); else setStep('food') }}>
                  <span className="choice-label">{o.label}</span>
                  <span className="muted">{o.sub}</span>
                </button>
              ))}
            </div>
            <div className="between">
              <button className="linkbtn" onClick={() => (q > 0 ? setQ(q - 1) : setStep('drink'))}>Back</button>
              <button className="linkbtn" onClick={() => { setD({ ...d, no_alcohol: true }); setStep('food') }}>I don't drink alcohol</button>
            </div>
          </>}

          {step === 'food' && <>
            <h1>Your food rules.</h1>
            <div className="field">
              <span className="flabel">I eat</span>
              <div className="seg" role="group" aria-label="Diet">
                {([['veg', 'Veg'], ['egg', 'Egg + veg'], ['nonveg', 'Non-veg']] as [Diet, string][]).map(([v, l]) => (
                  <button key={v} aria-pressed={d.diet === v} onClick={() => setD({ ...d, diet: v })}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="flabel">Spice</span>
              <div className="seg" role="group" aria-label="Spice level">
                {['Mild', 'Medium', 'Hot', 'Andhra'].map((l, i) => (
                  <button key={l} aria-pressed={d.spice === i} onClick={() => setD({ ...d, spice: i })}>{l}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="flabel">Allergies (we hide dishes with these)</span>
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
            <div className="on-lime taste-card stack-l">
              <div className="between"><h2 className="h-sec">Your taste</h2>{!d.adult || d.no_alcohol ? <span className="tag">Food + soft drinks</span> : null}</div>
              <p className="taste-sum">{d.no_alcohol || !d.adult ? 'Great food, zero-proof drinks' : tasteSummary(d)}</p>
              {d.adult && !d.no_alcohol && <TasteBars t={d} />}
              <p className="muted small">{d.diet === 'veg' ? 'Vegetarian' : d.diet === 'egg' ? 'Egg + veg' : 'Eats everything'} · spice {['mild', 'medium', 'hot', 'Andhra-hot'][d.spice]}{d.allergies.length ? ` · no ${d.allergies.join(', ')}` : ''}</p>
            </div>
            <button className="btn btn-primary btn-block" onClick={() => nav(next, { replace: true })}>{fromLink ? 'Go to the vote' : 'Find a brewery'}</button>
            {profile && d.adult && <button className="linkbtn" onClick={() => { setD({ ...d, no_alcohol: false }); setStep('quiz'); setQ(0) }}>Retake the quiz</button>}
          </>}
        </motion.div>
      </AnimatePresence>
    </Screen>
  )
}
