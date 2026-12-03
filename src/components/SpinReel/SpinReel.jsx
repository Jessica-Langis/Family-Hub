import { useEffect, useRef, useState } from 'react'
import './SpinReel.css'

// ── A slot-machine reel ────────────────────────────────────────────────
// Names whirl past and ease to a stop on a random pick, never the same
// pick twice in a row when there's a choice. Shared by Recipe Roulette
// and Outings' Surprise Us; each brings its own toggles and buttons.
// Always animates, whatever the device's motion setting (it's a kiosk,
// and the spin is the fun part).
//
// Props:
//   pool     the things to pick from
//   spinKey  change it to spin again (it also spins when the pool changes)
//   idOf     item → a stable id (default: .id, then .name)
//   nameOf   item → the text in the reel (default: .name)
//   iconFor  item → an icon element (optional)
//   onLand   called with null when a spin starts, then with the pick
export const SPIN_MS = 3200
const STRIP_LENGTH = 30 // names that fly past before the winner

const pickRandom = list => list[Math.floor(Math.random() * list.length)]

export default function SpinReel({ pool, spinKey = 0, idOf = x => x.id ?? x.name, nameOf = x => x.name, iconFor, onLand }) {
  const [strip, setStrip] = useState([])
  const [offset, setOffset] = useState(0)    // % of the strip's own height
  const [moving, setMoving] = useState(false) // transition on while spinning
  const [landed, setLanded] = useState(false)
  const last = useRef(null)
  const land = useRef(onLand)
  land.current = onLand
  const ids = useRef({ idOf })
  ids.current.idOf = idOf

  useEffect(() => {
    let timer = 0, raf = 0
    setLanded(false)
    land.current?.(null)
    if (!pool.length) { setStrip([]); return undefined }
    const choices = pool.length > 1 ? pool.filter(x => ids.current.idOf(x) !== last.current) : pool
    const win = pickRandom(choices)
    last.current = ids.current.idOf(win)
    // A run of random names, then the winner, then one more, so the
    // winner sits in the middle of the three-row window when it stops
    const next = [...Array.from({ length: STRIP_LENGTH }, () => pickRandom(pool)), win, pickRandom(pool)]
    const winIndex = next.length - 2
    setMoving(false); setOffset(0); setStrip(next)
    // Two frames: let the reset (offset 0, no transition) paint first
    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        setMoving(true)
        setOffset(-((winIndex - 1) / next.length) * 100)
        timer = setTimeout(() => { setLanded(true); land.current?.(win) }, SPIN_MS + 50)
      })
    })
    return () => { cancelAnimationFrame(raf); clearTimeout(timer) }
  }, [pool, spinKey])

  return (
    <div className={`rr-window${landed ? ' landed' : ''}`} aria-live="polite">
      <div
        className="rr-strip"
        style={{
          transform: `translateY(${offset}%)`,
          transition: moving ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.8, 0.2, 1)` : 'none',
        }}
      >
        {strip.map((x, i) => (
          <div key={i} className="rr-row">
            {iconFor && <span className="rr-icon">{iconFor(x)}</span>}
            <span className="rr-name">{nameOf(x)}</span>
          </div>
        ))}
      </div>
      <div className="rr-marker" aria-hidden="true" />
    </div>
  )
}
