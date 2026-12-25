import { useEffect, useState, useMemo } from 'react'
import { useHidden } from '../api/undo'
import { SCRIPTS, readData } from '../api/scripts'
import { cacheGet, cacheSet } from '../utils/cache'
import { dateParts } from '../utils/calendar'
import { PEOPLE } from './household'
import { STALE_MS } from '../api/useStaleRefresh'

// ── Everything Home Base knows, loaded once for every screen ──────
// At a Glance, the header scene and the screensaver all read from here,
// so the kiosk asks the sheet for each thing once rather than once per
// screen. It's only ever a copy of what's in the sheet (the tabs stay the
// source of truth); the tabs that edit something keep doing their own
// loading and saving, and announce changes so this copy catches up.
//
// Reloads every 15 minutes, and when the screen is back on and it's been
// more than a minute since the last one. The last good copy
// is cached, so everything draws straight away on a reload. A part that
// fails to load keeps its last good value.
//
// Honest freshness (Phase 0.4): status.partAt says when each part last
// loaded successfully — cached too, so after a restart the age of the
// cached copy is still known — and status.failed which parts' latest try
// didn't work. Each part's loads are numbered, and an answer older than
// one already used is dropped, so a slow full refresh can't undo a newer
// partial one (a dinner just planned flipping back).

const REFRESH_MS = 15 * 60 * 1000
const CACHE_KEY = 'family_data_v2'
const TIMES_KEY = 'family_data_times_v1' // { part: last good load (ms) }
const CAL_DAYS = 60
export const DINNER_DAYS = 8 // today, the week ahead, and one more

const getJson = async (url) => {
  try {
    const data = await readData(url)
    return data && !data.error ? data : null
  } catch { return null }
}
const hub = (type) => getJson(`${SCRIPTS.CHORES}?type=${type}`)

// One entry per part: how to load it, and whether a result is good
const PARTS = {
  calDays:    { load: () => hub(`upcoming&days=${CAL_DAYS}`), ok: Array.isArray },
  chores:     { load: () => hub('chores'), ok: Array.isArray },
  plans:      { load: () => hub('sunday_plans'), ok: Array.isArray },
  adventures: { load: () => hub('adventures'), ok: Array.isArray },
  wrestling:  { load: () => hub('wrestling'), ok: Array.isArray },
  packing:    { load: () => hub('wrestling_packing'), ok: Array.isArray },
  watch:      { load: () => hub('watch'), ok: Array.isArray },
  activities: { load: () => hub('activities'), ok: Array.isArray },
  shopping:   { load: () => hub('shopping'), ok: Array.isArray },
  recipes:    { load: () => hub('mealideas'), ok: Array.isArray },
  polls:      { load: () => hub('polls'), ok: Array.isArray },
  bulletin:   { load: () => hub('bulletin'), ok: Array.isArray },
  dinners:    { load: () => hub(`dinner&start=${dateParts(new Date())}&days=${DINNER_DAYS}`), ok: Array.isArray },
  grocery:    { load: () => hub('grocery'), ok: Array.isArray }, // names on the list (Shopping tab)
  wishlists:  {
    // How many ideas are on each person's list (for birthday reminders)
    load: async () => {
      const people = [...PEOPLE]
      const lists = await Promise.all(people.map(p => hub(`${p.toLowerCase()}_wishlist`)))
      // One list failing isn't "0 ideas": keep the last good counts instead
      if (lists.some(l => !Array.isArray(l))) return null
      return Object.fromEntries(people.map((p, i) => [p, lists[i].length]))
    },
    ok: v => v && typeof v === 'object',
  },
}

const REAL_LOADERS = Object.fromEntries(Object.entries(PARTS).map(([n, p]) => [n, p.load]))

let store = cacheGet(CACHE_KEY) || null
// loadedAt: the last full refresh that was tried (not whether it worked)
let status = { loadedAt: 0, calendarFailed: false, partAt: cacheGet(TIMES_KEY) || {}, failed: {} }
let inflight = null
const subs = new Set()
const emit = () => subs.forEach(fn => fn({ data: store, status }))

const started = {} // part → number of the newest load started
const applied = {} // part → number of the newest answer used

