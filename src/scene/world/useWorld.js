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
// (closer, changes slowly). A view can be fixed for Today in Settings.
// Preview with ?perspective=porch and ?activity=wrestling.
const VIEW_IDS = ['neighborhood', 'property', 'porch']

// The view chosen in Settings, kept on this device ('' = let the day decide)
export function getViewChoice() {
  try { const v = localStorage.getItem('hb-view'); return VIEW_IDS.includes(v) ? v : '' } catch { return '' }
}
export function setViewChoice(v) {
  try { if (v) localStorage.setItem('hb-view', v); else localStorage.removeItem('hb-view') } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('hb-view'))
}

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
  const [chosen, setChosen] = useState(getViewChoice)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const on = () => setChosen(getViewChoice())
    window.addEventListener('hb-view', on)
    return () => window.removeEventListener('hb-view', on)
  }, [])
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
    const view = forced || (mode === 'glance' && chosen) || auto
    return { env: { ...env, e }, dir, sky, view, motion: getMotion() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, moments, condition, mode, chosen, tick])
}
export { VIEW_IDS }
