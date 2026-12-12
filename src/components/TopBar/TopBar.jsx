import { useWeather } from '../../hooks/useWeather'
import Icon from '../Icon/Icon'
import useFamilyScene, { moodLine } from '../../scene/useFamilyScene'
import { goTo } from '../../utils/intents'
import './TopBar.css'

// ── Top bar: the Home Base banner, with the family's shortcuts ────────
// A painted village across the top of every tab, "Home Base" in the
// middle, and a few quiet shortcuts at the right. They're the same
// places the old picture's truck, windows, bags and mailbox led to, now
// as labeled buttons (the bottom nav stays the main way around):
//   Tournament (when one's close or the bags are out) or Outings → the
//   tournament board / Outings · Dinner → tonight's recipe or the week
//   planner · Watch → the watch list (in December, Wishlists instead) ·
//   Bulletin → At a Glance · the brand itself → At a Glance
// Screen readers still get the tab name and today's forecast, and
// hovering the banner shows the forecast and the "lately" line.
export default function TopBar({ tab }) {
  const { days }          = useWeather()
  const { mood, moments, data } = useFamilyScene()
  const today = days[0]
  const forecast = today ? `Today: ${today.condition}, ${today.temp}` : ''
  const hint = [forecast, moodLine(mood)].filter(Boolean).join(' · ')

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
    { id: 'mailbox', icon: 'pin', label: 'Bulletin', run: () => goTo('glance') },
  ].filter(Boolean)

  const sub = tab?.id === 'glance' ? 'Family Briefing' : tab?.label

  return (
    <header className="topbar" title={hint || undefined}>
      <button type="button" className="topbar-brand" onClick={() => goTo('glance')}>
        Home Base<span>{sub}</span>
      </button>
      <nav className="topbar-links" aria-label="Shortcuts">
        {links.map(l => (
          <button key={l.id} type="button" className="topbar-link" data-shortcut={l.id} onClick={l.run} title={l.label}>
            <Icon name={l.icon} size="1.15em" /><span>{l.label}</span>
          </button>
        ))}
      </nav>
      <h1 className="topbar-sr">{tab?.label}</h1>
      {forecast && <p className="topbar-sr">{forecast}</p>}
    </header>
  )
}
