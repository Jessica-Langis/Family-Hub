import { useState, useEffect, useCallback } from 'react'
import { SCRIPTS, apiFetch } from '../api/scripts'

// ── The family calendar, `days` days ahead from today ──────────────────
// Refreshes every 15 minutes and when the screen wakes. A failed load
// keeps the last good calendar (`failed` says the latest try didn't work).
const REFRESH_MS = 15 * 60 * 1000

export default function useCalendarDays(days) {
  const [calDays, setCalDays] = useState([])
  const [loadedAt, setLoadedAt] = useState(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = await apiFetch(`${SCRIPTS.CHORES}?type=upcoming&days=${days}`).then(r => r.json())
      if (!Array.isArray(data)) throw new Error(data?.error || 'unexpected calendar response')
      setCalDays(data)
      setLoadedAt(Date.now())
      setFailed(false)
    } catch (e) {
      console.error('calendar load', e)
      setFailed(true)
    }
  }, [days])

  useEffect(() => {
    load()
    const id = setInterval(load, REFRESH_MS)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && (!loadedAt || Date.now() - loadedAt > REFRESH_MS)) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load, loadedAt])

  return { calDays, loaded: !!loadedAt, failed }
}
