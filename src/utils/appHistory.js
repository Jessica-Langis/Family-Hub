// ── What Back does ────────────────────────────────────────────────────
// Screens: the wall display never adds history (Back on a kiosk shouldn't
// walk through every screen tapped). Elsewhere the history is kept as a
// short ladder: Today, then a place, then a screen inside it. Back climbs
// down it, and moving sideways replaces the top rung, so it never piles up.
//
// Sheets and dialogs: each one open adds an entry, so Back closes the one
// on top. They're found on the page rather than registered one by one (as
// utils/safeReload does), so a dialog added later is covered by default.

const LAYERS = '.overlay, .fun-overlay, .rc-overlay, .sh-mode, .gl-sheet'
const CLOSERS = '.overlay-close, .sh-mode-exit, .gl-sheet-close'

let entries = 0       // history entries standing for open layers
let traveling = false // waiting for our own history.go() to land
let wanted = null     // { url, route, depth } — a screen change to record
let replaceNext = false
let timer = 0
const opener = new Map() // layer element → what had focus before it opened
let lastOutside = null

const wall = () => document.documentElement.dataset.screen === 'wall'
const layers = () => [...document.querySelectorAll(LAYERS)]
const stateNow = () => window.history.state || {}

function schedule() {
  if (timer) return
  timer = setTimeout(() => { timer = 0; flush() }, 0)
}

function travel(n) {
  traveling = true
  window.history.go(-n)
}

function record({ url, route, depth }, replace) {
  const chain = (stateNow().hbChain || []).filter(r => r.depth < depth)
  const state = { hbChain: chain, hbHere: { route, depth } }
  if (replace) window.history.replaceState(state, '', url)
  else {
    const from = stateNow().hbHere
    window.history.pushState({ ...state, hbChain: from ? [...chain, from] : chain }, '', url)
  }
}

function flush() {
  if (traveling) return
  const open = wall() ? 0 : layers().length
  // Layers closed by the app (or a screen change under them) give their entries back
  const spare = wanted ? entries : entries - open
  if (spare > 0) { entries -= spare; travel(spare); return }
  if (wanted) {
    const here = stateNow().hbHere
    const chain = stateNow().hbChain || []
    if (wall() || !here || here.route === wanted.route) record(wanted, true)
    else {
      // Rungs at this depth or deeper are left behind
      const drop = chain.filter(r => r.depth >= wanted.depth).length
      if (drop > 0) { replaceNext = true; travel(drop); return }
      record(wanted, wanted.depth <= here.depth)
    }
    wanted = null
  }
  while (entries < open) { window.history.pushState({ ...stateNow(), hbLayer: true }, ''); entries++ }
}

// The screen now showing (App.jsx). `depth`: 0 Today, 1 a place, 2 inside one.
export function showRoute(route, depth, url) {
  wanted = { route, depth, url }
  schedule()
}

// The header's back arrow: the same step the Back button takes, when there is one
export function canGoBackTo(route) {
  const chain = stateNow().hbChain || []
  return chain.length > 0 && chain[chain.length - 1].route === route
}

function close(el) {
  const button = el.querySelector(CLOSERS)
  if (button) button.click()
  else el.click() // every other dialog closes on a tap outside its box
}

function onPop() {
  if (traveling) {
    traveling = false
    if (replaceNext && wanted) { replaceNext = false; record(wanted, true); wanted = null }
    flush()
    return
  }
  if (entries > 0) {
    entries--
    const open = layers()
    if (open.length) close(open[open.length - 1])
    // A dialog that refused to close gets its entry back
    setTimeout(schedule, 50)
  }
}

// Focus goes into a dialog when it opens and back where it was when it goes
function watchLayers() {
  const now = layers()
  for (const el of now) {
    if (opener.has(el)) continue
    opener.set(el, lastOutside)
    if (!el.contains(document.activeElement)) {
      const box = el.querySelector('[role="dialog"]') || el.firstElementChild || el
      if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '-1')
      box.focus({ preventScroll: true })
    }
  }
  for (const [el, from] of opener) {
    if (el.isConnected) continue
    opener.delete(el)
    if (document.activeElement === document.body && from?.isConnected) from.focus({ preventScroll: true })
  }
  if (now.length !== entries) schedule()
}

export function startHistory() {
  // A reload with a dialog open leaves its entry behind: step off it
  if (stateNow().hbLayer) { traveling = true; window.history.back() }
  window.addEventListener('popstate', onPop)
  document.addEventListener('focusin', e => { if (!e.target.closest?.(LAYERS)) lastOutside = e.target })
  new MutationObserver(watchLayers).observe(document.body, { childList: true, subtree: true })
  // Phones: keep a bottom sheet above the on-screen keyboard
  const vv = window.visualViewport
  if (vv) {
    const fit = () => document.documentElement.style.setProperty('--kb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`)
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
  }
}
