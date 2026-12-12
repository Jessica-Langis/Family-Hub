import { useEffect, useRef } from 'react'
import {
  LIGHT_FILTER, LIGHT_WASH, WEATHER_VEIL, SHELF, particleKind,
} from '../../scene/almanac'
import { LANDSCAPE, COLLECTION_ART } from '../../scene/almanacArt'

// ── The screensaver's picture ─────────────────────────────────────────
// A painted landscape for the season, the family's collection of objects
// on its rock shelf, the light of the hour as a tint, the weather as a
// veil, and a few drifting specks (snow, rain, leaves, petals, fireflies,
// stars, fog). What to show is decided in scene/almanac.js; this just
// draws it.
//
// The painting sits on a 16:9 stage that always covers the screen (as
// `object-fit: cover` would), so the objects stay on the shelf whatever
// shape the screen is. Light and weather are plain CSS set when they
// change — nothing is recomputed per frame, only the specks move.
export default function AlmanacScene({ landscape, light, weather, collection, season }) {
  const stage = {
    '--object-width': `${SHELF.width[collection]}%`,
    '--object-left': `${SHELF.left[landscape]}%`,
    '--object-bottom': `${100 - SHELF.baseline[landscape]}%`,
  }
  return (
    <div className="saver-stage" style={stage} data-light={light} data-weather={weather} data-collection={collection}>
      <img className="saver-land" src={LANDSCAPE[landscape]} alt="" style={{ filter: LIGHT_FILTER[light] }} />
      <div className="saver-contact" />
      <img className="saver-object" src={COLLECTION_ART[collection]} alt="" style={{ filter: `${LIGHT_FILTER[light]} drop-shadow(0 2px 2px #291c1744)` }} />
      {collection === 'celebration' && <div className={`saver-lantern${light === 'night' ? ' is-night' : ''}`} />}
      <div className="saver-wash" style={{ background: LIGHT_WASH[light] }} />
      <div className="saver-veil" style={{ background: WEATHER_VEIL[weather] }} />
      <Specks kind={particleKind({ season, weather, light })} />
    </div>
  )
}

// ── The drifting specks ──
// One small canvas, at most 75 specks, about 20 frames a second. It rests
// when the page is hidden, and is gone when the screensaver closes.
const FRAME_MS = 50
const COUNT = { rain: 75, snow: 55, fog: 5, star: 40, leaf: 16, petal: 16, firefly: 16 }

function Specks({ kind }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    if (kind === 'none' || !canvas) return undefined
    const ctx = canvas.getContext('2d')
    let raf = 0, last = 0, w = 0, h = 0, alive = true
    const specks = Array.from({ length: COUNT[kind] }, () => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 2, v: 0.2 + Math.random(), a: Math.random() * 6.28 }))
    const size = () => {
      const r = canvas.getBoundingClientRect()
      w = Math.min(1000, Math.round(r.width))
      h = Math.round(w * r.height / Math.max(r.width, 1))
      canvas.width = w; canvas.height = h
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const p of specks) {
        const x = p.x * w, y = p.y * h
        p.a += 0.025
        if (kind === 'rain') {
          ctx.strokeStyle = '#d8e8ff70'; ctx.lineWidth = 0.8
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 13); ctx.stroke()
          p.y += 0.027 * p.v; p.x -= 0.005 * p.v
        } else if (kind === 'snow') {
          ctx.fillStyle = '#fff9'; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill()
          p.y += 0.0025 * p.v; p.x += 0.0008 * Math.sin(p.a)
        } else if (kind === 'leaf' || kind === 'petal') {
          ctx.save(); ctx.translate(x, y); ctx.rotate(p.a)
          ctx.fillStyle = kind === 'leaf' ? '#e6a04aab' : '#ffded8bb'
          ctx.beginPath(); ctx.ellipse(0, 0, p.r * 2, p.r, 0, 0, 7); ctx.fill(); ctx.restore()
          p.y += 0.002 * p.v; p.x += 0.001 * Math.sin(p.a)
        } else if (kind === 'firefly' || kind === 'star') {
          ctx.fillStyle = `rgba(255,225,145,${0.2 + 0.55 * (1 + Math.sin(p.a)) / 2})`
          ctx.beginPath(); ctx.arc(x, kind === 'star' ? y * 0.38 : h * 0.55 + y * 0.35, p.r * 0.8, 0, 7); ctx.fill()
          if (kind === 'firefly') p.x += 0.0004 * Math.sin(p.a)
        } else if (kind === 'fog') {
          ctx.fillStyle = '#e6e4dc12'; ctx.beginPath(); ctx.ellipse(x, h * 0.6 + p.y * h * 0.3, w * 0.2, h * 0.04, 0, 0, 7); ctx.fill()
          p.x += 0.0008 * p.v
        }
        if (p.y > 1.02) p.y = -0.02
        if (p.x > 1.02) p.x = -0.02
        if (p.x < -0.02) p.x = 1.02
      }
    }
    const frame = t => {
      raf = 0
      if (!alive || document.hidden) return
      if (t - last >= FRAME_MS) { last = t; draw() }
      raf = requestAnimationFrame(frame)
    }
    const kick = () => { if (alive && !raf && !document.hidden) raf = requestAnimationFrame(frame) }
    size(); kick()
    const ro = new ResizeObserver(() => { size(); kick() })
    ro.observe(canvas)
    document.addEventListener('visibilitychange', kick)
    return () => {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect(); document.removeEventListener('visibilitychange', kick)
    }
  }, [kind])
  if (kind === 'none') return null
  return <canvas ref={ref} className="saver-specks" aria-hidden="true" />
}
