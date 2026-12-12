import { isStale, asOfLabel } from '../../utils/freshness'
import Icon from '../../components/Icon/Icon'
import WeatherIcon from '../../components/WeatherIcon/WeatherIcon'
import { dateParts, DAY_ABBR } from '../../utils/calendar'
import { dayTag } from '../../scene/almanac'
import { Card } from './glanceShared'

// ── The Week Ahead ────────────────────────────────────────────────────
// Seven day cards from today: the date, the forecast, one short line (the
// big thing and when to leave, "Busy · 3 events", or "Open day") and what's
// for dinner. The same person booked twice at once gets a small warning.
// Tap a day for everything about it, with each event tappable (and, on an
// open Sunday, a way to plan an adventure).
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

export default function WeekStrip({ days, status, onDay }) {
  return (
    <Card className="gl-week" label="The Week Ahead" actions={<CalendarStatus status={status} />}>
      <div className="gl-days">
        {days.map(d => {
          const tag = dayTag(d)
          const clash = d.events.some(e => e.clash)
          return (
            <button key={d.date} type="button" className={`gl-daycard${d.isToday ? ' is-today' : ''}${d.weekend ? ' is-weekend' : ''}`}
              onClick={() => onDay(d.date)} aria-label={`${d.isToday ? 'Today' : d.label} ${d.dayNum}: ${tag.text}${clash ? ', two things at once' : ''}`}>
              <span className="gl-dc-dow">{d.label}</span>
              <b className="gl-dc-num">{d.dayNum}</b>
              {d.weather && (
                <span className="gl-dc-weather" title={d.weather.condition}>
                  <WeatherIcon emoji={d.weather.icon} className="gl-dc-icon" />
                  <span>{d.weather.high != null ? `${d.weather.high}°` : ''}</span>
                </span>
              )}
              <span className={`gl-dc-tag is-${tag.tone}`}>
                {tag.text}{clash && <Icon name="alert" size="1em" className="gl-clash-icon" />}
              </span>
              {d.dinner && <span className="gl-dc-dinner"><Icon name="utensils" size="1em" /> {d.dinner}</span>}
            </button>
          )
        })}
      </div>
    </Card>
  )
}
