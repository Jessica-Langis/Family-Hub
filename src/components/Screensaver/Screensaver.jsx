import { useEffect, useState } from 'react'
import PersonTag from '../PersonTag/PersonTag'
import ClockWeather from '../ClockWeather/ClockWeather'
import LivingWorld from '../../scene/world/LivingWorld'
import useWorld from '../../scene/world/useWorld'
import useFamilyContext from '../../family/useFamilyContext'
import { saverMessages } from '../../family/context'
import { preview } from '../../scene/sky'
import { shortTime } from '../../utils/calendar'
import { requestRefresh } from '../../api/useStaleRefresh'
import './Screensaver.css'

// ── Screensaver: a closer look into the same world ────────────────────
// After a few quiet minutes the dashboard fades into the living world, nearer:
// the porch, the property, or the wide neighborhood, chosen by the day
// (scene/world/director.js) and changing slowly. Same drawing, same light,
// same weather and belongings as At a Glance; it just looks more closely.
// Over it: a big clock and the weather (upper right), and a quiet line
// along the bottom with the next big thing, the departure, tomorrow's
// essentials. Nothing private (no chores, no planning), no controls.
// Time-sensitive things (a departure within the hour) get bigger.
// One tap anywhere brings the dashboard back; that tap is used up by the
// screensaver, so it never also presses whatever was underneath.
//
// Only on screens wider than a phone (phones lock themselves). Minutes
// come from VITE_SCREENSAVER_MINUTES (default 5; 0 turns it off).
// ?idle=20 shows it after 20 seconds, ?saver=1 shows it right away.
const MINUTES = Number(import.meta.env.VITE_SCREENSAVER_MINUTES ?? 5)
const idleMs = () => {
  const s = parseFloat(preview('idle'))
  return s > 0 ? s * 1000 : MINUTES * 60000
}
const enabled = () => preview('saver') === '1' || parseFloat(preview('idle')) > 0 || (MINUTES > 0 && window.innerWidth > 640)
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']
const dateLabel = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

// Reserve one slot for the next major event even on a busy calendar.
function upcomingEvents(ctx) {
  const future = ctx.comingUp.filter(e => e.date > ctx.todayStr && e.kind !== 'holiday')
  const first = future[0]
  const second = future.slice(1).find(e => e.event?.major) || future[1]
  return [first, second].filter(Boolean)
}

export default function Screensaver() {
  const [open, setOpen] = useState(() => preview('saver') === '1')
  const [shift, setShift] = useState(0)

  // Idle timer
  useEffect(() => {
    if (open) return
    let timer = 0, lastMove = 0
    const arm = () => {
      clearTimeout(timer)
      if (enabled() && !document.hidden) timer = setTimeout(() => setOpen(true), idleMs())
    }
    const onActivity = e => {
      // pointermove fires constantly; only re-arm a few times a second
      if (e.type === 'pointermove') { const n = Date.now(); if (n - lastMove < 500) return; lastMove = n }
      arm()
    }
    ACTIVITY.forEach(ev => window.addEventListener(ev, onActivity, { passive: true }))
    document.addEventListener('visibilitychange', arm)
    window.addEventListener('resize', arm)
    arm()
    return () => {
      clearTimeout(timer)
      ACTIVITY.forEach(ev => window.removeEventListener(ev, onActivity))
      document.removeEventListener('visibilitychange', arm)
      window.removeEventListener('resize', arm)
    }
  }, [open])

  // Any key closes it.
  // The text drifts a little every few minutes so a wall screen doesn't
  // hold the same bright pixels for hours.
  useEffect(() => {
    if (!open) return
    const onKey = () => setOpen(false)
    window.addEventListener('keydown', onKey)
    const id = setInterval(() => setShift(s => (s + 1) % 6), 4 * 60000)
    // Closed (a key, a tap): catch up on whatever changed while it was up
    return () => { window.removeEventListener('keydown', onKey); clearInterval(id); requestRefresh() }
  }, [open])

  if (!open) return null
  return <SaverContent shift={shift} onClose={() => setOpen(false)} />
}