export async function loadParts(names) {
  const seqs = names.map(n => (started[n] = (started[n] || 0) + 1))
  const results = await Promise.all(names.map(n => PARTS[n].load()))
  const next = { ...(store || {}) }
  const partAt = { ...status.partAt }, failed = { ...status.failed }
  const now = Date.now()
  names.forEach((n, i) => {
    if (seqs[i] < (applied[n] || 0)) return // a newer answer is already in
    if (PARTS[n].ok(results[i])) {
      next[n] = results[i]
      applied[n] = seqs[i]
      partAt[n] = now
      failed[n] = false
    } else if (seqs[i] === started[n]) {
      failed[n] = true // the latest try didn't work; the last good value stays
    }
  })
  next.day = dateParts(new Date())
  store = next
  status = { ...status, partAt, failed, calendarFailed: !!failed.calDays }
  cacheSet(CACHE_KEY, store)
  cacheSet(TIMES_KEY, partAt)
  return results
}

export function reloadFamilyData() {
  if (inflight) return inflight
  inflight = (async () => {
    await loadParts(Object.keys(PARTS))
    status = { ...status, loadedAt: Date.now() }
    emit()
  })().finally(() => { inflight = null })
  return inflight
}

// For tests: point a part's loader somewhere else; reset() starts over
export const __test = {
  setLoader: (name, load) => { PARTS[name].load = load },
  get: () => ({ data: store, status }),
  reset: () => {
    for (const n of Object.keys(PARTS)) PARTS[n].load = REAL_LOADERS[n]
    store = null
    status = { loadedAt: 0, calendarFailed: false, partAt: {}, failed: {} }
    for (const k of Object.keys(started)) { delete started[k]; delete applied[k] }
  },
}

// Just some parts, after a change elsewhere (a dinner planned on the
// Recipes tab, a vote cast) — quicker than everything
export async function reloadFamilyParts(...names) {
  await loadParts(names.filter(n => PARTS[n]))
  emit()
}

// Changes made on other tabs: catch up on just that part
if (typeof window !== 'undefined') {
  window.addEventListener('fh-dinner-changed', () => reloadFamilyParts('dinners'))
  window.addEventListener('fh-family-changed', e => reloadFamilyParts(...(e.detail?.parts || [])))
}
// Tell every screen a part changed (e.g. after voting): announceChange('polls')
export const announceChange = (...parts) =>
  window.dispatchEvent(new CustomEvent('fh-family-changed', { detail: { parts } }))

let timer = 0
function startRefreshing() {
  if (timer) return
  timer = setInterval(reloadFamilyData, REFRESH_MS)
  // Tab opened, screen woken, screensaver closed: catch up if it's been
  // more than a minute (one bundled request, api/scripts.js)
  const catchUp = () => {
    if (document.visibilityState === 'hidden') return
    if (Date.now() - status.loadedAt > STALE_MS) reloadFamilyData()
  }
  document.addEventListener('visibilitychange', catchUp)
  window.addEventListener('fh-refresh', catchUp)
}

export default function useFamilyData() {
  const [state, setState] = useState({ data: store, status })
  useEffect(() => {
    subs.add(setState)
    startRefreshing()
    if (!status.loadedAt || Date.now() - status.loadedAt > REFRESH_MS) reloadFamilyData()
    else setState({ data: store, status })
    return () => { subs.delete(setState) }
  }, [])
  const hidden = useHidden()
  return useMemo(() => (hidden.size ? { ...state, data: withoutRemoved(state.data, hidden) } : state), [state, hidden])
}

// Leave out what has just been removed and can still be undone
export function withoutRemoved(data, hidden) {
  const out = { ...data }
  const drop = (part, key) => { if (Array.isArray(out[part])) out[part] = out[part].filter(x => !hidden.has(key(x))) }
  drop('chores', c => `chores:${c.uid}`)
  drop('polls', p => `polls:${p.rowId}`)
  drop('bulletin', n => `bulletin:${n.uid}`)
  if (Array.isArray(out.dinners)) out.dinners = out.dinners.map(d => (hidden.has(`dinner:${d.date}`) ? { date: d.date } : d))
  return out
}

// A re-render every `ms` (the clock, countdowns and "event's over" don't
// wait for the 15-minute data refresh)
export function useTick(ms = 30000) {
  const [, set] = useState(0)
  useEffect(() => {
    const id = setInterval(() => set(n => n + 1), ms)
    return () => clearInterval(id)
  }, [ms])
}
