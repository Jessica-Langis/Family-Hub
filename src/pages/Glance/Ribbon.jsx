import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import useHubTable from '../../api/useHubTable'
import { goTo } from '../../utils/intents'
import { addGrocery } from '../Unwind/quickAdd'
import { shortTime } from '../../utils/calendar'

// ── The information along the bottom of the scene ─────────────────────
// Not cards: type on a gradient that fades into the picture. Reads from
// across the room: the briefing (the one thing to know now), tonight's
// dinner only when there is one, a count when something needs attention,
// a one-tap grocery add, and the week outlook underneath.

export function Briefing({ b, onOpen, onDay }) {
  const go = () => {
    if (b.link) goTo(b.link.tab, b.link.intent)
    else if (b.event) onOpen(b.event)
    else if (b.day) onDay(b.day)
  }
  const tappable = !!(b.link || b.event || b.day)
  const Tag = tappable ? 'button' : 'div'
  return (
    <Tag className={`gl-brief${tappable ? ' is-tap' : ''}`} {...(tappable ? { type: 'button', onClick: go } : {})}>
      <span className="gl-brief-text">{b.text}</span>
      {b.sub && <span className="gl-brief-sub">{b.sub}</span>}
    </Tag>
  )
}

// Tonight's dinner, only when something is planned (tomorrow's, after 7:30)
export function DinnerLine({ ctx }) {
  const { dinner, tc } = ctx
  const d = tc.hour >= 19.5 ? dinner.tomorrow : dinner.tonight
  if (!d?.name || tc.hour >= 22) return null
  const label = tc.hour >= 19.5 ? "Tomorrow's dinner" : "Tonight's dinner"
  return (
    <button type="button" className="gl-chip gl-dinner-chip" onClick={() => goTo('recipes', d.mealId ? `open:${d.mealId}` : 'week')}>
      <Icon name="utensils" size="1.1em" />
      <span><small>{label}</small><b>{d.eatingOut ? `Eating out · ${d.name}` : d.name}</b></span>
    </button>
  )
}

export function AttentionChip({ ctx, onOpen }) {
  const n = ctx.attention.length
  if (!n) return null
  const top = ctx.attention[0]
  return (
    <button type="button" className={`gl-chip gl-attn-chip${top.urgency >= 75 ? ' is-urgent' : ''}`} onClick={onOpen} aria-label={`${n} need attention. ${top.text}. Open planning.`}>
      <Icon name={top.icon || 'alert'} size="1.1em" />
      <span><small>{n === 1 ? 'Needs attention' : `${n} need attention`}</small><b>{top.text}</b></span>
    </button>
  )
}

// One-tap grocery add: type, Enter. "2 milk" works.
export function QuickGrocery() {
  const meta = useHubTable('shopping', { key: 'item' })
  const [v, setV] = useState('')
  const [said, setSaid] = useState('')
  const submit = e => {
    e.preventDefault()
    const name = addGrocery(meta, v)
    if (!name) return
    setV(''); setSaid(`Added ${name}`)
    setTimeout(() => setSaid(''), 2500)
  }
  return (
    <form className="gl-grocery" onSubmit={submit}>
      <Icon name="cart" size="1.1em" />
      <input value={v} onChange={e => setV(e.target.value)} placeholder="Add to groceries" aria-label="Add to groceries" enterKeyHint="done" />
      <button type="submit" aria-label="Add" disabled={!v.trim()}><Icon name="plus" size="1.1em" /></button>
      {said && <span className="gl-grocery-said" role="status">{said}</span>}
    </form>
  )
}

// ── The week, in a line ──
// Seven days; each says what kind of day it is, not everything in it.
const TONE_LABEL = { important: 'Important', prep: 'Get ready', busy: 'Busy', steady: '', open: 'Open' }
export function Outlook({ days, onDay }) {
  return (
    <div className="gl-outlook" role="group" aria-label="The week ahead">
      {days.map(d => {
        // Keep the dot and time together when the title wraps.
        const lead = d.leadText.replace(/ · (\d+(?::\d+)?) (AM|PM)$/, ' ·\u00a0$1\u00a0$2')
        const text = d.isToday ? '' : lead || d.plan || (d.free ? 'Free time' : '')
        return (
          <button key={d.date} type="button" aria-current={d.isToday ? 'date' : undefined} className={`gl-od is-${d.tone}${d.isToday ? ' is-today' : ''}${d.weekend ? ' is-weekend' : ''}`} onClick={() => onDay(d.date)}
            aria-label={`${d.dayName} ${d.dayNum}: ${[TONE_LABEL[d.tone], d.leadText || d.plan || (d.free ? 'free time' : 'nothing planned'), d.prep[0]].filter(Boolean).join(', ')}`}>
            <span className="gl-od-head">
              <time dateTime={d.date}>{d.dayNum}</time>
              <b>{d.label}</b>
              <i className="gl-od-marks" aria-hidden="true">
                {d.tags.important && <em className="m-imp" title="Important" />}
                {d.tags.prep && <em className="m-prep" title="Preparation" />}
                {d.tags.busy && <em className="m-busy" title="Busy" />}
              </i>
            </span>
            <span className="gl-od-body">
              {text && <span className="gl-od-text">{text}{d.more > 0 ? ` +${d.more}` : ''}</span>}
              {d.isToday && <span className="gl-od-text">{d.events.length ? `${d.events.length} ${d.events.length === 1 ? 'event' : 'events'}` : 'Open'}</span>}
              {d.free && !d.tags.important && d.leadText && <span className="gl-od-free">Free time</span>}
              {d.tags.prep && !d.tags.important && <span className="gl-od-prep">{d.prep[0] ? `Prep · ${d.prep[0]}` : 'Get ready'}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
export { shortTime }
