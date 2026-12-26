import { useState, useMemo, Component } from 'react'
import useFamilyContext from '../../family/useFamilyContext'
import Icon from '../../components/Icon/Icon'
import ClockWeather from '../../components/ClockWeather/ClockWeather'
import { ShortcutLinks } from '../../components/TopBar/Shortcuts'
import LivingWorld from '../../scene/world/LivingWorld'
import useWorld from '../../scene/world/useWorld'
import { weekOutlook, briefing } from '../../family/intelligence'
import { goTo } from '../../utils/intents'
import { Briefing, DinnerLine, Outlook, Upcoming } from './Ribbon'
import useCompact from '../../hooks/useCompact'
import NowList from './NowList'
import { todayItems, NOW_ROWS } from '../../family/todayItems'
import { getMe } from '../../family/device'
import Planning from './Planning'
import { EventDetailModal, DayModal, CalendarStatus, Who } from './glanceShared'
import './Glance.css'
import './GlanceStage.css'

// Only supplement the headline when the activity adds information.
// Birthday signals cover several dates, so avoid assigning a day or person.
function activityCue({ id, dayIn, away }, brief) {
  const headline = [brief.kicker, brief.text, brief.sub].join(' ')
  if (id === 'wrestling' && !/tournament|wrestling/i.test(headline)) {
    const when = dayIn === 0 ? 'today' : dayIn === 1 ? 'tomorrow' : `in ${dayIn} days`
    return `Wrestling ${when}`
  }
  if (id === 'birthday' && !/birthday/i.test(headline)) return 'Birthday week'
  if (id === 'camping' && !/camping/i.test(headline)) return 'Camping ahead'
  if (id === 'travel' && !away && !/trip|travel/i.test(headline)) return 'Trip coming up'
  return ''
}

// ── At a Glance: the living neighborhood, with the day written on it ──
// The picture is the page. Over it: the clock and weather in the upper
// corner, quiet shortcuts at the top left, and along the bottom, type on a
// gradient: the briefing, dinner (or a way to pick it), a short list of what
// matters now (only when something does) and the week's character. Everything else
// (preparation, the day's timeline, the Bulletin) is in the Planning sheet
// one tap away. The default screen never scrolls on a kiosk; on a phone it
// is a small scene over a scrolling column.

