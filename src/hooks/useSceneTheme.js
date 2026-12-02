import { useEffect } from 'react'
import { getSky, rgb } from '../scene/sky'

// ── Page colors that follow the scene ─────────────────────────────────
// Marks <html> with the season and whether it's day or evening (golden
// hour on), which tokens.css uses to shift the accent color, and sets the
// phone's status-bar color to the top of today's sky so it runs straight
// into the scene in the top bar. Checked once a minute.
export default function useSceneTheme() {
  useEffect(() => {
    const root = document.documentElement
    let meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta) }
    const apply = () => {
      const sky = getSky()
      root.dataset.season = sky.season
      root.dataset.sky = sky.evening ? 'evening' : 'day'
      meta.content = rgb(sky.pal.top)
    }
    apply()
    const id = setInterval(apply, 60000)
    const onVis = () => { if (!document.hidden) apply() }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [])
}
