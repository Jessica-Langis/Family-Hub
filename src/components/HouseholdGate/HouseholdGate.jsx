import { useEffect, useState } from 'react'
import { SCRIPTS, readData } from '../../api/scripts'
import { cacheGet, cacheSet } from '../../utils/cache'
import { applyHousehold } from '../../family/household'

// Loads the household profile before the app draws. A device that has one
// starts at once from its copy and checks for changes behind; a new one
// waits for the first answer (or carries on without it if that fails).
const KEY = 'household_v1'

export default function HouseholdGate({ children }) {
  const [state, setState] = useState(() => {
    const cached = cacheGet(KEY)
    if (cached) applyHousehold(cached)
    return { ready: !!cached, version: 0 }
  })

  useEffect(() => {
    let alive = true
    readData(`${SCRIPTS.CHORES}?type=household`)
      .then(profile => {
        if (!alive || !Array.isArray(profile?.people)) return false
        if (JSON.stringify(profile) === JSON.stringify(cacheGet(KEY))) return false
        applyHousehold(profile)
        cacheSet(KEY, profile)
        return true
      })
      .catch(() => false)
      .then(changed => { if (alive) setState(s => ({ ready: true, version: s.version + (changed && s.ready ? 1 : 0) })) })
    return () => { alive = false }
  }, [])

  if (!state.ready) return <div className="authgate-wrap" role="status">Loading…</div>
  // A changed profile redraws everything that read the old one
  return <div key={state.version} style={{ display: 'contents' }}>{children}</div>
}
