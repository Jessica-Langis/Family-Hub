import Icon from '../../components/Icon/Icon'
import FitList from '../../components/FitList/FitList'
import { shortTime } from '../../utils/calendar'
import { hasStarted } from '../../family/context'
import { clock } from '../../utils/wrestling'
import { Card, tapProps, follow, Who, TodayWeather } from './glanceShared'

// ── Today ─────────────────────────────────────────────────────────────
// What the family needs to know right now, not just the next thing on the
// calendar: the date and weather, a one-line headline (the next
// commitment, when to leave, or that the evening's quiet), the tournament
// when there is one, what's left today, and a few lines that change with
// the time of day — the morning's prep, after-school plans, tomorrow in
// the evening, the weekend on a Friday, the week ahead on a Sunday.
// Routine things (practice, garbage day) are listed, never shouted.
export default function TodayPanel({ ctx, loaded, failed, onOpen, onDay }) {
  const { t, headline, occasion, tourney, remaining, focus, countdowns, forecast, todayStr } = ctx
  const dateLine = t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const allDay = remaining.filter(e => !e.time)
  const timed = remaining.filter(e => e.time)
  const rows = [...allDay, ...timed]
  const emptyMsg = loaded ? 'Nothing else on the calendar today' : failed ? "Couldn't load the calendar" : 'Loading the calendar…'

  return (
    <Card className="gl-today">
      <div className="gl-today-top">
        <div className="gl-today-date">
          <span className="glance-card-label">Today</span>
          <span className="gl-today-dateline">{dateLine}</span>
        </div>
        <TodayWeather w={forecast[todayStr]} />
      </div>

      {occasion && <div className={`gl-occasion is-${occasion.kind}`}><Icon name={occasion.kind === 'birthday' ? 'gift' : 'sparkle'} size="1em" /> {occasion.text}</div>}

      <div className={`gl-headline is-${headline.tone}`} {...(headline.event ? tapProps(() => onOpen(headline.event)) : {})}>
        {headline.icon && <Icon name={headline.icon} size="0.9em" />} {headline.text}
      </div>

      {tourney && (tourney.today || tourney.dayIn === 1) && tourney.state !== 'after' && (
        <div className="gl-tourney glance-tappable" {...tapProps(() => onOpen({ ...tourney.t, title: tourney.t.title, isSports: true }))}>
          <span className="gl-tourney-name"><Icon name="medal" size="1em" /> {tourney.today ? '' : 'Tomorrow · '}{tourney.name}</span>
          <span className="gl-tourney-facts">
            {tourney.leave && <b className="gl-leave-big">Leave {tourney.leave.estimated ? '~' : ''}{tourney.leave.time}</b>}
            {tourney.d?.weighIn && <span>Weigh-in {clock(tourney.d.weighIn)}</span>}
            {tourney.d?.driver && <span>{tourney.d.driver.split(',').join(' & ')} driving</span>}
            {tourney.t.location && <span>{tourney.t.location.split(',')[0]}</span>}
            {forecast[tourney.t.date] && <span>{forecast[tourney.t.date].high}° {forecast[tourney.t.date].condition}</span>}
          </span>
          {tourney.prep && (
            <span className="gl-prep" title="From the Wrestling tab's packing lists">
              <span className="gl-prep-bar"><i style={{ width: `${Math.round((tourney.prep.done / tourney.prep.total) * 100)}%` }} /></span>
              Packed {tourney.prep.done} of {tourney.prep.total}
            </span>
          )}
        </div>
      )}

      <div className="gl-today-body">
        <div className="gl-today-list">
          <span className="gl-sub-label">Still today</span>
          {rows.length === 0 ? (
            <div className="gl-muted">{emptyMsg}</div>
          ) : (
            <FitList className="gl-rows" title="Today">
              {rows.map((ev, i) => (
                <div key={i} className={`gl-row glance-tappable${ev.major ? ' is-major' : ''}${ev.routine ? ' is-routine' : ''}${hasStarted(ev, t) ? ' is-now' : ''}`} {...tapProps(() => onOpen(ev))}>
                  <span className="gl-row-time">{!ev.time ? 'All day' : hasStarted(ev, t) ? 'Now' : shortTime(ev.time)}</span>
                  <span className="gl-row-title">{ev.kind === 'tournament' && <Icon name="medal" size="1em" />}<Who name={ev.person} />{ev.title}</span>
                </div>
              ))}
            </FitList>
          )}
        </div>
        {(focus.length > 0 || countdowns.length > 0) && (
          <div className="gl-today-focus">
            {focus.map(f => (
              <div key={f.id} className={`gl-focus${f.soft ? ' is-soft' : ''}${f.strong ? ' is-strong' : ''}${f.link || f.action ? ' glance-tappable' : ''}`}
                {...(f.link ? tapProps(() => follow(f, onOpen)) : f.action === 'tomorrow' ? tapProps(() => onDay(ctx.tomorrowStr)) : {})}>
                <Icon name={f.icon} size="1em" />
                <span>{f.soft && <span className="gl-maybe">Maybe · </span>}{f.text}</span>
              </div>
            ))}
            {countdowns.length > 0 && (
              <div className="gl-countdowns">
                {countdowns.map((c, i) => (
                  <span key={i} className="gl-countdown glance-tappable" {...tapProps(() => onOpen(c.event))}>{c.text}</span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
