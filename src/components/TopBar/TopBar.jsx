import { useWeather } from '../../hooks/useWeather'
import SceneCanvas    from '../SceneCanvas/SceneCanvas'
import useFamilyScene, { moodLine } from '../../scene/useFamilyScene'
import './TopBar.css'

// ── Top bar: the family scene, no words ───────────────────────────────
// A picture across the top of every tab (src/scene): the house in today's
// season, sky and weather, the neighborhood down to the school on wider
// screens, and what the family's been up to lately. No title (the bottom
// nav already says where you are), no clock (phones and the screensaver
// have one), no forecast boxes (the forecast is the weather in the
// picture). Screen readers still get the tab name and the forecast, and
// hovering shows the forecast and the "lately" line.
export default function TopBar({ tab }) {
  const { days }          = useWeather()
  const { mood, moments } = useFamilyScene()
  const today = days[0]
  const forecast = today ? `Today: ${today.condition}, ${today.temp}` : ''
  const hint = [forecast, moodLine(mood)].filter(Boolean).join(' · ')

  return (
    <header className="topbar" title={hint || undefined}>
      <SceneCanvas variant="strip" mood={mood} moments={moments} condition={today?.condition} high={today?.high} />
      <h1 className="topbar-sr">{tab?.label}</h1>
      {forecast && <p className="topbar-sr">{forecast}</p>}
    </header>
  )
}
