import Icon from '../Icon/Icon'
import useFamilyScene from '../../scene/useFamilyScene'
import { goTo } from '../../utils/intents'

// ── What appears only when it matters, and the way to Settings ────────
// A tournament button when one is close or the bags are out, and the gear.
// Used by the top bar and over the scene on Today. The places themselves
// are along the bottom.
export function ShortcutLinks() {
  const { moments } = useFamilyScene()
  const away = moments.trip?.state === 'active'
  const prep = !!(moments.tournament || moments.bags) && (moments.bags || !away)
  return (
    <nav className="topbar-links" aria-label="Shortcuts">
      {prep && (
        <button type="button" className="topbar-link" data-shortcut="prep" onClick={() => goTo('wrestling', 'prep')} title="Tournament">
          <Icon name="backpack" size="1.15em" /><span>Tournament</span>
        </button>
      )}
      <button type="button" className="topbar-link" data-shortcut="settings" onClick={() => goTo('settings')} title="Settings">
        <Icon name="gear" size="1.15em" /><span>Settings</span>
      </button>
    </nav>
  )
}
