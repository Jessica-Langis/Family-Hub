import { useState, useEffect, useCallback, useRef } from 'react'
import { SCRIPTS, getList } from '../api/scripts'

// ── The family calendar, `days` days ahead from today ──────────────────
// Refreshes every 15 minutes and when the screen wakes. A failed load
// keeps the last good calendar (`failed` says the latest try didn't work;
// `loadedAt` is the last one that did). Only the newest load's answer is
// used, so a slow older one can't replace a newer calendar.
const REFRESH_MS = 15 * 60 * 1000

export default function useCalendarDays(days) {
  const [calDays, setCalDays] = useState([])
  const [loadedAt, setLoadedAt] = useState(null)
  const [failed, setFailed] = useState(false)
  const seq = useRef(0)

  const load = useCallback(async () => {
    const mine = ++seq.current
    try {
      const data = await getList(`${SCRIPTS.CHORES}?type=upcoming&days=${days}`)
      if (mine !== seq.current) return
      setCalDays(data)
      setLoadedAt(Date.now())
      setFailed(false)
    } catch (e) {
      console.warn('calendar load failed:', e.message)
      if (mine === seq.current) setFailed(true)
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

  return { calDays, loaded: !!loadedAt, loadedAt: loadedAt || 0, failed }
}
