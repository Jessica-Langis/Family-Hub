import { useClock } from '../../hooks/useClock'
import { useWeather, shortCondition } from '../../hooks/useWeather'
import WeatherIcon from '../WeatherIcon/WeatherIcon'
import './ClockWeather.css'

// ── Clock and today's weather, in a corner ──
// One piece for every place that needs them: the top bar (compact), At a
// Glance (large, over the scene) and the screensaver (largest). The date
// is optional so a phone's At a Glance can leave it out.
export default function ClockWeather({ size = 'md', date = true, className = '' }) {
  const { clock, date: dateText } = useClock()
  const [time, period] = clock.split(' ')
  const { days } = useWeather()
  const today = days[0]
  const temps = today ? [today.high, today.low].filter(v => v != null).map(v => `${v}°`).join(' / ') : ''
  return (
    <div className={`cw cw-${size} ${className}`}>
      <div className="cw-time">
        <b className="cw-clock">{time} <span className="cw-period">{period}</span></b>
        {date && <span className="cw-date">{dateText}</span>}
      </div>
      {today && (
        <div className="cw-wx" title={today.condition}>
          <WeatherIcon emoji={today.icon} className="cw-icon" />
          <span className="cw-temp">{temps}</span>
          <span className="cw-cond">{shortCondition(today.condition)}</span>
        </div>
      )}
    </div>
  )
}
