import { applyScreen } from './family/device'
import { useState, useEffect } from 'react'
import TopBar    from './components/TopBar/TopBar'
import BottomNav from './components/BottomNav/BottomNav'
import SectionBar from './components/SectionBar/SectionBar'
import AddSheet  from './components/AddSheet/AddSheet'
import Screensaver from './components/Screensaver/Screensaver'
import SaveFailed from './components/SaveFailed/SaveFailed'
import UndoBar from './components/SaveFailed/UndoBar'
import useEnvironment from './scene/environment'
import { requestRefresh } from './api/useStaleRefresh'
import Unwind    from './pages/Unwind/Unwind'
import Wishlists from './pages/Wishlists/Wishlists'
import Glance    from './pages/Glance/Glance'
import Recipes   from './pages/Recipes/Recipes'
import Wrestling from './pages/Wrestling/Wrestling'
import Outings   from './pages/Outings/Outings'
import Family    from './pages/Family/Family'
import Settings  from './pages/Settings/Settings'
import { ROUTES, routeFor, routeFromName } from './tabs'

const PAGES = {
  glance: Glance,
  wrestling: Wrestling,
  unwind: Unwind,
  outings: Outings,
  recipes: Recipes,
  wishlists: Wishlists,
  family: Family,
  settings: Settings,
}

// The open screen lives in the address (#week), so a refresh comes back
// to it, and a bookmark or shared link opens straight to it. No hash (or
// an unknown one) is Today.
const routeFromHash = () => routeFromName(window.location.hash.replace(/^#\/?/, ''))

export default function App() {
  const [route, setRoute] = useState(routeFromHash)
  // Every page that's been opened, with the route it last showed. Pages
  // stay mounted (hidden via CSS): switching would otherwise re-run every
  // data fetch against the (slow) GAS endpoints.
  const [views, setViews] = useState(() => ({ [ROUTES[route].page]: route }))
  const [adding, setAdding] = useState(null) // { date } while the Add sheet is open
  const [waiting, setWaiting] = useState(0) // Inbox items to review
  useEnvironment()

  function open(next) {
    setRoute(next)
    setViews(v => (v[ROUTES[next].page] === next ? v : { ...v, [ROUTES[next].page]: next }))
  }

  // Opening a screen catches up anything on it that's more than a minute
  // old (api/useStaleRefresh) — a change made on a phone shows when the
  // kiosk's screen is opened, without everything polling
  useEffect(() => { requestRefresh() }, [route])

  // CSS needs to know the screen (Today is edge to edge, with no top bar)
  useEffect(() => { document.documentElement.dataset.tab = route }, [route])
  // Wall display or personal screen (Settings); re-guessed if the window changes
  useEffect(() => {
    applyScreen()
    window.addEventListener('resize', applyScreen)
    return () => window.removeEventListener('resize', applyScreen)
  }, [])

  // "Add to this day", from a day's details
  useEffect(() => {
    const onAdd = e => setAdding({ date: e.detail?.date })
    window.addEventListener('fh-add', onAdd)
    return () => window.removeEventListener('fh-add', onAdd)
  }, [])

  // Keep the address in step. replaceState, not a new history entry, so
  // the back button doesn't walk through every screen tapped. Anything
  // else in the address (like ?season= previews) is kept.
  useEffect(() => {
    const hash = route === 'glance' ? '' : `#${route}`
    if (window.location.hash !== hash) {
      const { pathname, search } = window.location
      window.history.replaceState(window.history.state, '', pathname + search + hash)
    }
  }, [route])

  // Someone typing or pasting a #address into an open app, or a quick
  // action / scene hotspot sending them somewhere (utils/intents.js)
  useEffect(() => {
    const onHash = () => open(routeFromHash())
    const onNavigate = e => open(routeFor(e.detail?.tab, e.detail?.intent))
    window.addEventListener('hashchange', onHash)
    window.addEventListener('fh-navigate', onNavigate)
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('fh-navigate', onNavigate) }
  })

  return (
    <>
      {route !== 'glance' && <TopBar route={route} />}
      <SectionBar route={route} onOpen={open} counts={{ inbox: waiting }} />
      <main className="main-content">
        {Object.keys(PAGES).map(key => {
          if (!views[key]) return null
          const Page = PAGES[key]
          return (
            <div key={key} className={`page-slot${key === ROUTES[route].page ? ' active' : ''}`}>
              <Page view={views[key]} onWaiting={setWaiting} />
            </div>
          )
        })}
      </main>
      <BottomNav route={route} onOpen={open} onAdd={() => setAdding({})} />
      {adding && <AddSheet route={route} date={adding.date} onClose={() => setAdding(null)} />}
      <UndoBar />
      <SaveFailed />
      <Screensaver />
    </>
  )
}
