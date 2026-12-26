import { useEffect } from 'react'
import Icon from '../../components/Icon/Icon'
import TodayPanel from './TodayPanel'
import DinnerCard from './DinnerCard'
import { AttentionCard } from './SideCards'

// ── Today in detail ───────────────────────────────────────────────────
// What would crowd the picture, one tap away: everything that needs
// attention, the day's timeline and tonight's dinner. Getting ready and
// the week ahead are on the Week screen; notes and votes are in Family.
export default function Planning({ compact = false, ctx, data, status, loaded, onOpen, onDay, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const today = <TodayPanel ctx={ctx} loaded={loaded} failed={status.calendarFailed} onOpen={onOpen} onDay={onDay} />
  return (
    <div className="gl-sheet" role="dialog" aria-label="Today in detail" aria-modal="false">
      <div className="gl-sheet-bar">
        <h2>Today in detail</h2>
        <button type="button" className="gl-sheet-close" onClick={onClose} aria-label="Close details"><Icon name="x" /> <span>Close</span></button>
      </div>
      <div className="gl-sheet-body">
        {/* A phone opens this for the schedule, so that comes first */}
        {compact && <div className="gl-sheet-col">{today}</div>}
        <div className="gl-sheet-col"><AttentionCard ctx={ctx} onOpen={onOpen} /></div>
        {!compact && <div className="gl-sheet-col">{today}</div>}
        <div className="gl-sheet-col"><DinnerCard ctx={ctx} recipes={data.recipes || []} /></div>
      </div>
    </div>
  )
}
