import { useEffect, useState } from 'react'
import { isStale, asOfLabel } from '../../utils/freshness'

// ── A quiet "as of 9:42 AM" (Phase 0.4) ───────────────────────────────
// Shows only once the data's last good load is older than its tier
// (utils/freshness); before that, nothing. `source` picks the tier, `at`
// is the last good load (ms). A screen built from several sources passes
// `parts` instead — [[source, at], …] — and the note gives the oldest of
// the ones past their tier. Checks the clock each minute.
export default function AsOf({ source, at, parts, className = '' }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick(n => n + 1), 60 * 1000)
    return () => clearInterval(id)
  }, [])
  const stale = (parts || [[source, at]]).filter(([s, t]) => isStale(s, t))
  if (!stale.length) return null
  return (
    <span className={`as-of ${className}`} title="Couldn't get anything newer since then">
      {asOfLabel(Math.min(...stale.map(([, t]) => t)))}
    </span>
  )
}
