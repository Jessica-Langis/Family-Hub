import { useEffect, useRef } from 'react'
import { buildScene, paintScene, readWeather } from '../../scene/paint'
import { getSky, isSaverOpen, onSaverChange, preview } from '../../scene/sky'

// ── The family scene on a canvas ──────────────────────────────────────
// Fills its parent. Animates at about 20 frames a second, stops while the
// tab is hidden (and, for the top bar, while the screensaver covers it).
// The top bar holds a still frame (repainted once a minute) when the
// device asks for reduced motion; the screensaver always moves, since a
// kiosk's settings often turn animation off and a still screensaver
// defeats its purpose.
//   variant   'strip' (top bar) or 'full' (screensaver)
//   mood, moments   from useFamilyScene
//   condition, high today's forecast words ("Light Rain") and high (°F)
const FRAME_MS = 48
const PREVIEW_WEATHER = { snow: 'Snow', rain: 'Rain', cloudy: 'Cloudy', clear: 'Sunny', fog: 'Fog', partly: 'Partly Cloudy', windy: 'Sunny and Windy', storm: 'Thunderstorms', freezing: 'Sunny' }

export default function SceneCanvas({ variant = 'strip', mood, moments, condition, high, className = '' }) {
  const ref = useRef(null)
  const state = useRef({})
  const forced = PREVIEW_WEATHER[preview('weather')]
  state.current = { mood, moments, weather: readWeather(forced || condition, preview('weather') === 'freezing' ? 20 : high) }
  const repaint = useRef(() => {})

  useEffect(() => {
    const canvas = ref.current
    const reduce = variant !== 'full' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let scene = null, ctx = null, raf = 0, last = 0, alive = true

    const build = () => {
      const r = canvas.getBoundingClientRect()
      if (!r.width || !r.height) { scene = null; return }
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr)
      ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene = buildScene(r.width, r.height, variant)
    }
    const paused = () => document.hidden || (variant === 'strip' && isSaverOpen())
    const paint = now => {
      if (!scene || !ctx) return
      paintScene(ctx, scene, { ...state.current, sky: getSky(), reduce }, now)
    }
    const frame = now => {
      raf = 0
      if (!alive || paused()) return
      if (now - last >= FRAME_MS) { last = now; paint(now) }
      if (!reduce) raf = requestAnimationFrame(frame)
    }
    const kick = () => { if (alive && !raf && !paused()) raf = requestAnimationFrame(frame) }
    repaint.current = () => { paint(performance.now()); kick() }

    const ro = new ResizeObserver(() => { build(); paint(performance.now()); kick() })
    ro.observe(canvas)
    const onVis = () => kick()
    document.addEventListener('visibilitychange', onVis)
    const offSaver = onSaverChange(kick)
    // A still frame still follows the sky through the day
    const still = reduce ? setInterval(() => paint(performance.now()), 60000) : 0

    return () => {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect(); document.removeEventListener('visibilitychange', onVis); offSaver()
      if (still) clearInterval(still)
    }
  }, [variant])

  // New data (a finished chore, tonight's dinner) shows on the next frame;
  // with reduced motion there is no next frame, so paint one now
  useEffect(() => { repaint.current() }, [mood, moments, condition, high])

  return <canvas ref={ref} className={`scene-canvas ${className}`} aria-hidden="true" />
}
