import { applyScreen } from './family/device'
import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import TopBar    from './components/TopBar/TopBar'
import BottomNav from './components/BottomNav/BottomNav'
import SectionBar from './components/SectionBar/SectionBar'
import AddSheet  from './components/AddSheet/AddSheet'
import Screensaver from './components/Screensaver/Screensaver'
import SaveFailed from './components/SaveFailed/SaveFailed'
import UndoBar from './components/SaveFailed/UndoBar'
import PhoneHeader from './components/PhoneHeader/PhoneHeader'
import useCompact from './hooks/useCompact'
import { showRoute, canGoBackTo } from './utils/appHistory'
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
import { ROUTES, routeFor, routeFromName, rootOf, depthOf } from './tabs'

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
  const compact = useCompact()
  // Where each screen was scrolled to (a phone scrolls the whole page)
  const scrolls = useRef({})
  const shownRoute = useRef(route)

  function open(next) {
    if (next !== shownRoute.current) scrolls.current[shownRoute.current] = window.scrollY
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

  // Keep the address in step, and Back predictable (utils/appHistory).
  // Anything else in the address (like ?season= previews) is kept.
  useEffect(() => {
    const hash = route === 'glance' ? '' : `#${route}`
    const { pathname, search } = window.location
    showRoute(route, depthOf(route), pathname + search + hash)
  }, [route])

  // Coming back to a screen finds it where it was left
  useLayoutEffect(() => {
    if (shownRoute.current === route) return
    shownRoute.current = route
    if (compact) window.scrollTo(0, scrolls.current[route] || 0)
  }, [route, compact])

  function back() {
    const to = window.history.state?.hbChain?.at(-1)?.route || (rootOf(route) === 'settings' ? 'glance' : rootOf(route))
    const up = rootOf(route) === 'settings' ? to : rootOf(route)
    if (canGoBackTo(up)) window.history.back()
    else { scrolls.current[up] ??= 0; open(up) }
  }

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
      {route !== 'glance' && (compact
        ? <PhoneHeader route={route} onOpen={open} onBack={back} />
        : <TopBar route={route} />)}
      {(!compact || ROUTES[route].place === 'settings') && <SectionBar route={route} onOpen={open} counts={{ inbox: waiting }} />}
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
