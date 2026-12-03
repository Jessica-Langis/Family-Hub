import { useWeather } from '../../hooks/useWeather'
import SceneCanvas    from '../SceneCanvas/SceneCanvas'
import useFamilyScene, { moodLine } from '../../scene/useFamilyScene'
import { goTo } from '../../utils/intents'
import './TopBar.css'

// ── Top bar: the family scene, no words ───────────────────────────────
// A picture across the top of every tab (src/scene): the house in today's
// season, sky and weather, the neighborhood down to the school on wider
// screens, and what the family's been up to lately. No title (the bottom
// nav already says where you are), no clock (phones and the screensaver
// have one), no forecast boxes (the forecast is the weather in the
// picture). Screen readers still get the tab name and the forecast, and
// hovering shows the forecast and the "lately" line.
//
// A few parts of the picture are quiet shortcuts (no labels; the bottom
// nav stays the main way around):
//   truck → the tournament board when one's close, otherwise Outings
//   kitchen window → tonight's dinner · living-room window → the watch list
//   (in December, the Christmas tree → Wishlists) · the bags by the door →
//   tournament prep · mailbox → the Bulletin · the house → At a Glance
export default function TopBar({ tab }) {
  const { days }          = useWeather()
  const { mood, moments, data } = useFamilyScene()
  const today = days[0]
  const forecast = today ? `Today: ${today.condition}, ${today.temp}` : ''
  const hint = [forecast, moodLine(mood)].filter(Boolean).join(' · ')

  function onHotspot(id) {
    const tonight = (data?.dinners || []).find(d => d.name && d.date === new Date().toLocaleDateString('en-CA'))
    if (id === 'truck') return moments.tournament || moments.bags ? goTo('wrestling', 'prep') : goTo('outings')
    if (id === 'bags') return goTo('wrestling', 'prep')
    if (id === 'kitchen') return goTo('recipes', tonight?.mealId ? `open:${tonight.mealId}` : 'week')
    if (id === 'tv') return goTo('unwind', 'watch')
    if (id === 'tree') return goTo('wishlists')
    if (id === 'mailbox' || id === 'house') return goTo('glance')
  }

  return (
    <header className="topbar" title={hint || undefined}>
      <SceneCanvas variant="strip" mood={mood} moments={moments} condition={today?.condition} high={today?.high} onHotspot={onHotspot} />
      <h1 className="topbar-sr">{tab?.label}</h1>
      {forecast && <p className="topbar-sr">{forecast}</p>}
    </header>
  )
}
