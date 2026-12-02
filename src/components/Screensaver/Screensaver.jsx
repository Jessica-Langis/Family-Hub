import { useEffect, useState } from 'react'
import SceneCanvas from '../SceneCanvas/SceneCanvas'
import PersonTag from '../PersonTag/PersonTag'
import { useClock } from '../../hooks/useClock'
import { useWeather } from '../../hooks/useWeather'
import useFamilyScene, { moodLine } from '../../scene/useFamilyScene'
import { getSky, sunLine, setSaverOpen, preview } from '../../scene/sky'
import { classifyEvent, evSummary, shortTime, DAY_NAMES, normalizeDate } from '../../utils/calendar'
import './Screensaver.css'

// ── Screensaver for the wall screen ───────────────────────────────────
// After a few quiet minutes the dashboard fades into the full family
// scene, with the time, today's weather, what's next and tonight's dinner
// on top. One tap anywhere brings the dashboard back; that tap is used up
// by the screensaver, so it never also presses whatever was underneath.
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

function whenLabel(ev) {
  const time = ev.isAllDay ? 'All day' : shortTime(ev.startTime)
  if (ev.diff === 0) return ev.isAllDay ? 'Today' : `Today · ${time}`
  if (ev.diff === 1) return `Tomorrow · ${time}`
  const d = normalizeDate(ev.date)
  return `${d ? DAY_NAMES[d.getDay()] : ''} · ${time}`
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
  // The text block drifts a little every few minutes so a wall screen
  // doesn't hold the same bright pixels for hours.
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
  const { mood, moments, dinner, next } = useFamilyScene()
  const sky = getSky()
  const sun = sunLine(sky)
  const today = days[0]
  const lately = moodLine(mood, sky.season)
  const cls = next ? classifyEvent(evSummary(next)) : null
  // Today's forecast as a line under the clock; the scene shows the rest
  // (its clouds, rain, snow and wind follow the same forecast)
  const forecast = today ? `${today.condition}${today.high != null ? `, high ${today.high}°` : ''}${today.low != null ? `, low ${today.low}°` : ''}` : ''
  const offsets = [[0, 0], [14, 8], [28, 0], [14, -8], [0, 10], [22, 14]]
  const [dx, dy] = offsets[shift]

  return (
    // Closes on click (not pointerdown) so the whole tap lands here and
    // nothing underneath gets pressed
    <div className="saver" role="button" tabIndex={-1} aria-label="Tap to return to the dashboard" onClick={onClose}>
      <SceneCanvas variant="full" mood={mood} moments={moments} condition={today?.condition} high={today?.high} />
      <div className="saver-scrim" />
      <div className="saver-text" style={{ transform: `translate(${dx}px, ${dy}px)` }}>
        <div className="saver-date">{date}</div>
        <div className="saver-clock">{clock}</div>
        <div className="saver-chips">
          {forecast && <span className="saver-chip is-weather"><i /> {forecast}</span>}
          <span className={`saver-chip${sun.night ? ' is-night' : ''}`}><i /> {sun.text}</span>
          {lately && <span className="saver-chip is-mood"><i /> {lately}</span>}
        </div>
        <div className="saver-cards">
          {next && (
            <div className="saver-card">
              <span className="saver-label">Next up · {whenLabel(next)}</span>
              <span className="saver-value">
                {cls?.person && <PersonTag name={cls.person} />} {cls?.title || evSummary(next)}
              </span>
            </div>
          )}
          {dinner && (
            <div className="saver-card">
              <span className="saver-label">Tonight's dinner</span>
              <span className="saver-value">{dinner}</span>
            </div>
          )}
          {moments.tournament && <div className="saver-card is-note"><span className="saver-value">Tournament day. The truck's packed.</span></div>}
          {moments.garbage && <div className="saver-card is-note"><span className="saver-value">Bins out to the curb.</span></div>}
        </div>
      </div>
      <div className="saver-hint">Tap anywhere to go back</div>
    </div>
  )
}
