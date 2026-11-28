import { useState, useEffect, useRef, useCallback } from 'react'
import { SCRIPTS, apiFetch } from '../../api/scripts'
import { dateParts } from '../../utils/calendar'
import Icon from '../../components/Icon/Icon'

// ── Recipe Roulette ────────────────────────────────────────────────
// A slot-machine reel: recipe names whirl past and slow to a stop on a
// random pick. From there: open it, spin again, or make it tonight's
// dinner (saved to the sheet's DinnerPlan tab — the Bulletin's "Tonight's
// Dinner" line and the morning email read it from there).
//
// Props:
//   pool       recipes to pick from (already filtered by the caller)
//   poolLabel  "dinners", "Desserts"… for the "Spinning from 12 …" line
//   iconFor    recipe → category icon element
//   subFor     recipe → short "Main Dish · 1 hr · Weeknight" line
//   onOpen     recipe → show it in the recipe view
//   onClose

const STRIP_LENGTH = 30     // names that fly past before the winner
const SPIN_MS = 3200

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)]

export default function RecipeRoulette({ pool, poolLabel, iconFor, subFor, onOpen, onClose }) {
  const [strip, setStrip]     = useState([])
  const [offset, setOffset]   = useState(0)     // % of the strip's own height
  const [moving, setMoving]   = useState(false) // transition on while spinning
  const [winner, setWinner]   = useState(null)
  const [tonight, setTonight] = useState(null)  // what's already planned for tonight
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  const lastWinner = useRef(null)
  const today = dateParts(new Date())

  const spin = useCallback(() => {
    if (!pool.length) return
    // Don't land on the same recipe twice in a row when there's a choice
    const choices = pool.length > 1 ? pool.filter(r => r.id !== lastWinner.current?.id) : pool
    const win = pickRandom(choices)
    lastWinner.current = win
    // Strip: a run of random names, then the winner, then one more so the
    // winner sits in the middle of the three-row window when it stops.
    const names = Array.from({ length: STRIP_LENGTH }, () => pickRandom(pool))
    const next = [...names, win, pickRandom(pool)]
    const winIndex = next.length - 2
    setWinner(null); setError('')
    setMoving(false); setOffset(0); setStrip(next)
    if (reducedMotion()) {
      setOffset(-((winIndex - 1) / next.length) * 100)
      setWinner(win)
      return
    }
    // Two frames: let the reset (offset 0, no transition) paint first
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setMoving(true)
      setOffset(-((winIndex - 1) / next.length) * 100)
      setTimeout(() => setWinner(win), SPIN_MS + 50)
    }))
  }, [pool])

  // Spin straight away on open, and look up tonight's current dinner
  useEffect(() => {
    spin()
    apiFetch(`${SCRIPTS.CHORES}?type=dinner&date=${today}`)
      .then(r => r.json()).then(d => setTonight(d && d.name ? d.name : null))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function setAsDinner() {
    if (!winner) return
    setSaving(true); setError('')
    try {
      const fd = new FormData()
      fd.append('type', 'dinner'); fd.append('action', 'set')
      fd.append('date', today); fd.append('name', winner.name); fd.append('recipeId', String(winner.id))
      await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd })
      setTonight(winner.name)
      window.dispatchEvent(new CustomEvent('fh-dinner-changed'))
    } catch {
      setError("Couldn't save — try again")
    } finally {
      setSaving(false)
    }
  }

  const isTonight = winner && tonight === winner.name

  return (
    <div className="rc-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="rc-overlay-box rr-box" role="dialog" aria-label="Recipe Roulette">
        <div className="rc-overlay-title"><Icon name="dice" size="1em" /> Recipe Roulette</div>
        <div className="rr-pool">
          Spinning from {pool.length} {poolLabel}
          {tonight && <> · Tonight: <strong>{tonight}</strong></>}
        </div>

        <div className={`rr-window${winner ? ' landed' : ''}`} aria-live="polite">
          <div
            className="rr-strip"
            style={{
              transform: `translateY(${offset}%)`,
              transition: moving ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.8, 0.2, 1)` : 'none',
            }}
          >
            {strip.map((r, i) => (
              <div key={i} className="rr-row">
                <span className="rr-icon">{iconFor(r)}</span>
                <span className="rr-name">{r.name}</span>
              </div>
            ))}
          </div>
          <div className="rr-marker" aria-hidden="true" />
        </div>

        <div className="rr-result">
          {winner
            ? <><div className="rr-winner">{winner.name}</div><div className="rr-sub">{subFor(winner)}</div></>
            : <div className="rr-sub">Spinning…</div>}
        </div>

        {error && <div className="rc-overlay-status">{error}</div>}

        <div className="rr-actions">
          <button className="rc-btn cancel" onClick={spin} disabled={!winner}>
            <Icon name="dice" size="1em" /> Spin again
          </button>
          <button className="rc-btn cancel" onClick={() => onOpen(winner)} disabled={!winner}>
            Open recipe
          </button>
          <button className="rc-btn submit" onClick={setAsDinner} disabled={!winner || saving || isTonight}>
            {isTonight
              ? <><Icon name="check" size="1em" /> Tonight&apos;s dinner</>
              : saving ? 'Saving…' : tonight ? "Swap tonight's dinner" : "Make it tonight's dinner"}
          </button>
        </div>
      </div>
    </div>
  )
}
