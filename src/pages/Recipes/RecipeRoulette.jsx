import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import Icon from '../../components/Icon/Icon'
import { isFavorite, isUntested, minutes } from './recipeFields'
import { todayStr, dayName, dinnerFor, loadPlans, planDinner } from './dinnerPlan'

// ── Recipe Roulette ────────────────────────────────────────────────
// A slot-machine reel: recipe names whirl past and slow to a stop on a
// random pick. From there: open it, spin again, or make it the day's
// dinner (saved to the sheet's DinnerPlan tab — the week planner, the
// Bulletin's "Tonight's Dinner" line and the morning email read it).
// Three toggles narrow the reel (remembered on this device): family
// favorites only, skip untested recipes, under 45 minutes.
//
// Props:
//   pool       recipes to pick from (already filtered by the caller)
//   poolLabel  "dinners", "Desserts"… for the "Spinning from 12 …" line
//   date       the day it's spinning for (yyyy-MM-dd); default today
//   preferQuick  start with "Under 45 min" on (a busy evening)
//   iconFor    recipe → category icon element
//   subFor     recipe → short "Main Dish · 1 hr · Weeknight" line
//   onOpen     recipe → show it in the recipe view
//   onPlanned  called after the pick is saved to the plan
//   onClose

const STRIP_LENGTH = 30     // names that fly past before the winner
const SPIN_MS = 3200

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)]

// The narrowing toggles, remembered per device
const NARROW_KEY = 'rr_narrow'
const UNDER_MIN = 45
function readNarrow() {
  try { return { fav: false, tested: false, quick: false, ...JSON.parse(localStorage.getItem(NARROW_KEY) || '{}') } }
  catch { return { fav: false, tested: false, quick: false } }
}

export default function RecipeRoulette({ pool: basePool, poolLabel, date, preferQuick, iconFor, subFor, onOpen, onPlanned, onClose }) {
  const day = date || todayStr()
  // preferQuick (a busy evening, from At a Glance) starts with "Under 45 min" on
  const [narrow, setNarrow] = useState(() => ({ ...readNarrow(), ...(preferQuick ? { quick: true } : {}) }))
  const pool = useMemo(() => basePool.filter(r =>
    (!narrow.fav || isFavorite(r)) &&
    (!narrow.tested || !isUntested(r)) &&
    (!narrow.quick || (minutes(r) > 0 && minutes(r) <= UNDER_MIN))
  ), [basePool, narrow])
  const toggleNarrow = (k) => setNarrow(n => {
    const next = { ...n, [k]: !n[k] }
    try { localStorage.setItem(NARROW_KEY, JSON.stringify(next)) } catch { /* private mode */ }
    return next
  })
  const [strip, setStrip]     = useState([])
  const [offset, setOffset]   = useState(0)     // % of the strip's own height
  const [moving, setMoving]   = useState(false) // transition on while spinning
  const [winner, setWinner]   = useState(null)
  const [tonight, setTonight] = useState(null)  // what's already planned for the day
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  const lastWinner = useRef(null)

  const spin = useCallback(() => {
    if (!pool.length) { setStrip([]); setWinner(null); return }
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

  // Spin straight away on open, and again whenever a toggle changes
  useEffect(() => { spin() }, [spin])
  // What's already planned for the day
  useEffect(() => {
    loadPlans(day, 1).then(d => setTonight(d[0]?.name || null)).catch(() => {})
  }, [day])

  async function setAsDinner() {
    if (!winner) return
    setSaving(true); setError('')
    try {
      await planDinner(day, winner)
      setTonight(winner.name)
      onPlanned?.(day, winner)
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
        <div className="rc-overlay-title">
          <Icon name="dice" size="1em" /> {day === todayStr() ? 'Recipe Roulette' : `Spin for ${dayName(day)}`}
        </div>
        <div className="rc-chips rr-narrow">
          {[['fav', 'Family favorites', 'star'], ['tested', 'Skip untested', 'check'], ['quick', `Under ${UNDER_MIN} min`, 'clock']].map(([k, label, icon]) => (
            <button key={k} className={`rc-chip rc-toggle${narrow[k] ? ' active' : ''}`} aria-pressed={narrow[k]} onClick={() => toggleNarrow(k)}>
              <Icon name={icon} size="1em" /> {label}
            </button>
          ))}
        </div>
        <div className="rr-pool">
          {pool.length
            ? <>Spinning from {pool.length} {poolLabel}</>
            : <>Nothing left to spin — turn a toggle off</>}
          {tonight && <> · {dayName(day)}: <strong>{tonight}</strong></>}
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
          <button className="rc-btn cancel" onClick={spin} disabled={!winner || pool.length < 2}>
            <Icon name="dice" size="1em" /> Spin again
          </button>
          <button className="rc-btn cancel" onClick={() => onOpen(winner)} disabled={!winner}>
            Open recipe
          </button>
          <button className="rc-btn submit" onClick={setAsDinner} disabled={!winner || saving || isTonight}>
            {isTonight
              ? <><Icon name="check" size="1em" /> {dayName(day) === 'Today' ? "Tonight's dinner" : `${dayName(day)}'s dinner`}</>
              : saving ? 'Saving…' : tonight ? `Swap ${dinnerFor(day)}` : `Make it ${dinnerFor(day)}`}
          </button>
        </div>
      </div>
    </div>
  )
}
