import { useEffect, useRef } from 'react'

// ── Catch up when someone comes back (Phase 0.5) ───────────────────────
// A kiosk or phone can sit for hours. When a tab is opened, the screen
// wakes, or the screensaver is dismissed, anything on screen that was
// loaded more than STALE_MS ago is loaded again — so a change made on
// another device shows up the moment someone looks, without every
// screen polling. Loads that happen together go out as one request
// (api/scripts.js).
//
// Use it next to a loader: useStaleRefresh(reload, loadedAt).
// `loadedAt` is the last load that worked (0 = none yet); a screen still
// on its first load counts as loaded at mount, so waking never starts a
// second copy of a load that's already under way.
export const STALE_MS = 60 * 1000

// Ask every screen to catch up (each only does so if it's stale)
export function requestRefresh() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('fh-refresh'))
}

export default function useStaleRefresh(reload, loadedAt) {
  const latest = useRef({ reload, loadedAt })
  latest.current = { reload, loadedAt }
  const mountedAt = useRef(Date.now())

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'hidden') return
      const { reload: go, loadedAt: at } = latest.current
      if (Date.now() - (at || mountedAt.current) > STALE_MS) go()
    }
    window.addEventListener('fh-refresh', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.removeEventListener('fh-refresh', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
}
