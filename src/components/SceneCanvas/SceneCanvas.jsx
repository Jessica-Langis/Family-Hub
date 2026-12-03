import { useEffect, useRef } from 'react'
import { buildScene, paintScene, readWeather, sceneHotspots } from '../../scene/paint'
import { getSky, isSaverOpen, onSaverChange, preview } from '../../scene/sky'

// ── The family scene on a canvas ──────────────────────────────────────
// Fills its parent. Animates at about 20 frames a second on every page,
// always, even when the device asks for reduced motion (a kiosk's settings
// often turn animation off, and the scene is the point). It only rests
// when nobody can see it: the tab is hidden, or, for the top bar, the
// screensaver is covering it. Time comes from the page clock, so it picks
// up exactly where it would have been.
//   variant   'strip' (top bar) or 'full' (screensaver)
//   mood, moments   from useFamilyScene
//   condition, high today's forecast words ("Light Rain") and high (°F)
//   still      draw a still picture, refreshed once a minute (nothing
//              passes it now; both the top bar and screensaver animate)
//   onHotspot  id → called when a part of the scene is tapped (the truck,
//              the kitchen window…; see sceneHotspots). The top bar only.
const FRAME_MS = 48
const STILL_MS = 60000
const PREVIEW_WEATHER = { snow: 'Snow', rain: 'Rain', cloudy: 'Cloudy', clear: 'Sunny', fog: 'Fog', partly: 'Partly Cloudy', windy: 'Sunny and Windy', storm: 'Thunderstorms', freezing: 'Sunny' }

export default function SceneCanvas({ variant = 'strip', mood, moments, condition, high, still = false, onHotspot, className = '' }) {
  const ref = useRef(null)
  const state = useRef({})
  const sceneRef = useRef(null)
  const forced = PREVIEW_WEATHER[preview('weather')]
  state.current = { mood, moments, reduce: still, weather: readWeather(forced || condition, preview('weather') === 'freezing' ? 20 : high) }
  const repaint = useRef(() => {})

  useEffect(() => {
    const canvas = ref.current
    let scene = null, ctx = null, raf = 0, last = 0, alive = true

    const build = () => {
      const r = canvas.getBoundingClientRect()
      if (!r.width || !r.height) { scene = null; return }
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr)
      ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene = buildScene(r.width, r.height, variant)
      sceneRef.current = scene
    }
    const paused = () => document.hidden || (variant === 'strip' && isSaverOpen())
    const paint = now => {
      if (!scene || !ctx) return
      paintScene(ctx, scene, { ...state.current, sky: getSky() }, now)
    }
    const frame = now => {
      raf = 0
      if (!alive || paused()) return
      if (now - last >= (state.current.reduce ? STILL_MS : FRAME_MS)) { last = now; paint(now) }
      raf = requestAnimationFrame(frame)
    }
    const kick = () => { if (alive && !raf && !paused()) raf = requestAnimationFrame(frame) }
    repaint.current = () => { paint(performance.now()); kick() }

    const ro = new ResizeObserver(() => { build(); paint(performance.now()); kick() })
    ro.observe(canvas)
    const onVis = () => kick()
    document.addEventListener('visibilitychange', onVis)
    const offSaver = onSaverChange(kick)

    return () => {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect(); document.removeEventListener('visibilitychange', onVis); offSaver()
    }
  }, [variant])

  // New data (a finished chore, tonight's dinner) shows right away
  useEffect(() => { repaint.current() }, [mood, moments, condition, high])

  // Taps on the scene: find what's under the pointer
  const hit = e => {
    const r = ref.current.getBoundingClientRect()
    const x = e.clientX - r.left, y = e.clientY - r.top
    return sceneHotspots(sceneRef.current, state.current.moments).find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)
  }
  const interactive = !!onHotspot
  return (
    <canvas ref={ref} className={`scene-canvas ${className}`} aria-hidden="true"
      onClick={interactive ? e => { const h = hit(e); if (h) onHotspot(h.id) } : undefined}
      onMouseMove={interactive ? e => { e.currentTarget.style.cursor = hit(e) ? 'pointer' : '' } : undefined} />
  )
}
