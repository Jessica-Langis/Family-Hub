import { useState, useMemo, Component } from 'react'
import useFamilyContext from '../../family/useFamilyContext'
import Icon from '../../components/Icon/Icon'
import { goTo } from '../../utils/intents'
import Hero from './Hero'
import TodayPanel from './TodayPanel'
import QuickActions from './QuickActions'
import WeekStrip, { weekDays } from './WeekStrip'
import DinnerCard from './DinnerCard'
import { AttentionCard, ComingUpCard } from './SideCards'
import Bulletin from './Bulletin'
import { EventDetailModal, DayModal } from './glanceShared'
import './Glance.css'

// ── At a Glance — the Family Briefing, the screen by the front door ──
// What the family needs to know and decide, worked out from the hub's own
// data (family/context.js) so it changes with the day:
//   Main column   the hero (what today is about, with a picture) · Today
//                 (what's left, and a few time-of-day lines) · quick
//                 actions · the week ahead
//   Side column   Needs Attention · Tonight's Dinner · Coming Up · Bulletin
// Family opportunities (an open Sunday, a movie night) and open votes show
// up inside these, not as panels of their own. On a tablet or desktop the
// page fits the screen (each card scales its text to its share); on a
// phone it's one scrolling column, most important first.
// The calendar and everything else reload every 15 minutes and when the
// screen wakes; the clock-driven parts update every minute.

export default function Glance() {
  const { ctx, data, status } = useFamilyContext()
  const [event, setEvent] = useState(null)
  const [dayOpen, setDayOpen] = useState(null)
  const days = useMemo(() => weekDays({ ...ctx, dinnerPlans: data.dinners }), [ctx, data.dinners])
  const loaded = !!status.loadedAt || !!data.calDays
  const openDay = date => {
    const d = days.find(x => x.date === date)
    if (d) setDayOpen(d)
    else {
      const evs = ctx.events.filter(e => e.date === date)
      setDayOpen({ date, events: evs, weather: ctx.forecast[date] })
    }
  }

  return (
    <GlanceErrorBoundary>
      <div className="gl-page">
        <div className="gl-main">
          <Hero ctx={ctx} onOpen={setEvent} onDay={openDay} />
          <TodayPanel ctx={ctx} loaded={loaded} failed={status.calendarFailed} onOpen={setEvent} onDay={openDay} />
          <QuickActions ctx={ctx} polls={data.polls || []} onDay={openDay}
            onPost={() => goTo('glance', 'post-note')} onVote={() => goTo('glance', 'start-vote')} />
          <WeekStrip days={days} status={status} onDay={openDay} />
        </div>
        <div className="gl-side">
          <AttentionCard ctx={ctx} onOpen={setEvent} />
          <DinnerCard ctx={ctx} recipes={data.recipes || []} />
          <ComingUpCard ctx={ctx} onOpen={setEvent} />
          <Bulletin />
        </div>
      </div>
      {event && <EventDetailModal ev={event} onClose={() => setEvent(null)} />}
      {dayOpen && <DayModal day={dayOpen} onOpenEvent={ev => { setDayOpen(null); setEvent(ev) }} onClose={() => setDayOpen(null)} />}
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
