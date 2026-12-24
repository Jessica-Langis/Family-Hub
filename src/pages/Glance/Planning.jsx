import { useEffect } from 'react'
import Icon from '../../components/Icon/Icon'
import { prepTimeline, sundayDigest, recommendations } from '../../family/intelligence'
import { goTo } from '../../utils/intents'
import { Card, tapProps } from './glanceShared'
import TodayPanel from './TodayPanel'
import DinnerCard from './DinnerCard'
import { AttentionCard, ComingUpCard } from './SideCards'
import Bulletin from './Bulletin'
import { countdownWhen } from '../../utils/calendar'

// ── The planning workspace ────────────────────────────────────────────
// Everything that would crowd the picture lives here, one tap away: what
// has to happen before each big event (grouped by the event), what needs
// attention, the day's timeline, the week in detail and the Bulletin.
// It's a sheet over the scene; the dashboard itself stays calm.
function PrepGroups({ ctx }) {
  const groups = prepTimeline(ctx)
  if (!groups.length) return <div className="gl-muted">Nothing needs getting ready this week.</div>
  return (
    <div className="gl-prep-groups">
      {groups.map(g => (
        <div key={g.key} className="gl-prep-group">
          <div className="gl-prep-title"><Icon name={g.kind === 'tournament' ? 'medal' : g.kind === 'birthday' ? 'gift' : 'car'} size="1em" /> {g.title}
            <span className="gl-prep-when">{countdownWhen(g.date, g.event?.time).slice(0, 1).join('')}</span></div>
          <ul className="gl-prep-steps">
            {g.steps.map(s => (
              <li key={s.id} className={`${s.done ? 'is-done' : ''}${s.missing ? ' is-missing' : ''}`}>
                <button type="button" disabled={!s.link} onClick={() => s.link && goTo(s.link.tab, s.link.intent)}>
                  <Icon name={s.done ? 'check' : s.missing ? 'question' : 'clock'} size="1em" />
                  <span>{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function Digest({ ctx }) {
  const d = sundayDigest(ctx)
  const rec = recommendations(ctx)
  return (
    <div className="gl-digest">
      {d.lines.length === 0 ? <div className="gl-muted">A calm week so far.</div> : <ul>{d.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      {rec.length > 0 && (
        <div className="gl-recs">
          <span className="gl-sub-label">Worth a look</span>
          {rec.map(r => <div key={r.id} className="gl-rec glance-tappable" {...tapProps(() => (r.link ? goTo(r.link.tab, r.link.intent) : null))}><Icon name="bulb" size="1em" /> {r.text}</div>)}
        </div>
      )}
    </div>
  )
}

export default function Planning({ first, ctx, data, status, loaded, onOpen, onDay, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className={`gl-sheet${first === 'bulletin' || first === 'attention' ? ` is-${first}-first` : ''}`} role="dialog" aria-label="Planning" aria-modal="false">
      <div className="gl-sheet-bar">
        <h2>Planning</h2>
        <button type="button" className="gl-sheet-close" onClick={onClose} aria-label="Close planning"><Icon name="x" /> <span>Close</span></button>
      </div>
      <div className="gl-sheet-body">
        <div className="gl-sheet-col">
          <Card className="gl-prep-card" label="Getting ready" icon="backpack"><PrepGroups ctx={ctx} /></Card>
          <Card className="gl-digest-card" label="The week ahead" icon="calendar"><Digest ctx={ctx} /></Card>
        </div>
        <div className="gl-sheet-col">
          <AttentionCard ctx={ctx} onOpen={onOpen} />
          <TodayPanel ctx={ctx} loaded={loaded} failed={status.calendarFailed} onOpen={onOpen} onDay={onDay} />
          <DinnerCard ctx={ctx} recipes={data.recipes || []} />
        </div>
        <div className="gl-sheet-col">
          <ComingUpCard ctx={ctx} onOpen={onOpen} />
          <Bulletin />
        </div>
      </div>
    </div>
  )
}
