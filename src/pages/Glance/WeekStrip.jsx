import { isStale, asOfLabel } from '../../utils/freshness'
import Icon from '../../components/Icon/Icon'
import FitList from '../../components/FitList/FitList'
import WeatherIcon from '../../components/WeatherIcon/WeatherIcon'
import { dateParts, DAY_ABBR, shortTime } from '../../utils/calendar'
import { Card, tapProps } from './glanceShared'

// ── A Week at a Glance ────────────────────────────────────────────────
// Seven columns from today: each day's forecast and events, plus what's
// for dinner. Tournaments and other big things stand out (with when to
// leave, when it's known); weekends are shaded a touch; the same person
// booked twice at once gets a small warning; an open Sunday gets a gentle
// "adventure?" nudge. Tap a day's name for everything about that day.
export function weekDays(ctx) {
  const { t, events, forecast, plans, tournaments, clashes } = ctx
  const dinners = Object.fromEntries((ctx.dinnerPlans || []).filter(p => p.name).map(p => [p.date, p.name]))
  const clashSet = new Set(clashes.flatMap(c => [c.a, c.b]))
  const leaveFor = Object.fromEntries(tournaments.filter(x => x.leave).map(x => [`${x.t.date}|${x.t.summary}`, x.leave.time]))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i)
    const date = dateParts(d)
    const list = events.filter(e => e.date === date).map(e => ({ ...e, clash: clashSet.has(e), leave: leaveFor[`${e.date}|${e.summary}`] }))
    const dow = d.getDay()
    return {
      date, dow, label: i === 0 ? 'Today' : DAY_ABBR[dow], dayNum: d.getDate(), isToday: i === 0,
      weekend: dow === 0 || dow === 6, events: list, weather: forecast[date], dinner: dinners[date], plan: plans[date],
      openSunday: dow === 0 && !plans[date] && !list.some(e => !e.routine),
    }
  })
}

// "Updated 9:42 AM" from the calendar's last load that worked (not the
// last try). Once anything on this screen is past its freshness tier
// (utils/freshness), it says which, and since when.
const WATCHED = { calDays: 'calendar', dinners: 'dinner', chores: 'tasks', grocery: 'shopping', polls: 'votes', plans: 'plans' }
const clock = ms => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export function CalendarStatus({ status }) {
  const at = status?.partAt || {}
  const stale = Object.keys(WATCHED).filter(k => isStale(k, at[k]))
  if (stale.length) {
    const oldest = Math.min(...stale.map(k => at[k]))
    const names = stale.map(k => WATCHED[k]).join(', ')
    return <span className="glance-cal-status is-warn"><Icon name="alert" size="1em" /> Not updating: {names} · {asOfLabel(oldest)}</span>
  }
  if (!at.calDays) return null
  return <span className="glance-cal-status">Updated {clock(at.calDays)}</span>
}

export default function WeekStrip({ days, status, onOpen, onDay }) {
  return (
    <Card className="glance-lookahead-card gl-week" label="A Week at a Glance" actions={<CalendarStatus status={status} />}>
      <div className="glance-lookahead-grid">
        {days.map(d => (
          <div key={d.date} className={`glance-look-day${d.isToday ? ' is-today' : ''}${d.weekend ? ' is-weekend' : ''}`}>
            <div className="glance-look-dayname glance-tappable" {...tapProps(() => onDay(d.date))} title="See the whole day">
              {d.label} <span className="glance-look-daynum">{d.dayNum}</span>
            </div>
            {d.weather && (
              <span className="glance-look-weather" title={d.weather.condition}>
                <WeatherIcon emoji={d.weather.icon} className="glance-look-weather-icon" />
                <span className="glance-look-weather-hi">{d.weather.high != null ? `${d.weather.high}°` : '—'}</span>
                {d.weather.low != null && <span className="glance-look-weather-lo">{d.weather.low}°</span>}
              </span>
            )}
            <FitList className="glance-look-events" title={d.isToday ? 'Today' : `${d.label} ${d.dayNum}`}>
              {d.events.length === 0
                ? (d.openSunday
                    ? <span className="gl-open-sunday glance-tappable" {...tapProps(() => onDay(d.date))}><Icon name="sparkle" size="1em" /> Open — adventure?</span>
                    : <span className="glance-look-none">—</span>)
                : d.events.map((ev, i) => (
                    <span key={i} className={`glance-look-ev glance-tappable${ev.isSports ? ' is-sport' : ''}${ev.major ? ' is-major' : ''}${ev.routine ? ' is-routine' : ''}${ev.clash ? ' is-clash' : ''}`} {...tapProps(() => onOpen(ev))}>
                      {ev.person && <span className="glance-look-ev-who" data-person={ev.person.toLowerCase()}>{ev.person}{ev.clash && <Icon name="alert" size="0.95em" className="gl-clash-icon" />}</span>}
                      <span className="glance-look-ev-title">{ev.kind === 'tournament' && <Icon name="medal" size="1em" />} {ev.title}</span>
                      {(ev.time || ev.leave) && (
                        <span className="glance-look-ev-time">{ev.leave && <b className="gl-leave">Leave {ev.leave}</b>}{ev.leave && ev.time && ' · '}{ev.time && shortTime(ev.time)}</span>
                      )}
                    </span>
                  ))}
            </FitList>
            {(d.dinner || d.plan) && (
              <div className="gl-look-extra">
                {d.plan && <span className="gl-look-plan"><Icon name="mountain" size="1em" /> {d.plan}</span>}
                {d.dinner && <span className="gl-look-dinner"><Icon name="utensils" size="1em" /> {d.dinner}</span>}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  )
}

