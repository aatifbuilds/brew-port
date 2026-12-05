import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

export interface Watch { table: string; filter?: string }

/**
 * Runs `load`, then runs it again whenever a watched table changes (Supabase Realtime).
 * Changes arrive as a nudge to re-read, so the screen always shows what the database allows
 * this user to see. A 20 s poll backs up a dropped socket on weak venue Wi-Fi.
 */
export function useLive<T>(load: () => Promise<T>, watches: Watch[], deps: unknown[]): { data: T | undefined; error: string | null; reload: () => void } {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const loadRef = useRef(load)
  useLayoutEffect(() => { loadRef.current = load })
  const timer = useRef<number | undefined>(undefined)
  const seq = useRef(0)

  // Each read gets a number; a slow older read never overwrites a newer one.
  const reload = useCallback(() => {
    const mine = ++seq.current
    loadRef.current()
      .then((d) => { if (mine === seq.current) { setData(d); setError(null) } })
      .catch((e: Error) => { if (mine === seq.current) setError(e.message) })
  }, [])

  const key = JSON.stringify(watches)
  useEffect(() => {
    reload()
    const nudge = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(reload, 120) }
    const channel = supabase.channel(`live-${key}-${Math.random().toString(36).slice(2, 8)}`)
    for (const w of watches) {
      channel.on('postgres_changes' as never, { event: '*', schema: 'public', table: w.table, ...(w.filter ? { filter: w.filter } : {}) } as never, nudge)
    }
    // Read again once the subscription is live, so nothing committed in between is missed.
    channel.subscribe((status) => { if (status === 'SUBSCRIBED') reload() })
    const poll = window.setInterval(reload, 20000)
    const onFocus = () => reload()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearTimeout(timer.current); window.clearInterval(poll)
      window.removeEventListener('focus', onFocus)
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reload, ...deps])

  return { data, error, reload }
}
