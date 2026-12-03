import { useEffect } from 'react'

// ── Keep the screen on while something's open ─────────────────────────
// Asks the browser not to dim or lock the screen (the Screen Wake Lock
// API: Chrome, Edge, Safari 16.4+) for as long as the calling component
// is on screen and `on` is true. The browser drops the lock whenever the
// page is hidden, so it's asked for again when the page comes back.
// Where the API isn't there, or the request is refused (battery saver),
// nothing happens — the screen just dims as it normally would.
export default function useWakeLock(on = true) {
  useEffect(() => {
    if (!on || typeof navigator === 'undefined' || !navigator.wakeLock) return
    let lock = null
    let done = false
    const request = async () => {
      if (done || document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (done) lock.release().catch(() => {})
      } catch { lock = null }
    }
    const onVisible = () => { if (document.visibilityState === 'visible' && (!lock || lock.released)) request() }
    request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      done = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => {})
    }
  }, [on])
}
