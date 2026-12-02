import { useEffect, useMemo, useState } from 'react'
import { SCRIPTS, apiFetch } from '../api/scripts'
import { cacheGet, cacheSet } from '../utils/cache'
import { dateParts, evSummary, classifyEvent, getDayDiff, timeToMinutes } from '../utils/calendar'
import { collectTournaments, tournamentForGlance } from '../utils/wrestling'
import { preview, seasonOf } from './sky'

// ── What the family has been up to, for the scene ─────────────────────
// Reads what the hub already keeps — finished chores, crafts marked Done,
// Sunday plans, tournaments, tonight's dinner, the calendar — so the
// picture changes with the family's real weeks without anyone logging
// anything. Refreshes every 30 minutes; the last answer is cached so the
// scene draws right away on a reload.
const REFRESH_MS = 30 * 60 * 1000
const CACHE_KEY = 'family_scene_v1'

export const CATEGORIES = ['wrestling', 'cook', 'outings', 'make', 'nest', 'play']

const LINES = {
  winter: { wrestling: 'Lately: wrestling weekends', cook: 'Lately: something good on the stove', outings: 'Lately: boots by the door and snowy outings', make: 'Lately: crafting by the fire', nest: 'Lately: keeping the house cozy', play: 'Lately: game nights in' },
  spring: { wrestling: 'Lately: tournament weekends', cook: 'Lately: the first grill nights of the year', outings: 'Lately: bikes out and new trails', make: 'Lately: making things in the sunshine', nest: 'Lately: planting the flower boxes', play: 'Lately: hoops in the driveway' },
  summer: { wrestling: 'Lately: summer wrestling', cook: 'Lately: dinner on the grill', outings: 'Lately: lake days and road trips', make: 'Lately: summer craft projects', nest: 'Lately: keeping the yard green', play: 'Lately: long evenings outside' },
  fall: { wrestling: 'Lately: back on the mat', cook: 'Lately: chili weather', outings: 'Lately: crunching through the leaves', make: 'Lately: carving and crafting', nest: 'Lately: raking and getting cozy', play: 'Lately: games in the leaves' },
}

// ── One shared load for the top bar and the screensaver ──
let store = cacheGet(CACHE_KEY) || null
let inflight = null
let loadedAt = 0
const subs = new Set()

async function getJson(query) {
  try {
    const data = await apiFetch(`${SCRIPTS.CHORES}?${query}`).then(r => r.json())
    return data && !data.error ? data : null
  } catch { return null }
}

function load() {
  if (inflight) return inflight
  inflight = (async () => {
    const today = dateParts(new Date())
    const [chores, crafts, plans, wrestling, calDays, dinner] = await Promise.all([
      getJson('type=chores'), getJson('type=crafts'), getJson('type=sunday_plans'),
      getJson('type=wrestling'), getJson('type=upcoming&days=30'), getJson(`type=dinner&date=${today}`),
    ])
    const prev = store || {}
    store = {
      chores: Array.isArray(chores) ? chores : prev.chores || [],
      crafts: Array.isArray(crafts) ? crafts : prev.crafts || [],
      plans: Array.isArray(plans) ? plans : prev.plans || [],
      wrestling: Array.isArray(wrestling) ? wrestling : prev.wrestling || [],
      calDays: Array.isArray(calDays) ? calDays : prev.calDays || [],
      dinner: dinner && dinner.date === today ? (dinner.name || '') : '',
      day: today,
    }
    loadedAt = Date.now()
    cacheSet(CACHE_KEY, store)
    subs.forEach(fn => fn(store))
  })().finally(() => { inflight = null })
  return inflight
}

