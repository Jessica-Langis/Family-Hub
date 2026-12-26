import Icon from '../../components/Icon/Icon'
import { goTo } from '../../utils/intents'
import { shortTime } from '../../utils/calendar'
import { isOver } from '../../family/context'
import { Who } from './glanceShared'

// ── The information along the bottom of the scene ─────────────────────
// Not cards: type on a gradient that fades into the picture. Reads from
// across the room: the briefing (the one thing to know now), tonight's
// dinner (or a way to pick it), and the week outlook underneath.

// Whose it is, unless the title already says ("Pick up Ava from practice")
const whose = e => (e?.person && !e.title.includes(e.person) ? e.person : null)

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
export function DinnerLine({ ctx, known, change = false }) {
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
  const chip = (
    <button type="button" className="gl-chip gl-dinner-chip" onClick={() => goTo('recipes', d.mealId ? `open:${d.mealId}` : 'week')}>
      <Icon name="utensils" size="1.1em" />
      <span><small>{label}</small><b>{d.eatingOut ? `Eating out · ${d.name}` : d.name}</b></span>
    </button>
  )
  if (!change) return chip
  // On a phone, changing it is one tap from here
  return (
    <>
      {chip}
      <button type="button" className="gl-dinner-change" aria-label={`Change ${label.toLowerCase()}`} onClick={() => goTo('recipes', `pick-dinner:${evening ? ctx.tomorrowStr : ctx.todayStr}`)}>Change</button>
    </>
  )
}

// ── What's coming, on a phone ──
// The next few things after the headline; routine entries aren't news. The
// whole week is the Week screen.
const UPCOMING_ROWS = 3
export function Upcoming({ events, now, todayStr, headline, onOpen }) {
  const list = events
    .filter(e => !e.routine && e.date >= todayStr && !(e.date === todayStr && isOver(e, now)))
    .filter(e => !(headline && e.key === headline.key && e.date === headline.date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, UPCOMING_ROWS)
  const when = date => {
    if (date === todayStr) return 'Today'
    const d = new Date(`${date}T00:00:00`)
    return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
  }
  return (
    <section className="gl-up" aria-label="Coming up">
      <div className="gl-up-head">
        <h2 className="gl-sec">Coming up</h2>
        <button type="button" className="gl-up-all" onClick={() => goTo('recipes', 'week')}>See the week</button>
      </div>
      {!list.length && <p className="gl-up-none">Nothing else on the calendar yet</p>}
      {list.map((e, i) => (
        <button key={`${e.date}-${e.key}-${i}`} type="button" className="gl-up-row" onClick={() => onOpen(e)}>
          <span className="gl-up-when"><b>{when(e.date)}</b>{e.time && <span>{shortTime(e.time)}</span>}</span>
          <span className="gl-up-title"><Who name={whose(e)} />{e.title}</span>
        </button>
      ))}
    </section>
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

export function Outlook({ days, onDay, now, said = '' }) {
  return (
    <div className="gl-outlook" role="group" aria-label="The week ahead">
      {days.map(d => {
        // Keep the dot and time together when the title wraps.
        const lead = d.leadText.replace(/ · (\d+(?::\d+)?) (AM|PM)$/, ' ·\u00a0$1\u00a0$2')
        // "Free time" only when nothing has a set time that day
        const free = d.free && !d.events.some(e => e.time)
        const text = d.isToday ? '' : lead || d.plan || (free ? 'Free time' : '')
        const rows = d.isToday ? todayRows(d.events, now) : []
        const named = rows.map(e => `${e.person ? `${e.person}: ` : ''}${e.title}${e.time ? ` ${shortTime(e.time)}` : ''}`)
        return (
          <button key={d.date} type="button" aria-current={d.isToday ? 'date' : undefined} className={`gl-od is-${d.tone}${d.isToday ? ' is-today' : ''}${d.weekend ? ' is-weekend' : ''}`} onClick={() => onDay(d.date)}
            aria-label={`${d.dayName} ${d.dayNum}: ${[TONE_LABEL[d.tone], named.join(', ') || d.leadText || d.plan || (free ? 'free time' : 'nothing planned'), d.prep[0]].filter(Boolean).join(', ')}`}>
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
              {text && <span className="gl-od-text">{lead && text === lead && <Who name={whose(d.lead)} />}{text}{d.more > 0 ? ` +${d.more}` : ''}</span>}
              {rows.map(e => (
                <span key={e.key} className={`gl-od-event${isOver(e, now) ? ' is-over' : ''}`}>
                  {e.time && <b>{shortTime(e.time).replace(' ', '\u00a0')}</b>} <Who name={whose(e)} />{e.title}
                </span>
              ))}
              {d.isToday && d.events.length > rows.length && <span className="gl-od-more">+{d.events.length - rows.length} more</span>}
              {d.isToday && !d.events.length && <span className="gl-od-text">Nothing on the calendar</span>}
              {free && !d.tags.important && d.leadText && <span className="gl-od-free">Free time</span>}
              {d.tags.prep && !d.tags.important && <span className="gl-od-prep">{d.prep[0] && !said.includes(d.prep[0]) ? `Get ready · ${d.prep[0]}` : 'Get ready'}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
export { shortTime }
