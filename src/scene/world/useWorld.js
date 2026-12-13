import { useMemo, useState, useEffect } from 'react'
import useFamilyContext from '../../family/useFamilyContext'
import useFamilyScene from '../useFamilyScene'
import { useWeather } from '../../hooks/useWeather'
import { getSky, preview, seasonOf } from '../sky'
import { envState, weatherKind, getAppearance } from '../environment'
import { direct, glanceView, saverView } from './director'

// ── Everything the living world needs, from the app's own state ───────
// The environment (season, light, weather, occasion), the director's
// reading of the family's day, and which of the three views to show.
// `mode`: 'glance' (wide, stays put unless something big is on) or 'saver'
// (closer, changes slowly). A person can pick a view on At a Glance
// (`explore`); it sticks for three minutes and then the day takes over
// again. Preview with ?perspective=porch and ?activity=wrestling.
const VIEW_IDS = ['neighborhood', 'property', 'porch']
const EXPLORE_MS = 3 * 60000

export function getMotion() {
  const p = preview('motion')
  if (p === 'reduced' || p === 'off') return 'reduced'
  if (p === 'full') return 'full'
  try { if (localStorage.getItem('hb-motion') === 'reduced') return 'reduced' } catch { /* private mode */ }
  return 'full'
}

export default function useWorld(mode = 'glance') {
  const { ctx } = useFamilyContext()
  const { moments } = useFamilyScene()
  const { days } = useWeather()
  const [explore, setExplore] = useState(null) // { view, until }
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!explore) return undefined
    const id = setTimeout(() => setExplore(null), Math.max(0, explore.until - Date.now()))
    return () => clearTimeout(id)
  }, [explore])
  // The sky and the saver's view move on with the clock
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 60000); return () => clearInterval(id) }, [])

  const condition = days?.[0]?.condition
  return useMemo(() => {
    const sky = getSky()
    const override = getAppearance()
    const env = envState({ sun: sky.sun, season: seasonOf(sky.date), weather: weatherKind(condition, preview('weather')), occasion: ctx.occasion, override })
    // A chosen appearance applies to the world's light too
    const e = override === 'night' ? Math.min(env.e, -0.25) : override === 'day' ? Math.max(env.e, 0.45) : env.e
    const dir = direct({ ctx, moments, force: preview('activity') })
    const forced = VIEW_IDS.includes(preview('perspective')) ? preview('perspective') : null
    const auto = mode === 'saver' ? saverView(dir, ctx.t) : glanceView(dir)
    const view = forced || (explore && mode === 'glance' ? explore.view : auto)
    return { env: { ...env, e }, dir, sky, view, motion: getMotion(), picking: !!explore, pick: v => setExplore(v ? { view: v, until: Date.now() + EXPLORE_MS } : null) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, moments, condition, mode, explore, tick])
}
export { VIEW_IDS }
