import { useMemo, useState } from 'react'
import Icon from '../../components/Icon/Icon'
import Modal from '../../components/Modal/Modal'
import SpinReel from '../../components/SpinReel/SpinReel'
import { categoryOf, commitmentOf } from '../../utils/adventures'
import { hoursText } from '../../family/freeTime'
import { surprisePool } from './discover'
import { driveText } from './OutingsBoard'

// ── Surprise Us: let the reel decide ──────────────────────────────────
// Three ways to spin:
//   Anything goes   any place that fits the free time picked (or any time)
//   Let's go now    fits the time free right now (or later today)
//   Something new   somewhere nobody's been
// Same rules as the board (surprisePool in discover.js): only places that
// are eligible for that free time (weather, daylight, hours, filters),
// and nothing planned, "not for us", or put off today.
const MODES = [
  { id: 'any', label: 'Anything goes', icon: 'dice' },
  { id: 'now', label: 'Let’s go now', icon: 'car' },
  { id: 'new', label: 'Something new', icon: 'sparkle' },
]

export default function SurpriseUs({ adventures, opp, opps, ctxFor, onPlan, onOpen, onClose }) {
  const [mode, setMode] = useState(opp && ['now', 'later'].includes(opp.kind) ? 'now' : 'any')
  const [spinKey, setSpinKey] = useState(0)
  const [winner, setWinner] = useState(null)
  const nowOpp = opps.find(o => o.kind === 'now') || opps.find(o => o.kind === 'later') || null
  const span = mode === 'now' ? nowOpp : opp
  const pool = useMemo(
    () => (mode === 'now' && !nowOpp ? [] : surprisePool(adventures, ctxFor(span), mode)),
    [adventures, span, mode, nowOpp]
  )
  const icon = a => <img src={categoryOf(a).icon} alt="" className="out-reel-icon" />

  return (
    <Modal
      title={<><Icon name="dice" size="1em" /> Surprise us</>}
      onClose={onClose}
      className="out-surprise"
      actions={<>
        <button className="overlay-btn cancel" onClick={() => setSpinKey(k => k + 1)} disabled={!winner || pool.length < 2}>
          <Icon name="dice" size="1em" /> Spin again
        </button>
        <button className="overlay-btn cancel" onClick={() => onOpen(winner)} disabled={!winner}>Details</button>
        <button className="overlay-btn submit" onClick={() => onPlan(winner, span)} disabled={!winner}>Plan it</button>
      </>}
    >
      <div className="out-modes" role="group" aria-label="Kind of surprise">
        {MODES.map(m => (
          <button key={m.id} type="button" className="hub-chip" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
            <Icon name={m.icon} size="1em" /> {m.label}
          </button>
        ))}
      </div>
      <div className="rr-pool">
        {mode === 'now' && !nowOpp ? 'Nothing’s free on the calendar for the rest of today.'
          : pool.length ? <>Spinning from {pool.length} place{pool.length === 1 ? '' : 's'}{span ? ` that fit ${span.label.toLowerCase()} (${hoursText(span.minutes)} free)` : ''}</>
          : 'Nothing fits. Try another kind of surprise.'}
      </div>
      <SpinReel pool={pool} spinKey={spinKey} iconFor={icon} onLand={setWinner} />
      <div className="rr-result">
        {winner ? (
          <>
            <div className="rr-winner">{winner.name}</div>
            <div className="rr-sub">{categoryOf(winner).label} · {driveText(winner)} · {commitmentOf(winner).level.label}</div>
          </>
        ) : pool.length ? <div className="rr-sub">Spinning…</div> : null}
      </div>
    </Modal>
  )
}