// Days between a yyyy-MM-dd (or ISO time) and today; positive = in the past
function daysAgo(s) {
  const d = String(s || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null
  return -getDayDiff(d)
}
const recency = a => (a <= 7 ? 1 : a <= 14 ? 0.6 : 0.35)
const RE = {
  play: /\b(game night|movie night|movie|games?\b(?! day)|bowling|board games?|trampoline|arcade)/i,
  cook: /\b(dinner|bbq|barbecue|cookout|potluck|bake|baking)\b/i,
  outing: /\b(hike|hiking|lake|camp|camping|ski|sled|trail|beach|zoo|park|road trip)\b/i,
  garbage: /\b(garbage|trash|recycl\w*|bins?)\b/i,
  birthday: /\b(birthday|b-?day)\b/i,
}

// ── The top categories lately: weighted by how big each thing is and how
// recent, top one plus any with ≥15% of the total, at most four ──
export function familyMood(data, now = new Date()) {
  const force = preview('scene')
  if (force === 'all') return { top: 'wrestling', show: [...CATEGORIES] }
  if (CATEGORIES.includes(force)) return { top: force, show: [force] }
  if (!data) return null

  const w = {}
  const add = (cat, v) => { if (v > 0) w[cat] = (w[cat] || 0) + v }
  for (const c of data.chores || []) {
    const a = daysAgo(c.completedAt)
    if (a != null && a >= 0 && a <= 30) add('nest', 15 * recency(a))
  }
  for (const c of data.crafts || []) {
    const a = daysAgo(c.requested)
    if (a == null || a < 0 || a > 45) continue
    add('make', (/done/i.test(c.status) ? 60 : 20) * recency(Math.max(0, a - 7)))
  }
  for (const p of data.plans || []) {
    const a = daysAgo(p.date)
    if (p.plan && a != null && a >= 0 && a <= 30) add('outings', 180 * recency(a))
  }
  for (const r of data.wrestling || []) {
    const a = daysAgo(r.date)
    if (a != null && a >= 0 && a <= 30) add('wrestling', 240 * recency(a))
  }
  const tourneys = collectTournaments(data.calDays)
  for (const t of tourneys) if (getDayDiff(t.date) <= 7) add('wrestling', 120)
  if (data.dinner && data.day === dateParts(now)) add('cook', 60)
  for (const day of data.calDays || []) {
    if (getDayDiff(day.date) > 7) continue
    for (const ev of day.events || []) {
      const s = evSummary(ev)
      if (RE.play.test(s)) add('play', 90)
      if (RE.cook.test(s)) add('cook', 45)
      if (RE.outing.test(s)) add('outings', 60)
    }
  }
  const total = Object.values(w).reduce((a, b) => a + b, 0)
  if (!total) return null
  const order = Object.keys(w).sort((a, b) => w[b] - w[a])
  return { top: order[0], show: order.filter((k, i) => i === 0 || w[k] / total >= 0.15).slice(0, 4) }
}

export function moodLine(mood, season = seasonOf()) {
  return mood ? LINES[season]?.[mood.top] || '' : ''
}

// ── Calendar moments: garbage day, tournament day, birthdays, holidays ──
export function familyMoments(data, now = new Date()) {
  const m = {}
  const force = preview('moment')
  if (force) { for (const k of force.split(',')) m[k.trim()] = k.trim() === 'birthday' ? ['Tori'] : true; return m }

  const hour = now.getHours()
  const events = day => (data?.calDays || []).find(d => getDayDiff(d.date) === day)?.events || []
  const titles = day => events(day).map(evSummary)

  // Garbage day: on the calendar today (or tomorrow, from 3 PM), or an
  // unfinished chore due today about the bins
  const choreBins = (data?.chores || []).some(c => !c.done && RE.garbage.test(c.name) && getDayDiff(String(c.dueDate || '').slice(0, 10)) === 0)
  if (titles(0).some(t => RE.garbage.test(t)) || (hour >= 15 && titles(1).some(t => RE.garbage.test(t))) || choreBins) m.garbage = true

  // Tournament today → the truck is loaded; tomorrow, from 5 PM → bags by the door
  const g = tournamentForGlance(collectTournaments(data?.calDays), now)
  if (g?.when === 'Today') m.tournament = true
  if (g?.when === 'Tomorrow') m.bags = true

  // Birthdays in the next three days → balloons on the mailbox, one per person named
  const bday = []
  for (let d = 0; d <= 2; d++) for (const t of titles(d)) if (RE.birthday.test(t)) bday.push(classifyEvent(t).person || '')
  if (bday.length) m.birthday = bday

  // Holidays by date
  const mo = now.getMonth(), da = now.getDate()
  if ((mo === 11) || (mo === 0 && da <= 2)) m.december = true
  if (mo === 9 && da >= 15) m.halloween = true
  if ((mo === 8 && da >= 20) || mo === 9 || (mo === 10 && da <= 30)) m.pumpkins = true
  if (mo === 6 && da <= 5) m.july4 = true
  return m
}

// What's next on the calendar from now (for the screensaver)
export function nextEvent(data, now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes()
  for (const day of data?.calDays || []) {
    const diff = getDayDiff(day.date)
    if (diff < 0) continue
    const evs = (day.events || []).filter(ev => typeof ev === 'object')
      .filter(ev => diff > 0 || ev.isAllDay || timeToMinutes(ev.startTime) >= mins)
      .sort((a, b) => (a.isAllDay ? -1 : timeToMinutes(a.startTime)) - (b.isAllDay ? -1 : timeToMinutes(b.startTime)))
    if (evs.length) return { ...evs[0], date: day.date, diff }
  }
  return null
}

export default function useFamilyScene() {
  const [data, setData] = useState(store)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    subs.add(setData)
    if (!loadedAt || Date.now() - loadedAt > REFRESH_MS) load()
    const id = setInterval(() => { load(); setTick(t => t + 1) }, REFRESH_MS)
    return () => { subs.delete(setData); clearInterval(id) }
  }, [])
  const day = new Date().toDateString()
  const hour = new Date().getHours()
  return useMemo(() => {
    const now = new Date()
    return {
      data,
      mood: familyMood(data, now),
      moments: familyMoments(data, now),
      dinner: data?.day === dateParts(now) ? data.dinner : '',
      next: nextEvent(data, now),
    }
    // Recompute when the data, the day or the hour changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, tick, day, hour])
}
