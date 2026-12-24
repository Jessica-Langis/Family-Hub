import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import useHubTable from '../../api/useHubTable'
import { goTo } from '../../utils/intents'
import { addGrocery } from '../Unwind/quickAdd'
import { shortTime } from '../../utils/calendar'
import { isOver } from '../../family/context'

// ── The information along the bottom of the scene ─────────────────────
// Not cards: type on a gradient that fades into the picture. Reads from
// across the room: the briefing (the one thing to know now), tonight's
// dinner (or a way to pick it), a count when something needs attention,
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

// Tonight's dinner (tomorrow's, after 7:30); when nothing is planned, a way
// to pick it. `known` keeps the prompt away until the plan has loaded.
export function DinnerLine({ ctx, known }) {
  const { dinner, tc } = ctx
  const evening = tc.hour >= 19.5
  const d = evening ? dinner.tomorrow : dinner.tonight
  if (tc.hour >= 22 || (!d?.name && !known)) return null
  const label = evening ? "Tomorrow's dinner" : "Tonight's dinner"
  if (!d?.name) {
    const date = evening ? ctx.tomorrowStr : ctx.todayStr
    return (
      <button type="button" className="gl-chip gl-dinner-chip is-empty" onClick={() => goTo('recipes', `pick-dinner:${date}`)}>
        <Icon name="utensils" size="1.1em" />
        <span><small>{label}</small><b>Pick dinner</b></span>
      </button>
    )
  }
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
// Today's events by name. Three fit; on a fuller day the ones still to
// come are listed and the rest are counted (the day opens with all of them).
const TODAY_ROWS = 3
function todayRows(events, t) {
  if (events.length <= TODAY_ROWS) return events
  const ahead = events.filter(e => !isOver(e, t))
  const past = events.filter(e => isOver(e, t))
  const picked = new Set([...ahead, ...past.reverse()].slice(0, TODAY_ROWS))
  return events.filter(e => picked.has(e))
}

export function Outlook({ days, onDay, now }) {
  return (
    <div className="gl-outlook" role="group" aria-label="The week ahead">
      {days.map(d => {
        // Keep the dot and time together when the title wraps.
        const lead = d.leadText.replace(/ · (\d+(?::\d+)?) (AM|PM)$/, ' ·\u00a0$1\u00a0$2')
        const text = d.isToday ? '' : lead || d.plan || (d.free ? 'Free time' : '')
        const rows = d.isToday ? todayRows(d.events, now) : []
        const named = rows.map(e => `${e.title}${e.time ? ` ${shortTime(e.time)}` : ''}`)
        return (
          <button key={d.date} type="button" aria-current={d.isToday ? 'date' : undefined} className={`gl-od is-${d.tone}${d.isToday ? ' is-today' : ''}${d.weekend ? ' is-weekend' : ''}`} onClick={() => onDay(d.date)}
            aria-label={`${d.dayName} ${d.dayNum}: ${[TONE_LABEL[d.tone], named.join(', ') || d.leadText || d.plan || (d.free ? 'free time' : 'nothing planned'), d.prep[0]].filter(Boolean).join(', ')}`}>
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
              {rows.map(e => (
                <span key={e.key} className={`gl-od-event${isOver(e, now) ? ' is-over' : ''}`}>
                  {e.time && <b>{shortTime(e.time).replace(' ', '\u00a0')}</b>} {e.title}
                </span>
              ))}
              {d.isToday && d.events.length > rows.length && <span className="gl-od-more">+{d.events.length - rows.length} more</span>}
              {d.isToday && !d.events.length && <span className="gl-od-text">Nothing on the calendar</span>}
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
