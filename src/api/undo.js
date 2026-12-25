import { useSyncExternalStore } from 'react'
import { trackSave } from './saving'

// ── Undo a removal ────────────────────────────────────────────────────
// A removal is hidden at once and sent to the sheet only when the Undo
// time runs out. So Undo sends nothing: the row, everything in it and its
// place in the list are exactly as they were. If the app is closed before
// it's sent, the item is simply still there next time.
//
//   removeLater({ keys, label, commit })
//     keys    what to hide meanwhile, e.g. 'chores:<id>'
//     label   what the bar says was removed
//     commit  sends the removal (and reports its own failure); may return
//             a promise, and the item stays hidden until it settles
export const UNDO_MS = 8000

let waiting = []          // still undoable, oldest first
let sending = []          // time's up, on their way
let hidden = new Set()
const listeners = new Set()
const changed = () => {
  hidden = new Set([...waiting, ...sending].flatMap(e => e.keys))
  listeners.forEach(f => f())
}
const subscribe = f => { listeners.add(f); return () => listeners.delete(f) }

export function removeLater({ keys, label, commit }) {
  const entry = { keys, label, commit, done: trackSave() } // no automatic reload meanwhile
  entry.timer = setTimeout(() => send(entry), UNDO_MS)
  waiting.push(entry)
  changed()
}

async function send(entry) {
  if (!waiting.includes(entry)) return
  clearTimeout(entry.timer)
  waiting = waiting.filter(e => e !== entry)
  sending.push(entry)
  try { await entry.commit() } catch (e) { console.warn('removal failed:', e?.message || e) }
  sending = sending.filter(e => e !== entry)
  entry.done()
  changed()
}

/** Take back the latest removal */
export function undoLast() {
  const entry = waiting.pop()
  if (!entry) return
  clearTimeout(entry.timer)
  entry.done()
  changed()
}

/** The thing was added again: forget that it was about to be removed */
export function cancelRemoval(key) {
  const hit = waiting.filter(e => e.keys.includes(key))
  if (!hit.length) return
  hit.forEach(e => {
    e.keys = e.keys.filter(k => k !== key)
    if (!e.keys.length) { clearTimeout(e.timer); e.done(); waiting = waiting.filter(x => x !== e) }
  })
  changed()
}

/** Send everything now (leaving the app) */
export const flushRemovals = () => [...waiting].forEach(send)

export const latestRemoval = () => waiting[waiting.length - 1] || null

/** The keys to leave out of lists; re-renders when that changes */
export const useHidden = () => useSyncExternalStore(subscribe, () => hidden)
export const useLatestRemoval = () => useSyncExternalStore(subscribe, latestRemoval)

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', flushRemovals)
  document.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') flushRemovals() })
}
