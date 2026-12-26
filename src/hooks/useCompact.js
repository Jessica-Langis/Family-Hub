import { useEffect, useState } from 'react'

// ── The phone presentation ────────────────────────────────────────────
// One definition, shared with styles/phone.css: a narrow screen that isn't
// set up as the wall display. Screens use it only where the phone needs a
// different arrangement; type, spacing and surfaces are CSS.
export const PHONE_QUERY = '(max-width: 640px)'

export const isCompact = () =>
  !!window.matchMedia?.(PHONE_QUERY).matches && document.documentElement.dataset.screen !== 'wall'

export default function useCompact() {
  const [compact, setCompact] = useState(isCompact)
  useEffect(() => {
    const on = () => setCompact(isCompact())
    const mq = window.matchMedia?.(PHONE_QUERY)
    mq?.addEventListener('change', on)
    window.addEventListener('hb-device', on) // "This screen is" in Settings
    on()
    return () => { mq?.removeEventListener('change', on); window.removeEventListener('hb-device', on) }
  }, [])
  return compact
}
