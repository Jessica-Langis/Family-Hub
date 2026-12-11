import { useState, useEffect, useMemo } from 'react'
import Icon from '../../components/Icon/Icon'
import SpinReel from '../../components/SpinReel/SpinReel'
import { isFavorite, isUntested, minutes } from './recipeFields'
import { todayStr, dayName, dinnerFor, loadPlans, planDinner } from './dinnerPlan'
import { saveMessage } from '../../api/saving'

// ── Recipe Roulette ────────────────────────────────────────────────
// A slot-machine reel (components/SpinReel): recipe names whirl past and
// slow to a stop on a random pick. From there: open it, spin again, or make it the day's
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
  const [spinKey, setSpinKey] = useState(0)    // bump to spin again
  const [winner, setWinner]   = useState(null)
  const [tonight, setTonight] = useState(null)  // what's already planned for the day
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  // The reel spins straight away, and again whenever a toggle changes the pool
  const spin = () => setSpinKey(k => k + 1)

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
    } catch (err) {
      setError(saveMessage(err))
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

        <SpinReel pool={pool} spinKey={spinKey} iconFor={iconFor} onLand={w => { setWinner(w); if (!w) setError('') }} />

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
