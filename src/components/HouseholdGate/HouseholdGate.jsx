import { useCallback, useEffect, useRef, useState } from 'react'
import { SCRIPTS, readData } from '../../api/scripts'
import { cacheGet, cacheSet } from '../../utils/cache'
import { applyHousehold, mergeProfile, profileGap } from '../../family/household'
import { openThing, isTyping } from '../../utils/safeReload'
import './HouseholdGate.css'

// Loads the household profile before the app draws. A device that has one
// starts at once from its copy and checks for changes behind; a new one
// waits for the first answer, and says so if it has to carry on without.
// The copy is only ever added to (mergeProfile), and a failed load is
// tried again.
const KEY = 'household_v1'
const RETRY_MS = 60 * 1000
// A dismissed notice stays dismissed until it has something else to say
const SEEN = 'household_gap_seen'

export default function HouseholdGate({ children }) {
  const [state, setState] = useState(() => {
    const cached = cacheGet(KEY)
    if (cached) applyHousehold(cached)
    return { ready: !!cached, version: 0, failed: false, gap: '' }
  })
  const [hidden, setHidden] = useState(() => cacheGet(SEEN) || '')
  const busy = useRef(false)

  const load = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    let changed = false, failed = false
    try {
      const profile = await readData(`${SCRIPTS.CHORES}?type=household`)
      if (!Array.isArray(profile?.people)) throw new Error('unexpected response')
      // A redraw would close whatever is being filled in: wait for it
      while (document.querySelector('.hh-ready') && (openThing() || isTyping())) await new Promise(r => setTimeout(r, 5000))
      const kept = cacheGet(KEY)
      const next = mergeProfile(kept, profile)
      if (JSON.stringify(next) !== JSON.stringify(kept)) {
        applyHousehold(next)
        cacheSet(KEY, next)
        changed = true
      }
    } catch { failed = true }
    busy.current = false
    const have = cacheGet(KEY)
    setState(s => ({
      ready: true, failed,
      version: s.version + (changed && s.ready ? 1 : 0),
      // With a saved copy, a failed check changes nothing worth saying
      gap: failed && have ? '' : profileGap(have),
    }))
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!state.failed) return
    const id = setInterval(load, RETRY_MS)
    window.addEventListener('online', load)
    return () => { clearInterval(id); window.removeEventListener('online', load) }
  }, [state.failed, load])

  if (!state.ready) return <div className="authgate-wrap" role="status">Loading…</div>
  return (
    <>
      {state.gap && state.gap !== hidden && (
        <div className="hh-gap" role="status">
          <span>{state.gap}</span>
          <button type="button" onClick={load}>Try again</button>
          <button type="button" onClick={() => { setHidden(state.gap); cacheSet(SEEN, state.gap) }}>Dismiss</button>
        </div>
      )}
      {/* A changed profile redraws everything that read the old one */}
      <div key={state.version} className="hh-ready" style={{ display: 'contents' }}>{children}</div>
    </>
  )
}
