import Icon from '../Icon/Icon'
import { ShortcutLinks } from '../TopBar/Shortcuts'
import { ROUTES, SECTIONS, placeLabel, rootOf } from '../../tabs'
import './PhoneHeader.css'

// ── The phone's header: one row ───────────────────────────────────────
// A place shows its name; a screen inside one shows the way back to it.
// No brand, clock or weather here (Today and the wall have those), and no
// row of tabs: Week offers its two other screens at the right, Family's are
// the tiles on its own screen. Settings is always the gear.
export default function PhoneHeader({ route, onOpen, onBack }) {
  const place = ROUTES[route].place
  const root = rootOf(route)
  const nested = route !== root
  const title = place === 'settings' ? 'Settings' : nested ? ROUTES[route].label : placeLabel(place)
  return (
    <header className="phone-head">
      {(nested || place === 'settings') && (
        <button type="button" className="phone-back" onClick={onBack} aria-label={place === 'settings' ? 'Back' : `Back to ${placeLabel(place)}`}>
          <Icon name="back" size="1.15em" />
        </button>
      )}
      <h1>{title}</h1>
      <div className="phone-head-side">
        {route === 'week' && SECTIONS.week.filter(id => id !== 'week').map(id => (
          <button key={id} type="button" className="phone-link" onClick={() => onOpen(id)}>{ROUTES[id].label}</button>
        ))}
        <ShortcutLinks />
      </div>
    </header>
  )
}
