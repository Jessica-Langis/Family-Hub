import { useState, useEffect, useCallback, useRef } from 'react'
import { SCRIPTS, getList } from '../api/scripts'
import useStaleRefresh from '../api/useStaleRefresh'
import { onSaved } from '../api/saved'

// ── The family calendar, `days` days ahead from today ──────────────────
// Refreshes every 15 minutes, and when the screen is back on and it's
// more than a minute old. A failed load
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

  // An event added from the Add sheet
  useEffect(() => onSaved('calendar', load), [load])

  // Back on screen (tab opened, screen woken, screensaver closed) and older
  // than a minute: load again
  useStaleRefresh(load, loadedAt || 0)

  return { calDays, loaded: !!loadedAt, loadedAt: loadedAt || 0, failed }
}
