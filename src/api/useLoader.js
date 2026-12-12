import { useState, useEffect, useCallback, useRef } from 'react'
import useStaleRefresh from './useStaleRefresh'

// ── Load something, honestly (Phase 0.4) ──────────────────────────────
// For screens with their own loader (useHubTable does the same for hub
// tables). `fetcher` resolves the data or throws.
//   - A failed load keeps what's showing; `loadFailed` says the latest
//     try didn't work, `loadedAt` is the last one that did (for <AsOf>).
//   - Only the newest load's answer is used, so a slow older one can't
//     put back data a newer one already replaced.
//   - status: 'loading' until the first answer, then 'ok', or 'error'
//     if nothing has ever loaded.
// `fetcher` should be stable (useCallback); a new one loads again.
export default function useLoader(fetcher, initial) {
  const [data, setData] = useState(initial)
  const [status, setStatus] = useState('loading')
  const [loadedAt, setLoadedAt] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const seq = useRef(0)

  const reload = useCallback(async () => {
    const mine = ++seq.current
    try {
      const d = await fetcher()
      if (mine !== seq.current) return
      setData(d)
      setStatus('ok')
      setLoadedAt(Date.now())
      setLoadFailed(false)
    } catch (e) {
      console.warn('load failed:', e?.message || e)
      if (mine !== seq.current) return
      setLoadFailed(true)
      setStatus(s => (s === 'ok' ? 'ok' : 'error'))
    }
  }, [fetcher])

  useEffect(() => { reload() }, [reload])
  useStaleRefresh(reload, loadedAt)

  return { data, setData, status, loadedAt, loadFailed, reload }
}