export default function Glance() {
  const { ctx, data, status } = useFamilyContext()
  const world = useWorld('glance')
  const [event, setEvent] = useState(null)
  const [selectedDate, setSelectedDate] = useState(null)
  const [planning, setPlanning] = useState(false)
  // A phone reads Today as a briefing, top to bottom (styles/phone.css)
  const compact = useCompact()
  const days = useMemo(() => weekOutlook({ ...ctx, dinnerPlans: data.dinners }), [ctx, data.dinners])
  const brief = useMemo(() => briefing(ctx, world.dir), [ctx, world.dir])
  // What the short list already says, so nothing is told twice
  const shown = todayItems(ctx, data, getMe()).slice(0, NOW_ROWS)
  const shownText = shown.map(a => a.text).join(' · ')
  const cueId = world.dir.dominant.id
  const cue = cueId === 'wrestling' && /tournament|wrestling/i.test(shownText) ? '' : activityCue(world.dir.dominant, brief)
  // Things in Details that aren't already on the screen
  const onScreen = new Set(shown.map(a => a.id))
  const more = ctx.attention.filter(a => a.id !== 'due-today' && a.id !== 'overdue' && !onScreen.has(a.id)).length
  const loaded = !!status.loadedAt || !!data.calDays
  const todayCount = ctx.events.filter(e => e.date === ctx.todayStr).length
  // Keep the open panel in sync when the calendar loads after a tap.
  const dayOpen = selectedDate && (days.find(d => d.date === selectedDate) || {
    date: selectedDate,
    events: ctx.events.filter(e => e.date === selectedDate),
    weather: ctx.forecast[selectedDate],
  })
  const solid = ctx.attention.some(a => a.urgency >= 75) || !!(ctx.tourney && ctx.tourney.state !== 'after')

  return (
    <GlanceErrorBoundary>
      <div className="gl-stage on-scene" data-ribbon={solid ? 'solid' : 'soft'} data-dominant={world.dir.dominant.id}>
        {compact && (
          <header className="gl-day-head">
            <h1>{ctx.t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
            <ShortcutLinks />
          </header>
        )}

        <div className="gl-world">
          <LivingWorld env={world.env} dir={world.dir} sky={world.sky} view={world.view} motion={world.motion} />
        </div>

        <header className="gl-top">
          {!compact && (
            <div className="gl-top-left">
              <button type="button" className="gl-brand" onClick={() => goTo('glance')}>Home Base</button>
              <div className="gl-shortcuts">
                <ShortcutLinks />
              </div>
            </div>
          )}
          <ClockWeather size="lg" date className="gl-cw" />
        </header>

        <section className="gl-ribbon" aria-label="Today and the week ahead">
          <div className="gl-ribbon-row">
            <div className="gl-summary">
              <div className="gl-status">
                {brief.kicker && <span className="gl-brief-kicker">{brief.kicker}</span>}
                {brief.person && !brief.text.includes(brief.person) && <Who name={brief.person} />}
                <CalendarStatus status={status} />
                {cue && <span className="gl-cue">{cue}</span>}
              </div>
              <Briefing b={brief} onOpen={setEvent} onDay={setSelectedDate} />
            </div>
            <div className="gl-ribbon-side">
              <div className="gl-meals-alerts">
                <DinnerLine ctx={ctx} known={Array.isArray(data.dinners)} change={compact} />
              </div>
              {!compact && <button type="button" className="gl-plan-btn" onClick={() => setPlanning(true)} aria-label={more > 0 ? `${more} more in Details` : 'Details'}><Icon name="list" size="1.1em" /> <span>{more > 0 ? `${more} more` : 'Details'}</span></button>}
            </div>
          </div>
          <NowList ctx={ctx} data={data} onOpen={setEvent} except={compact ? brief.text : ''} />
          {compact ? (
            <>
              <button type="button" className="gl-plan-btn" onClick={() => setPlanning(true)}>
                <Icon name="calendar" size="1.2em" />
                <span><b>Today’s full schedule</b><small>{todayCount ? `${todayCount} on the calendar` : 'Nothing on the calendar'}{more > 0 ? ` · ${more} more to check` : ''}</small></span>
                <Icon name="chevron" size="1em" />
              </button>
              <Upcoming events={ctx.events} now={ctx.t} todayStr={ctx.todayStr} headline={brief.event} onOpen={setEvent} />
            </>
          ) : <Outlook days={days} onDay={setSelectedDate} now={ctx.t} said={shownText} />}
        </section>

        {planning && <Planning compact={compact} ctx={ctx} data={data} status={status} loaded={loaded} onOpen={setEvent} onDay={setSelectedDate} onClose={() => setPlanning(false)} />}
      </div>
      {event && <EventDetailModal ev={event} onClose={() => setEvent(null)} />}
      {dayOpen && <DayModal day={dayOpen} onOpenEvent={ev => { setSelectedDate(null); setEvent(ev) }} onClose={() => setSelectedDate(null)} />}
    </GlanceErrorBoundary>
  )
}

// A broken card shows a message and a Retry, not a blank kiosk
class GlanceErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(e) { return { error: e } }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--muted)' }}>
          <div style={{ color: 'var(--danger)', marginBottom: 8 }}><Icon name="alert" size="1em" /> Something went wrong</div>
          <div style={{ fontFamily: 'monospace', fontSize: 'var(--fs-xs)', wordBreak: 'break-all', marginBottom: 20 }}>{this.state.error?.message}</div>
          <button style={{ padding: '6px 18px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', cursor: 'pointer', fontSize: 'var(--fs-md)' }}
            onClick={() => this.setState({ error: null })}>Retry</button>
        </div>
      )
    }
    return this.props.children
  }
}
