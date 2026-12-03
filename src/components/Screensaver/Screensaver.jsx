import { useEffect, useState } from 'react'
import SceneCanvas from '../SceneCanvas/SceneCanvas'
import PersonTag from '../PersonTag/PersonTag'
import { useClock } from '../../hooks/useClock'
import { useWeather } from '../../hooks/useWeather'
import useFamilyScene, { moodLine } from '../../scene/useFamilyScene'
import useFamilyContext from '../../family/useFamilyContext'
import { saverMessages } from '../../family/context'
import { getSky, sunLine, setSaverOpen, preview } from '../../scene/sky'
import { classifyEvent, evSummary, shortTime, getDayDiff, timeToMinutes } from '../../utils/calendar'
import './Screensaver.css'

// ── Screensaver for the wall screen ───────────────────────────────────
// After a few quiet minutes the dashboard fades into the full family
// scene. It's laid out to read from across the room (about 15 ft from a
// 15" screen): a big clock top right, today's events in a band across
// the bottom over the street, and the weather, sun, dinner and reminders
// top left. One tap anywhere brings the dashboard back; that tap is used
// up by the screensaver, so it never also presses whatever was underneath.
//
// Only on screens wider than a phone (phones lock themselves). Minutes
// come from VITE_SCREENSAVER_MINUTES (default 5; 0 turns it off).
// ?idle=20 shows it after 20 seconds, ?saver=1 shows it right away.
// The scene animates on its own; for someone who's asked their device for
// reduced motion (or ?still=1) it's a still picture, redrawn each minute.
// The cards under the chips come from the same reading of the family's
// data as At a Glance (family/context.js), in short across-the-room form:
// at most three — departures and urgent things first, then dinner, then
// one nice-to-know that changes every few minutes.
const MINUTES = Number(import.meta.env.VITE_SCREENSAVER_MINUTES ?? 5)
const idleMs = () => {
  const s = parseFloat(preview('idle'))
  return s > 0 ? s * 1000 : MINUTES * 60000
}
const enabled = () => preview('saver') === '1' || parseFloat(preview('idle')) > 0 || (MINUTES > 0 && window.innerWidth > 640)
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']
// More than this and the rest become "+N more": the band is one row, and
// three keeps each title big enough to read across the room
const MAX_EVENTS = 3
const still = () => preview('still') === '1' || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

// One day's events, all-day first, then by start time. Calendar payloads
// can be bare strings; those count as all-day.
function dayEvents(data, diff) {
  const day = (data?.calDays || []).find(d => getDayDiff(d.date) === diff)
  return (day?.events || [])
    .map(ev => typeof ev === 'string' ? { summary: ev, isAllDay: true } : ev)
    .sort((a, b) => (a.isAllDay ? -1 : timeToMinutes(a.startTime)) - (b.isAllDay ? -1 : timeToMinutes(b.startTime)))
}

// What's left today (an event drops off once it ends, or an hour after it
// starts when it has no end time). Once today is done, tomorrow's.
function eventsToShow(data, now) {
  const mins = now.getHours() * 60 + now.getMinutes()
  const left = dayEvents(data, 0).filter(ev => {
    if (ev.isAllDay) return true
    const end = timeToMinutes(ev.endTime)
    return (end >= 0 ? end : timeToMinutes(ev.startTime) + 60) > mins
  })
  if (left.length) return { label: 'Today', events: left }
  const tomorrow = dayEvents(data, 1)
  if (tomorrow.length) return { label: 'Nothing else today · Tomorrow', events: tomorrow }
  return { label: 'Today', events: [] }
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

  // Let the top bar's scene rest while this one's up; any key closes it.
  // The text drifts a little every few minutes so a wall screen doesn't
  // hold the same bright pixels for hours.
  useEffect(() => {
    setSaverOpen(open)
    if (!open) return
    const onKey = () => setOpen(false)
    window.addEventListener('keydown', onKey)
    const id = setInterval(() => setShift(s => (s + 1) % 6), 4 * 60000)
    return () => { window.removeEventListener('keydown', onKey); clearInterval(id); setSaverOpen(false) }
  }, [open])

  if (!open) return null
  return <SaverContent shift={shift} onClose={() => setOpen(false)} />
}

