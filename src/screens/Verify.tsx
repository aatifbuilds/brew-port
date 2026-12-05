// DEV-only design mock of the planned phone check at booking (#/verify?story=phone|code).
// Not wired to any sign-in: the live build never includes this screen (see the lazy route in App.tsx).
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Screen, TopBar } from '../components/Shell'

export default function Verify() {
  const [params] = useSearchParams()
  const [step, setStep] = useState(params.get('story') === 'code' ? 'code' : 'phone')
  const [phone, setPhone] = useState(params.get('story') === 'code' ? '98450 12210' : '')
  const digits = params.get('story') === 'code' ? ['4', '8', '1', '', '', ''] : ['', '', '', '', '', '']
  return (
    <Screen tabs={false}>
      <TopBar right={<Link to="/plan/new?b=copperline&book=1" className="linkbtn">Back</Link>} />
      {step === 'phone' ? <>
        <div className="stack" style={{ gap: 6 }}>
          <p className="kicker">Copperline Brewing · Today, 8:30 PM · 6 people</p>
          <h1>Verify your number to hold the table</h1>
          <p className="lead">The brewery needs one contact for the booking. Voting from a link never needs this.</p>
        </div>
        <div className="field">
          <label htmlFor="ph">Mobile number</label>
          <div className="phone-field"><span className="cc">+91</span><input id="ph" className="input" inputMode="numeric" autoComplete="tel-national" placeholder="98450 12210" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        </div>
        <button className="btn btn-primary btn-block" onClick={() => setStep('code')}>Send code</button>
        <div className="panel stack" style={{ gap: 6 }}>
          <strong>Why we ask</strong>
          <p className="muted small">To hold your table and to keep your passport and stamps if you change phones. Only the brewery you book sees it. Never sold, never for ads.</p>
        </div>
      </> : <>
        <div className="stack" style={{ gap: 6 }}>
          <h1>Enter the code</h1>
          <p className="lead">We sent a 6-digit code to +91 {phone || '98450 12210'}.</p>
        </div>
        <div className="otp" role="group" aria-label="6-digit code">
          {digits.map((v, i) => <input key={i} className="otp-box" inputMode="numeric" maxLength={1} defaultValue={v} aria-label={`Digit ${i + 1}`} />)}
        </div>
        <Link className="btn btn-primary btn-block" to="/n/story-closed">Verify and hold the table</Link>
        <div className="between"><button className="linkbtn" onClick={() => setStep('phone')}>Change number</button><span className="muted small">Resend in 0:24</span></div>
      </>}
    </Screen>
  )
}
