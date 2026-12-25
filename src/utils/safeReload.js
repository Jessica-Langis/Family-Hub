import { useEffect } from 'react'
import { savesPending } from '../api/saving'

// ── Reload to a new version, only when it can't hurt (Phase 0.6) ───────
// utils/version.js notices that a newer version is published and says so
// (an "fh-update-ready" event). This reloads the screen to it — but only
// when ALL of these hold:
//   - no save is pending (sent, or waiting its turn)
//   - nothing is open that someone is using: no form, dialog, picker,
//     shop mode or recipe, no "Couldn't save" bar, no field being typed in
//   - the screensaver is showing, or nothing has been touched for 5 minutes
// Otherwise it waits and looks again every 30 seconds, so a deploy made
// during an open form or a pending save goes through as soon as both are
// done. A kiosk nobody touches picks up a deploy within about 35 minutes
// (up to 30 for the version check, plus the 5-minute rest).
//
// "Something is open" is found structurally, not by a list of screens:
// any element positioned over the page (position: fixed) counts, unless
// it is one of the things that are always there (QUIET below). A new
// dialog is therefore treated as busy until someone says otherwise — the
// safe mistake. The e2e tests check that every tab, left alone, is quiet.
//
// One reload per published version: if the page still comes back on an
// older version (a stale copy served from a cache), it is left alone
// rather than reloaded in a loop.

export const IDLE_MS = 5 * 60 * 1000
export const CHECK_MS = 30 * 1000
const ONCE_PER_VERSION_MS = 6 * 60 * 60 * 1000
const MARK_KEY = 'fh_auto_reload'

// Fixed-position things that are always on screen and aren't "open"
export const QUIET = ['.saver', '.bottom-nav', '.out-toast', '.hh-gap']

// The decision, from plain facts (so it can be tested without a browser):
//   { go: true } or { go: false, why: '…' }
export function reloadDecision({ version, savesPending: saves = 0, openThing = '', typing = false,
  saverShowing = false, idleMs = 0, lastReload = null, now = Date.now() }) {
  if (!version) return { go: false, why: 'no newer version' }
  if (lastReload && lastReload.version === version && now - lastReload.at < ONCE_PER_VERSION_MS) {
    return { go: false, why: 'already reloaded for this version' }
  }
  if (saves > 0) return { go: false, why: 'a save is pending' }
  if (openThing) return { go: false, why: `${openThing} is open` }
  if (typing) return { go: false, why: 'someone is typing' }
  if (!saverShowing && idleMs < IDLE_MS) return { go: false, why: 'the screen was touched in the last 5 minutes' }
  return { go: true }
}

// ── What the page looks like right now ──
let lastTouch = Date.now()

// A screen that can't be found by looking (a recipe open in the page, not
// over it) says so itself: useHoldReload('a recipe') while it's open.
// A page that is gone takes its hold with it.
const holds = new Map() // token → words
export function holdReload(words) {
  const token = Symbol(words)
  holds.set(token, words)
  return () => { holds.delete(token) }
}
export function useHoldReload(words, active = true) {
  useEffect(() => (active ? holdReload(words) : undefined), [words, active])
}

// The first thing open over the page, as words, or ''
export function openThing(root = document) {
  for (const words of holds.values()) return words
  const quiet = QUIET.join(',')
  const all = root.body ? root.body.querySelectorAll('*') : []
  for (const el of all) {
    if (el.closest(quiet)) continue
    if (getComputedStyle(el).position !== 'fixed') continue
    // Hidden things (display:none, zero size) aren't open
    if (!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)) continue
    const name = (el.getAttribute('aria-label') || el.className || el.tagName || '')
    return `something (${String(typeof name === 'string' ? name : el.tagName).trim().split(/\s+/)[0] || el.tagName.toLowerCase()})`
  }
  return ''
}

// Someone is in the middle of typing: a text field, or a picker, has focus
export function isTyping(root = document) {
  const a = root.activeElement
  if (!a || a === root.body) return false
  return a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)
}

export function facts() {
  return {
    version: document.documentElement.dataset.updateReady || '',
    savesPending: savesPending(),
    openThing: openThing(),
    typing: isTyping(),
    saverShowing: !!document.querySelector('.saver'),
    idleMs: Date.now() - lastTouch,
    lastReload: readMark(),
  }
}

export const whyNot = () => reloadDecision(facts())

function readMark() {
  try { return JSON.parse(localStorage.getItem(MARK_KEY) || 'null') } catch { return null }
}

// What happens when the time comes (swapped out in tests)
export const actions = {
  reload: () => window.location.reload(),
  // There is no offline copy of the page itself: reloading without a
  // connection would swap a working screen for a browser error
  reachable: async () => {
    if (navigator.onLine === false) return false
    try { return (await fetch(import.meta.env.BASE_URL, { cache: 'no-store' })).ok } catch { return false }
  },
}

// Reloads if nothing is in the way and the new version can be fetched
export async function reloadIfSafe() {
  if (!whyNot().go) return whyNot()
  if (!(await actions.reachable())) return { go: false, why: 'the site can’t be reached' }
  return tryReload()
}

export function tryReload() {
  const d = whyNot()
  if (!d.go) return d
  const { version } = facts()
  try { localStorage.setItem(MARK_KEY, JSON.stringify({ version, at: Date.now() })) } catch { /* private mode: still reload once */ }
  console.info(`[Home Base] Reloading to version ${version}.`)
  actions.reload()
  return d
}

let started = false
export function startSafeReload() {
  if (started || typeof window === 'undefined') return
  started = true
  const touch = () => { lastTouch = Date.now() }
  ;['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(ev =>
    window.addEventListener(ev, touch, { passive: true, capture: true }))
  // Only looks while a newer version is waiting
  const look = () => { if (document.documentElement.dataset.updateReady) reloadIfSafe() }
  window.addEventListener('fh-update-ready', look)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look() })
  setInterval(look, CHECK_MS)
}
