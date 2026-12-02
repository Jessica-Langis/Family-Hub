import { useClock }   from '../../hooks/useClock'
import { useWeather, shortCondition } from '../../hooks/useWeather'
import WeatherIcon    from '../WeatherIcon/WeatherIcon'
import SceneCanvas    from '../SceneCanvas/SceneCanvas'
import useFamilyScene, { moodLine } from '../../scene/useFamilyScene'
import './TopBar.css'

// compact: trims the weather strip to just today's condition and lays it
// out sideways in a shorter bar — used on At a Glance, where a full 5-day
// forecast is more detail than a walk-by wall screen needs (its 7-day
// strip has per-day weather) and the height is better spent on events.
// The 5-day view is still useful elsewhere, so it's opt-in per page.
//
// Behind it all is the family scene (src/scene): the house in today's
// season, sky and weather, with what the family's been up to lately
// around it. Title, clock and forecast each sit on a dark backing so they
// read over any sky.
//
// On a phone the clock and forecast boxes are hidden (TopBar.css): the
// phone has its own clock, and today's forecast shows in the scene itself —
// clouds, rain, snow, wind, storms, frost on a freezing day. Screen readers
// still hear the forecast.
export default function TopBar({ tab, compact = false }) {
  const { clock, date }      = useClock()
  const { days, loading }    = useWeather()
  const { mood, moments }    = useFamilyScene()
  const today = days[0]
  const forecast = today ? `Today: ${today.condition}, ${today.temp}` : ''
  // At a Glance (compact) shows today only; otherwise up to 5 days, and
  // TopBar.css hides the later ones as the screen narrows — CSS, so it
  // follows a resize or rotation, which a width check here wouldn't
  const visibleDays = days.slice(0, compact ? 1 : 5)

  return (
    <div className={`topbar${compact ? ' compact' : ''}`} title={[forecast, moodLine(mood)].filter(Boolean).join(' · ') || undefined}>
      <SceneCanvas variant="strip" mood={mood} moments={moments} condition={today?.condition} high={today?.high} />
      {forecast && <span className="topbar-forecast-sr">{forecast}</span>}
      <div className="topbar-title" style={tab?.color ? { color: tab.color } : {}}>
        {tab?.icon && <img className="topbar-title-icon" src={tab.icon} alt="" />}
        <span>{tab?.label}</span>
      </div>

      <div className="clock-block">
        <div className="clock">{clock}</div>
        <div className="clock-date">{date}</div>
      </div>

      <div className="weather-block">
        {loading ? (
          <span className="weather-loading">Loading...</span>
        ) : visibleDays.length === 0 ? (
          <span className="weather-loading">Weather unavailable</span>
        ) : (
          visibleDays.map((d, i) => (
            <div className="weather-day" key={i} title={d.condition}>
              <div className="day-name">{d.name}</div>
              <WeatherIcon emoji={d.icon} className="weather-icon" />
              <div className="weather-text">
                <div className="temp">{d.temp}</div>
                <div className="condition">{shortCondition(d.condition)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