function SaverContent({ shift, onClose }) {
  const { ctx } = useFamilyContext()
  const world = useWorld('saver')
  const events = ctx.remaining.filter(e => !e.routine && e.date === ctx.todayStr)
    .sort((a, b) => Number(!!a.time) - Number(!!b.time))
  const shown = events.slice(0, 3)
  const more = events.length - shown.length
  const upcoming = upcomingEvents(ctx)
  const lines = saverMessages({ ...ctx, attention: [], next: null, opportunities: [], sundayOpen: false }, events)
  const dinner = lines.find(m => m.tone === 'dinner')
  const tomorrowDinner = ctx.tc.hour >= 19.5 && ctx.dinner.tomorrow
  const notes = lines.filter(m => m.id === 'occasion' || m.id === 'collection' || m.id === 'tourney-done' || (m.id === 'tourney' && ctx.tourney?.today))
  const hasFuture = upcoming.length > 0 || (tomorrowDinner && dinner)
  // When to leave, next to a tournament's start time in the band
  const tournamentFor = ev => ctx.tournaments.find(x => x.t.summary === ev.summary && x.t.date === ev.date && x.state === 'before')
  const leaveFor = ev => tournamentFor(ev)?.leave?.time
  const detailsFor = ev => {
    const match = ev.event && tournamentFor(ev.event)
    if (!match) return ''
    return [
      match.leave && `Leave ${shortTime(match.leave.time)}`,
      match.dayIn === 1 && match.prep && `Packing ${match.prep.done} of ${match.prep.total}`,
    ].filter(Boolean).join(' · ')
  }
  // A departure within the hour grows
  const soon = ctx.tourney?.today && ctx.tourney.state === 'before' && ctx.tourney.leave
  const offsets = [[0, 0], [10, 6], [20, 0], [10, -6], [0, 6], [16, -4]]
  const [dx, dy] = offsets[shift]

  return (
    // Closes on click (not pointerdown) so the whole tap lands here and
    // nothing underneath gets pressed
    <div className="saver" role="button" tabIndex={-1} aria-label="Tap to return to the dashboard" onClick={onClose}>
      <div className="saver-world" data-view={world.view}><LivingWorld env={world.env} dir={world.dir} sky={world.sky} view={world.view} motion={world.motion} emphasis={1.42} /></div>
      <div className="saver-scrim" />
      <div className="saver-layer" data-motion={world.motion} style={{ transform: `translate(${dx}px, ${dy}px)` }}>
        <ClockWeather size="xl" date className="saver-cw on-scene" />

        <div className={`saver-events${soon ? ' is-soon' : ''}`}>
          <section className="saver-today" aria-label="Today">
            <div className="saver-events-head">
              <span className="saver-events-label">Today</span>
              {notes.map(m => (
                <span key={m.id} className={`saver-note is-${m.tone}`}>
                  {m.text}{m.sub && <small>{m.sub}</small>}
                </span>
              ))}
            </div>
            {shown.length === 0 ? (
              <div className="saver-events-empty">No more highlights today</div>
            ) : (
              <div className="saver-events-row" data-count={shown.length}>
                {shown.map((ev, i) => (
                  <div className="saver-event" key={i}>
                    <span className="saver-event-time">
                      {leaveFor(ev) && <span className="saver-leave">Leave {shortTime(leaveFor(ev))} ·</span>}
                      {!ev.time ? 'All day' : shortTime(ev.time)}
                      {ev.person && <PersonTag name={ev.person} />}
                    </span>
                    <span className="saver-event-title">{ev.title}</span>
                  </div>
                ))}
              </div>
            )}
            {more > 0 && <div>+{more} more today</div>}
            {dinner && !tomorrowDinner && <div className="saver-dinner">{dinner.text}</div>}
          </section>
          {hasFuture && (
            <section className="saver-upcoming" aria-label="Coming up">
              <div className="saver-events-label">Coming up</div>
              {upcoming.map(ev => (
                <div className="saver-future" key={ev.date + ev.title}>
                  <time dateTime={ev.date}>
                    {ev.date === ctx.tomorrowStr && 'Tomorrow · '}
                    {dateLabel.format(new Date(ev.date + 'T12:00:00'))}
                    {ev.time && ` · ${shortTime(ev.time)}`}
                  </time>
                  <strong>{ev.title}</strong>
                  {detailsFor(ev)}
                </div>
              ))}
              {tomorrowDinner && dinner && <div className="saver-dinner">{dinner.text}</div>}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
