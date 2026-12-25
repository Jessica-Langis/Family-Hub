import { goTo } from '../../utils/intents'
import ClockWeather from '../ClockWeather/ClockWeather'
import { ShortcutLinks } from './Shortcuts'
import { ROUTES, placeLabel } from '../../tabs'
import './TopBar.css'

// ── Top bar: a slim strip on every screen except Today ────────────────
// "Home Base" and the place's name at the left, the clock and today's weather,
// the family's shortcuts and the appearance choice at the right. At a Glance
// has no bar: its scene fills the screen and carries the same pieces over
// the picture. The bottom nav stays the main way around.
export default function TopBar({ route }) {
  const label = placeLabel(ROUTES[route].place)
  return (
    <header className="topbar">
      <button type="button" className="topbar-brand" onClick={() => goTo('glance')}>
        Home Base<span>{label}</span>
      </button>
      <ClockWeather size="sm" date={false} className="topbar-cw" />
      <div className="topbar-right">
        <ShortcutLinks />
      </div>
      <h1 className="topbar-sr">{label}</h1>
    </header>
  )
}
