import { useEffect, useState } from 'react'
import { SCRIPTS, apiFetch } from '../api/scripts'
import { cacheGet, cacheSet } from '../utils/cache'
import { dateParts } from '../utils/calendar'

// ── Everything the family hub knows, loaded once for every screen ──────
// At a Glance, the header scene and the screensaver all read from here,
// so the kiosk asks the sheet for each thing once rather than once per
// screen. It's only ever a copy of what's in the sheet (the tabs stay the
// source of truth); the tabs that edit something keep doing their own
// loading and saving, and announce changes so this copy catches up.
//
// Reloads every 15 minutes and when the screen wakes. The last good copy
// is cached, so everything draws straight away on a reload. A part that
// fails to load keeps its last good value.

const REFRESH_MS = 15 * 60 * 1000
const CACHE_KEY = 'family_data_v2'
const CAL_DAYS = 60
export const DINNER_DAYS = 8 // today, the week ahead, and one more

const getJson = async (url) => {
  try {
    const data = await apiFetch(url).then(r => r.json())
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
  dinners:    { load: () => hub(`dinner&start=${dateParts(new Date())}&days=${DINNER_DAYS}`), ok: Array.isArray },
  grocery:    {
    load: async () => {
      const d = await getJson(SCRIPTS.GROCERY)
      const list = Array.isArray(d) ? d : (d?.items || d?.result || d?.data || null)
      return Array.isArray(list) ? list.map(String) : null
    },
    ok: Array.isArray,
  },
  wishlists:  {
    // How many ideas are on each person's list (for birthday reminders)
    load: async () => {
      const people = ['Tori', 'Nova', 'Mom', 'Dad']
      const lists = await Promise.all(people.map(p => hub(`${p.toLowerCase()}_wishlist`)))
      if (lists.every(l => !Array.isArray(l))) return null
      return Object.fromEntries(people.map((p, i) => [p, Array.isArray(lists[i]) ? lists[i].length : 0]))
    },
    ok: v => v && typeof v === 'object',
  },
}

let store = cacheGet(CACHE_KEY) || null
let status = { loadedAt: 0, calendarFailed: false }
let inflight = null
const subs = new Set()
const emit = () => subs.forEach(fn => fn({ data: store, status }))

async function loadParts(names) {
  const results = await Promise.all(names.map(n => PARTS[n].load()))
  const next = { ...(store || {}) }
  names.forEach((n, i) => { if (PARTS[n].ok(results[i])) next[n] = results[i] })
  next.day = dateParts(new Date())
  store = next
  cacheSet(CACHE_KEY, store)
  return results
}

export function reloadFamilyData() {
  if (inflight) return inflight
  inflight = (async () => {
    const names = Object.keys(PARTS)
    const results = await loadParts(names)
    status = { loadedAt: Date.now(), calendarFailed: !PARTS.calDays.ok(results[names.indexOf('calDays')]) }
    emit()
  })().finally(() => { inflight = null })
  return inflight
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
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - status.loadedAt > REFRESH_MS) reloadFamilyData()
  })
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
  return state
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
