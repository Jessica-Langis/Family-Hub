import { useEffect, useState } from 'react'
import AlmanacScene from './AlmanacScene'
import PersonTag from '../PersonTag/PersonTag'
import { useClock } from '../../hooks/useClock'
import { useWeather, shortCondition } from '../../hooks/useWeather'
import useFamilyContext from '../../family/useFamilyContext'
import { saverMessages } from '../../family/context'
import { collectionFor, lightBucket, weatherKind, landscapeOf } from '../../scene/almanac'
import { getSky, sunLine, preview } from '../../scene/sky'
import { shortTime } from '../../utils/calendar'
import { requestRefresh } from '../../api/useStaleRefresh'
import './Screensaver.css'

// ── Screensaver for the wall screen ───────────────────────────────────
// After a few quiet minutes the dashboard fades into a painted landscape
// for the season, lit for the hour and the weather, with the family's
// collection of objects on the rock shelf (AlmanacScene). It's laid out
// to read from across the room (about 15 ft from a 15" screen): a big
// clock top right, today's events in a band across the bottom with the
// weather and sunrise/sunset at its right end along with tonight's dinner. Nothing private: anyone
// walking in can see it, so the family's "lately" stays off it. One tap anywhere brings the dashboard back; that tap is used
// up by the screensaver, so it never also presses whatever was underneath.
//
// Only on screens wider than a phone (phones lock themselves). Minutes
// come from VITE_SCREENSAVER_MINUTES (default 5; 0 turns it off).
// ?idle=20 shows it after 20 seconds, ?saver=1 shows it right away.
// The specks always drift, whatever the device's motion setting: it's
// a kiosk, and a still screensaver defeats the point.
// Reminders (chores, departures, nice-to-knows) stay off it; only the
// dinner line and the family's big things (a tournament, a birthday, what's
// coming up) show, from the shared reading of the family's data
// (family/context.js): dinner at the band's right end, the rest under
// "Today".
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

// What's left today (an event drops off once it ends, or an hour after it
// starts when it has no end time), all-day first. Once today is done,
// tomorrow's. From the shared reading of the calendar (family/context.js).
function eventsToShow(ctx) {
  const allDayFirst = list => [...list.filter(e => !e.time), ...list.filter(e => e.time)]
  if (ctx.remaining.length) return { label: 'Today', events: allDayFirst(ctx.remaining) }
  if (ctx.tomorrow.length) return { label: 'Nothing else today · Tomorrow', events: allDayFirst(ctx.tomorrow) }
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
  const { clock, date } = useClock()
  const { days } = useWeather()
  const { ctx } = useFamilyContext()
  const sky = getSky()
  const sun = sunLine(sky)
  const today = days[0]
  // Today's forecast in short, at the end of the events band; the scene
  // shows the rest (its clouds, rain, snow and wind follow the forecast)
  const temps = today ? [today.high, today.low].filter(v => v != null).map(v => `${v}°`).join(' / ') : ''
  const forecast = today ? [shortCondition(today.condition), temps].filter(Boolean).join(' · ') : ''
  // The picture: the season's landscape, the family's collection, the
  // light of the hour and the weather (scene/almanac.js)
  const scene = {
    landscape: landscapeOf(sky.season), season: sky.season, light: lightBucket(sky.sun),
    weather: weatherKind(today?.condition, preview('weather')), collection: collectionFor(ctx, preview('collection')),
  }
  // Just the next sunrise or sunset ("Sunset 4:12 PM")
  const sm = sun.text.match(/(sunrise|sunset)(?: at)? (\d{1,2}:\d{2}\s?[AP]M)/i)
  const sunShort = sm ? `${sm[1][0].toUpperCase()}${sm[1].slice(1).toLowerCase()} ${sm[2]}` : sun.text.split(' · ')[0]
  // Re-read every render; the clock re-renders this once a minute, so
  // finished events drop off on time
  const { label, events } = eventsToShow(ctx)
  const shown = events.slice(0, MAX_EVENTS)
  const more = events.length - shown.length
  // No chores, nudges or the next-event line (the band already has it)
  const lines = saverMessages({ ...ctx, attention: [], next: null, opportunities: [], sundayOpen: false }, events)
  const dinner = lines.find(m => m.tone === 'dinner')
  const notes = lines.filter(m => m.tone !== 'dinner').slice(0, 2)
  // When to leave, next to a tournament's start time in the band
  const leaveFor = ev => ctx.tournaments.find(x => x.t.summary === ev.summary && x.t.date === ev.date && x.leave && x.state === 'before')?.leave.time
  const offsets = [[0, 0], [10, 6], [20, 0], [10, -6], [0, 6], [16, -4]]
  const [dx, dy] = offsets[shift]

  return (
    // Closes on click (not pointerdown) so the whole tap lands here and
    // nothing underneath gets pressed
    <div className="saver" role="button" tabIndex={-1} aria-label="Tap to return to the dashboard" onClick={onClose}>
      <AlmanacScene {...scene} />
      <div className="saver-scrim" />
      <div className="saver-layer" style={{ transform: `translate(${dx}px, ${dy}px)` }}>
        <span className="saver-hint">Tap anywhere to go back</span>
        <div className="saver-time">
          <div className="saver-clock">{clock}</div>
          <div className="saver-date">{date}</div>
        </div>

        <div className="saver-events">
          <div className="saver-events-head">
            <span className="saver-events-label">{label}</span>
            {notes.map(m => (
              <span key={m.id} className={`saver-note is-${m.tone}`}>
                {m.text}{m.sub && <small>{m.sub}</small>}
              </span>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="saver-events-empty">Nothing on the calendar</div>
          ) : (
            <div className="saver-events-row" data-count={shown.length + (more > 0 ? 1 : 0)}>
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
              {more > 0 && <div className="saver-event is-more">+{more} more</div>}
            </div>
          )}
          <div className="saver-sky">
            {dinner && <span className="saver-sky-dinner">{dinner.text}</span>}
            {forecast && <span className="saver-sky-wx">{forecast}</span>}
            <span className={`saver-sky-sun${sun.night ? ' is-night' : ''}`}><i /> {sunShort}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
