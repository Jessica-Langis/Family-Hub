import { useEffect, useState } from 'react'
import Icon from '../Icon/Icon'
import useFamilyScene from '../../scene/useFamilyScene'
import { goTo } from '../../utils/intents'
import { getAppearance, setAppearance, APPEARANCES } from '../../scene/environment'

// ── The family's shortcuts and the appearance choice ──
// Quiet pills: Dinner (tonight's recipe or the week planner), Watch (in
// December, Wishlists), Tournament prep when a tournament is close or the
// bags are out (otherwise Outings, hidden while away on a trip) and the
// Bulletin. Icons only below 1300 px wide. Used by the top bar and over
// the scene on At a Glance.
export function ShortcutLinks() {
  const { moments, data } = useFamilyScene()
  const tonight = (data?.dinners || []).find(d => d.name && d.date === new Date().toLocaleDateString('en-CA'))
  const prepTime = !!(moments.tournament || moments.bags)
  const away = moments.trip?.state === 'active'
  const links = [
    { id: 'kitchen', icon: 'utensils', label: 'Dinner', run: () => goTo('recipes', tonight?.mealId ? `open:${tonight.mealId}` : 'week') },
    moments.december
      ? { id: 'tree', icon: 'gift', label: 'Wishlists', run: () => goTo('wishlists') }
      : { id: 'tv', icon: 'film', label: 'Watch', run: () => goTo('unwind', 'watch') },
    prepTime && (moments.bags || !away)
      ? { id: 'prep', icon: 'backpack', label: 'Tournament', run: () => goTo('wrestling', 'prep') }
      : !away && { id: 'truck', icon: 'car', label: 'Outings', run: () => goTo('outings') },
    { id: 'mailbox', icon: 'pin', label: 'Bulletin', run: () => goTo('glance', 'bulletin') },
  ].filter(Boolean)
  return (
    <nav className="topbar-links" aria-label="Shortcuts">
      {links.map(l => (
        <button key={l.id} type="button" className="topbar-link" data-shortcut={l.id} onClick={l.run} title={l.label}>
          <Icon name={l.icon} size="1.15em" /><span>{l.label}</span>
        </button>
      ))}
    </nav>
  )
}

const LABEL = { auto: 'Appearance: automatic', day: 'Appearance: day', night: 'Appearance: night' }
const ICON = { auto: 'sparkle', day: 'sun', night: 'moon' }
// Cycles automatic → day → night. Automatic follows the sun.
export function AppearanceButton() {
  const [v, setV] = useState(getAppearance)
  useEffect(() => {
    const on = () => setV(getAppearance())
    window.addEventListener('hb-appearance', on)
    return () => window.removeEventListener('hb-appearance', on)
  }, [])
  const next = () => setAppearance(APPEARANCES[(APPEARANCES.indexOf(v) + 1) % APPEARANCES.length])
  return (
    <button type="button" className="topbar-link topbar-appearance" data-appearance={v} onClick={next} title={`${LABEL[v]} (tap to change)`} aria-label={LABEL[v]}>
      <Icon name={ICON[v]} size="1.15em" /><span>{v === 'auto' ? 'Auto' : v === 'day' ? 'Day' : 'Night'}</span>
    </button>
  )
}
