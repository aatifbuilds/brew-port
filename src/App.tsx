import { lazy, Suspense, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { InkDefs, Spinner } from './components/craft'
import { QuickEntryForm } from './components/QuickEntry'
import { Screen, TopBar } from './components/Shell'
import { AppProvider, useApp } from './lib/app'
import { configured } from './lib/supabase'
import Brewery from './screens/Brewery'
import Console from './screens/Console'
import Discover from './screens/Discover'
import { Events, Home, Profile } from './screens/Extras'
import Join from './screens/Join'
import Night from './screens/Night'
import Passport from './screens/Passport'
import { PlanHome, PlanNew } from './screens/Plan'

// DEV-only design mock of the planned phone check at booking; dropped from the live build.
const Verify = import.meta.env.DEV ? lazy(() => import('./screens/Verify')) : null

/* Planning needs a name on the night, nothing more. The taste quiz stays optional. */
function NeedsProfile({ children }: { children: ReactNode }) {
  const { profile } = useApp()
  if (profile) return <>{children}</>
  return (
    <Screen>
      <TopBar />
      <div className="stack"><h1>Plan a night for your crew.</h1><p className="lead">Pick a few breweries, send one link to the group, and everyone votes.</p></div>
      <QuickEntryForm cta="Start planning" onSaved={() => {}} />
    </Screen>
  )
}

/* A fresh screen per night id, so one night's data never flashes on another's link. */
function NightRoute() {
  const { id } = useParams()
  return <Night key={id} />
}

function Gate() {
  const { ready, error } = useApp()
  if (!ready) return <div className="app"><Spinner /></div>
  if (error) return (
    <div className="app"><main className="screen">
      <h1>Can't reach PourPort</h1>
      <p className="lead">Check your connection and try again.</p>
      <p className="error">{error}</p>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
    </main></div>
  )
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/join" element={<Join />} />
      <Route path="/discover" element={<Discover />} />
      <Route path="/b/:id" element={<Brewery />} />
      <Route path="/plan" element={<NeedsProfile><PlanHome /></NeedsProfile>} />
      <Route path="/plan/new" element={<NeedsProfile><PlanNew /></NeedsProfile>} />
      <Route path="/n/:id" element={<NightRoute />} />
      <Route path="/passport" element={<Passport />} />
      <Route path="/events" element={<Events />} />
      <Route path="/me" element={<Profile />} />
      <Route path="/staff" element={<Console />} />
      {Verify && <Route path="/verify" element={<Suspense fallback={<Spinner />}><Verify /></Suspense>} />}
      <Route path="/console" element={<Navigate to="/staff" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  if (!configured) return (
    <div className="app"><main className="screen">
      <h1>PourPort isn't configured</h1>
      <p className="lead">Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local (see supabase/README.md).</p>
    </main></div>
  )
  return (
    <HashRouter>
      <InkDefs />
      <AppProvider><Gate /></AppProvider>
    </HashRouter>
  )
}
