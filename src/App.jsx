import { useState, useEffect } from 'react'
import TopBar    from './components/TopBar/TopBar'
import BottomNav from './components/BottomNav/BottomNav'
import Screensaver from './components/Screensaver/Screensaver'
import SaveFailed from './components/SaveFailed/SaveFailed'
import useEnvironment from './scene/environment'
import { requestRefresh } from './api/useStaleRefresh'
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

// The open tab lives in the address (#recipes), so a refresh comes back
// to the same tab, and a bookmark or shared link opens straight to it.
// No hash (or an unknown one) is At a Glance.
const tabFromHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return PAGES[id] ? id : 'glance'
}

export default function App() {
  const [activeTab, setActiveTab] = useState(tabFromHash)
  // Track every tab that's been opened at least once so we can keep it
  // mounted (hidden via CSS) instead of unmounting it. Switching tabs would
  // otherwise re-run every data fetch from scratch against the (slow) GAS
  // endpoints each time — this way a tab only ever loads its data once per
  // session, and revisiting it is instant.
  const [visited, setVisited] = useState(() => new Set([tabFromHash()]))
  useEnvironment()

  function handleTabChange(tab) {
    setActiveTab(tab)
    if (!visited.has(tab)) {
      setVisited(prev => new Set(prev).add(tab))
    }
  }

  // Opening a tab catches up anything on screen that's more than a minute
  // old (api/useStaleRefresh) — a change made on a phone shows when the
  // kiosk's tab is opened, without everything polling
  useEffect(() => { requestRefresh() }, [activeTab])

  // CSS needs to know the tab (At a Glance is edge to edge, with no top bar)
  useEffect(() => { document.documentElement.dataset.tab = activeTab }, [activeTab])

  // Keep the address in step with the tab. replaceState, not a new history
  // entry, so the back button doesn't walk through every tab tapped.
  // Anything else in the address (like ?season= previews) is kept.
  useEffect(() => {
    const hash = activeTab === 'glance' ? '' : `#${activeTab}`
    if (window.location.hash !== hash) {
      const { pathname, search } = window.location
      window.history.replaceState(window.history.state, '', pathname + search + hash)
    }
  }, [activeTab])

  // Someone typing or pasting a #tab address into an open app, or a
  // quick action / scene hotspot sending them to a tab (utils/intents.js)
  useEffect(() => {
    const onHash = () => handleTabChange(tabFromHash())
    const onNavigate = e => { if (PAGES[e.detail?.tab]) handleTabChange(e.detail.tab) }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('fh-navigate', onNavigate)
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('fh-navigate', onNavigate) }
  })

  return (
    <>
      {activeTab !== 'glance' && <TopBar tab={tabById(activeTab)} />}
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
      <SaveFailed />
      <Screensaver />
    </>
  )
}
