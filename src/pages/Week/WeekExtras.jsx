import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import useFamilyContext from '../../family/useFamilyContext'
import { prepTimeline, sundayDigest, recommendations, weekOutlook } from '../../family/intelligence'
import { isOver } from '../../family/context'
import { goTo } from '../../utils/intents'
import { countdownWhen, shortTime } from '../../utils/calendar'
import { addDays } from '../Recipes/dinnerPlan'
import { isMine } from '../../family/add'
import { getMe } from '../../family/device'
import { Card, tapProps, Who, TodayWeather, EventDetailModal, DayModal, CalendarStatus } from '../Glance/glanceShared'
import { ComingUpCard } from '../Glance/SideCards'
import './Week.css'

// ── What the Week screen adds around the dinner planner ───────────────
// Each day's events sit with its dinner (one row per day), and below the
// days: what needs getting ready, what's coming and the week in brief.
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

// The calendar for one day of the planner. Finished events stay, marked.
export function useWeekEvents() {
  const { ctx, data, status } = useFamilyContext()
  const [event, setEvent] = useState(null)
  const [day, setDay] = useState(null)
  const outlook = Object.fromEntries(weekOutlook({ ...ctx, dinnerPlans: data.dinners }).map(d => [d.date, d]))
  const dayExtra = date => {
    const d = outlook[date]
    const events = d ? d.events : ctx.events.filter(e => e.date === date)
    // The calendar that's loaded runs from today for 60 days: outside that,
    // say nothing rather than claim a day was empty
    const covered = date >= ctx.todayStr && date < addDays(ctx.todayStr, 60)
    return (
      <div className="wk-day">
        <div className="wk-top">
          <button type="button" className="wk-open" onClick={() => setDay(date)} aria-label={`Open ${date}`}>
            {d?.weather && <TodayWeather w={d.weather} />}
            <span>Day details</span>
          </button>
          {d?.plan && <span className="wk-plan"><Icon name="mountain" size="1em" /> {d.plan}</span>}
        </div>
        {events.length === 0 && covered && <span className="wk-free">{data.calDays ? 'Nothing on the calendar' : 'Loading the calendar…'}</span>}
        {events.map((ev, i) => {
          const done = isOver(ev, ctx.t)
          return (
            <button type="button" key={i} className={`wk-event${done ? ' is-done' : ''}${isMine(ev, getMe()) ? ' is-mine' : ''}`} onClick={() => setEvent(ev)}>
              <span className="wk-time">{done ? <Icon name="check" size="1em" /> : null}{ev.time ? shortTime(ev.time) : 'All day'}</span>
              <span className="wk-title"><Who name={ev.person} />{ev.title}{done && <span className="wk-done"> · Done</span>}</span>
              {ev.leave && <span className="gl-leave">Leave {ev.leave}</span>}
            </button>
          )
        })}
      </div>
    )
  }
  const open = day && (outlook[day] || { date: day, events: ctx.events.filter(e => e.date === day), weather: ctx.forecast[day] })
  const modals = (
    <>
      {open && !event && <DayModal day={open} onOpenEvent={setEvent} onClose={() => setDay(null)} />}
      {event && <EventDetailModal ev={event} onClose={() => setEvent(null)} />}
    </>
  )
  const below = (
    <div className="wk-below">
      <Card className="gl-prep-card" label="Getting ready" icon="backpack"><PrepGroups ctx={ctx} /></Card>
      <ComingUpCard ctx={ctx} onOpen={setEvent} />
      <Card className="gl-digest-card" label="The week ahead" icon="calendar" note={<CalendarStatus status={status} />}><Digest ctx={ctx} /></Card>
    </div>
  )
  return { dayExtra, modals, below }
}
