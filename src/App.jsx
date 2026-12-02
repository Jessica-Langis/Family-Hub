import { useState } from 'react'
import TopBar    from './components/TopBar/TopBar'
import BottomNav from './components/BottomNav/BottomNav'
import Screensaver from './components/Screensaver/Screensaver'
import useSceneTheme from './hooks/useSceneTheme'
import Unwind    from './pages/Unwind/Unwind'
import Wishlists from './pages/Wishlists/Wishlists'
import Glance    from './pages/Glance/Glance'
import Recipes   from './pages/Recipes/Recipes'
import Wrestling from './pages/Wrestling/Wrestling'
import Outings   from './pages/Outings/Outings'
import { tabById } from './tabs'

const PAGES = {
  glance: Glance,
  wrestling: Wrestling,
  unwind: Unwind,
  outings: Outings,
  recipes: Recipes,
  wishlists: Wishlists,
}

export default function App() {
  const [activeTab, setActiveTab] = useState('glance')
  // Track every tab that's been opened at least once so we can keep it
  // mounted (hidden via CSS) instead of unmounting it. Switching tabs would
  // otherwise re-run every data fetch from scratch against the (slow) GAS
  // endpoints each time — this way a tab only ever loads its data once per
  // session, and revisiting it is instant.
  const [visited, setVisited] = useState(() => new Set(['glance']))
  useSceneTheme()

  function handleTabChange(tab) {
    setActiveTab(tab)
    if (!visited.has(tab)) {
      setVisited(prev => new Set(prev).add(tab))
    }
  }

  return (
    <>
      <TopBar tab={tabById(activeTab)} compact={activeTab === 'glance'} />
      <main className="main-content">
        {Object.keys(PAGES).map(key => {
          if (!visited.has(key)) return null
          const Page = PAGES[key]
          return (
            <div key={key} className={`page-slot${key === activeTab ? ' active' : ''}`}>
              <Page />
            </div>
          )
        })}
      </main>
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      <Screensaver />
    </>
  )
}