function SaverContent({ shift, onClose }) {
  const { clock, date } = useClock()
  const { days } = useWeather()
  const { data, mood, moments } = useFamilyScene()
  const { ctx } = useFamilyContext()
  const sky = getSky()
  const sun = sunLine(sky)
  const today = days[0]
  const lately = moodLine(mood, sky.season)
  // Today's forecast as a chip; the scene shows the rest (its clouds,
  // rain, snow and wind follow the same forecast)
  const forecast = today ? `${today.condition}${today.high != null ? `, high ${today.high}°` : ''}${today.low != null ? `, low ${today.low}°` : ''}` : ''
  // Re-read every render; the clock re-renders this once a minute, so
  // finished events drop off on time
  const { label, events } = eventsToShow(data, new Date())
  const shown = events.slice(0, MAX_EVENTS)
  const more = events.length - shown.length
  const messages = saverMessages(ctx, events.map(ev => ({ title: classifyEvent(evSummary(ev)).title, date: ctx.todayStr })))
  // When to leave, next to a tournament's start time in the band
  const leaveFor = summary => ctx.tournaments.find(x => x.t.summary === summary && x.leave && x.state === 'before')?.leave.time
  const offsets = [[0, 0], [10, 6], [20, 0], [10, -6], [0, 6], [16, -4]]
  const [dx, dy] = offsets[shift]

  return (
    // Closes on click (not pointerdown) so the whole tap lands here and
    // nothing underneath gets pressed
    <div className="saver" role="button" tabIndex={-1} aria-label="Tap to return to the dashboard" onClick={onClose}>
      <SceneCanvas variant="full" mood={mood} moments={moments} condition={today?.condition} high={today?.high} still={still()} />
      <div className="saver-scrim" />
      <div className="saver-layer" style={{ transform: `translate(${dx}px, ${dy}px)` }}>
        <div className="saver-time">
          <div className="saver-clock">{clock}</div>
          <div className="saver-date">{date}</div>
        </div>

        <div className="saver-text">
          <div className="saver-chips">
            {forecast && <span className="saver-chip is-weather"><i /> {forecast}</span>}
            <span className={`saver-chip${sun.night ? ' is-night' : ''}`}><i /> {sun.text}</span>
            {lately && <span className="saver-chip is-mood"><i /> {lately}</span>}
          </div>
          {messages.map(m => (
            <div key={m.id} className={`saver-card is-${m.tone}`}>
              <span className="saver-value">{m.text}</span>
              {m.sub && <span className="saver-sub">{m.sub}</span>}
            </div>
          ))}
        </div>

        <div className="saver-events">
          <div className="saver-events-head">
            <span className="saver-events-label">{label}</span>
            <span className="saver-hint">Tap anywhere to go back</span>
          </div>
          {shown.length === 0 ? (
            <div className="saver-events-empty">Nothing on the calendar</div>
          ) : (
            <div className="saver-events-row" data-count={shown.length + (more > 0 ? 1 : 0)}>
              {shown.map((ev, i) => {
                const cls = classifyEvent(evSummary(ev))
                return (
                  <div className="saver-event" key={i}>
                    <span className="saver-event-time">
                      {leaveFor(evSummary(ev)) && <span className="saver-leave">Leave {shortTime(leaveFor(evSummary(ev)))} ·</span>}
                      {ev.isAllDay ? 'All day' : shortTime(ev.startTime)}
                      {cls.person && <PersonTag name={cls.person} />}
                    </span>
                    <span className="saver-event-title">{cls.title}</span>
                  </div>
                )
              })}
              {more > 0 && <div className="saver-event is-more">+{more} more</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
