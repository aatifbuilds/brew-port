import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ensureSession, rpc, supabase } from './supabase'
import { clearLiveCache } from './live'
import type { Brewery, EventRow, MenuItem, Profile } from './types'

interface AppState {
  ready: boolean
  error: string | null
  uid: string | null
  profile: Profile | null
  breweries: Brewery[]
  menu: MenuItem[]
  events: EventRow[]
  brewery: (id: string | null | undefined) => Brewery | undefined
  item: (id: string) => MenuItem | undefined
  saveProfile: (p: Omit<Profile, 'id'>) => Promise<void>
  resetProfile: () => Promise<void>
  toast: (msg: string) => void
  toastMsg: string | null
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [breweries, setBreweries] = useState<Brewery[]>([])
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [events, setEvents] = useState<EventRow[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toastMsg, setToast] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      try {
        const id = await ensureSession()
        setUid(id)
        const [b, m, e, p] = await Promise.all([
          supabase.from('breweries').select('*').order('sort'),
          supabase.from('menu_items').select('*').order('sort'),
          supabase.from('events').select('*').order('starts_at'),
          supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
        ])
        const err = b.error || m.error || e.error || p.error
        if (err) throw err
        setBreweries(b.data as Brewery[]); setMenu(m.data as MenuItem[]); setEvents(e.data as EventRow[])
        setProfile((p.data as Profile) ?? null)
      } catch (e) {
        const msg = (e as Error).message
        setError(/rate limit|429|too many/i.test(msg) ? 'Lots of new guests on this network right now. Wait a minute and try again.' : msg)
      } finally {
        setReady(true)
        // Set by resetProfile just before the reload: confirm the delete on the fresh Home screen.
        if (sessionStorage.getItem('pp-deleted')) {
          sessionStorage.removeItem('pp-deleted')
          setToast('Your data was deleted')
          window.setTimeout(() => setToast(null), 3000)
        }
      }
    })()
  }, [])

  const saveProfile = useCallback(async (p: Omit<Profile, 'id'>) => {
    if (!uid) throw new Error('No session')
    const row = { ...p, id: uid }
    const { data, error } = await supabase.from('profiles').upsert(row).select().single()
    if (error) throw new Error(error.message)
    setProfile(data as Profile)
  }, [uid])

  const resetProfile = useCallback(async () => {
    // Removes the auth user on the server; everything else (nights hosted, votes, tickets, stamps) cascades.
    await rpc('delete_me', {})
    clearLiveCache()
    // No signOut(): the user no longer exists, so the server would answer 403. Clearing localStorage below
    // drops the saved session, and the reload starts a fresh anonymous one.
    localStorage.clear()
    sessionStorage.setItem('pp-deleted', '1')
    window.location.hash = '#/'
    window.location.reload()
  }, [])

  const toast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((m) => (m === msg ? null : m)), 2200)
  }, [])
  useEffect(() => {
    const clear = () => setToast(null)
    window.addEventListener('hashchange', clear)
    return () => window.removeEventListener('hashchange', clear)
  }, [])

  const value = useMemo<AppState>(() => {
    const bMap = new Map(breweries.map((b) => [b.id, b]))
    const iMap = new Map(menu.map((i) => [i.id, i]))
    return {
      ready, error, uid, profile, breweries, menu, events,
      brewery: (id) => (id ? bMap.get(id) : undefined),
      item: (id) => iMap.get(id),
      saveProfile, resetProfile, toast, toastMsg,
    }
  }, [ready, error, uid, profile, breweries, menu, events, saveProfile, resetProfile, toast, toastMsg])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside AppProvider')
  return v
}
