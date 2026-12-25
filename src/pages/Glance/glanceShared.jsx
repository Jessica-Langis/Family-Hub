import { isMine } from '../../family/add'
import { getMe } from '../../family/device'
import { useEffect } from 'react'
import useAutoFit from '../../hooks/useAutoFit'
import Icon from '../../components/Icon/Icon'
import WeatherIcon from '../../components/WeatherIcon/WeatherIcon'
import { countdownLabel, shortTime, dateParts } from '../../utils/calendar'
import { goTo } from '../../utils/intents'
import { isStale, asOfLabel } from '../../utils/freshness'

// ── Bits every At a Glance card uses ──────────────────────────────────

// A card: label (and optional buttons) on top; the text scales to fit its
// share of the screen (useAutoFit) so the page never scrolls on a tablet
// `note`: something quiet beside the label (an <AsOf> freshness note)
export function Card({ className = '', label, icon, note, actions, children, as: Tag = 'section', ...rest }) {
  const ref = useAutoFit()
  return (
    <Tag ref={ref} className={`gl-card fit-scope ${className}`} {...rest}>
      {(label || actions) && (
        <header className="gl-card-head">
          {label && <span className="glance-card-label">{icon && <Icon name={icon} size="1em" />} {label}</span>}
          {note}
          {actions && <span className="gl-card-actions">{actions}</span>}
        </header>
      )}
      {children}
    </Tag>
  )
}

// Rows that open something: a click, Enter or Space
export function tapProps(open) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: open,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } },
  }
}

// Where a tap on an item goes: its own tab (with the dialog to open), or
// the event's details
export function follow(item, openEvent) {
  if (item.link) goTo(item.link.tab, item.link.intent)
  else if (item.event) openEvent(item.event)
  else if (item.action) item.action()
}

export const Who = ({ name, className = 'gl-who' }) =>
  name ? <span className={className} data-person={name.toLowerCase()}>{name}</span> : null

export function TodayWeather({ w, className = 'gl-weather' }) {
  if (!w) return null
  return (
    <span className={className} title={w.condition}>
      <WeatherIcon emoji={w.icon} className="gl-weather-icon" />
      {w.high != null && <b>{w.high}°</b>}
      {w.low != null && <span className="gl-weather-lo">{w.low}°</span>}
      <span className="gl-weather-cond">{w.condition}</span>
    </span>
  )
}

// ── Event details ──
export function EventDetailModal({ ev, extra, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const d = new Date(ev.date + 'T00:00:00')
  const dateStr = !isNaN(d.getTime()) ? d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : ev.date
  const timeStr = ev.time ? `${ev.time}${ev.endTime ? ` – ${ev.endTime}` : ''}` : 'All day'
  return (
    <div className="fun-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="fun-overlay-box glance-event-modal" role="dialog" aria-modal="true" aria-label="Event details">
        <button className="overlay-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        <div className="glance-event-modal-kicker">
          <Icon name={ev.isSports ? 'medal' : 'calendar'} size="1em" /> {countdownLabel(ev.date)}
        </div>
        <div className="glance-event-modal-title"><Who name={ev.person} className="glance-today-person" />{ev.title}</div>
        <div className="glance-event-modal-line">{dateStr}</div>
        <div className="glance-event-modal-line">{timeStr}</div>
        {ev.location && <div className="glance-event-modal-line"><Icon name="pin" size="1em" /> {ev.location}</div>}
        {extra}
      </div>
    </div>
  )
}

// ── One day, in full: events, dinner, the Sunday plan, the weather ──
export function DayModal({ day, onOpenEvent, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const d = new Date(day.date + 'T00:00:00')
  return (
    <div className="fun-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="fun-overlay-box glance-event-modal gl-day-modal" role="dialog" aria-modal="true" aria-label="Day details">
        <button className="overlay-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        <div className="glance-event-modal-kicker"><Icon name="calendar" size="1em" /> {countdownLabel(day.date)}</div>
        <div className="glance-event-modal-title">{d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        {day.weather && <TodayWeather w={day.weather} />}
        <div className="gl-day-list">
          {day.events.length === 0 && <div className="gl-muted">Nothing on the calendar</div>}
          {day.events.map((ev, i) => (
            <div key={i} className={`gl-day-row glance-tappable${isMine(ev, getMe()) ? ' is-mine' : ''}${ev.major ? ' is-major' : ''}${ev.routine ? ' is-routine' : ''}`} {...tapProps(() => onOpenEvent(ev))}>
              <span className="gl-day-time">{ev.time ? shortTime(ev.time) : 'All day'}</span>
              <span className="gl-day-title"><Who name={ev.person} />{ev.title}</span>
              {ev.leave && <span className="gl-leave">Leave {ev.leave}</span>}
            </div>
          ))}
        </div>
        {day.dinner && <div className="gl-day-extra"><Icon name="utensils" size="1em" /> Dinner: <b>{day.dinner}</b></div>}
        {day.plan && <div className="gl-day-extra"><Icon name="mountain" size="1em" /> Plan: <b>{day.plan}</b></div>}
        {day.date >= dateParts(new Date()) && (
          <button className="gl-link-btn" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('fh-add', { detail: { date: day.date } })) }}>
            <Icon name="plus" size="1em" /> Add to this day
          </button>
        )}
        {day.openSunday && (
          <button className="gl-link-btn" onClick={() => { onClose(); goTo('outings', 'plan-sunday') }}>
            <Icon name="sparkle" size="1em" /> Looks open — plan an adventure
          </button>
        )}
      </div>
    </div>
  )
}

// "Updated 9:42 AM" from the calendar's last load that worked (not the
// last try). Once anything on this screen is past its freshness tier
// (utils/freshness), it says which, and since when. Kept on At a Glance
// (under the week) so a stuck kiosk never looks current.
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
