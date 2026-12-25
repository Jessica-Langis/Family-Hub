import { useMemo } from 'react'
import { dateParts, evSummary, classifyEvent, getDayDiff } from '../utils/calendar'
import { collectTournaments, tournamentForGlance } from '../utils/wrestling'
import useFamilyData, { useTick } from '../family/useFamilyData'
import { isEatingOut, now as ctxNow } from '../family/context'
import { binsOutAt } from '../family/collection'
import { preview, seasonOf } from './sky'
import { sceneOf, categoryOf, isDoneNow } from '../pages/Unwind/householdRules'

// ── What the family has been up to, for the scene ─────────────────────
// Reads what the hub already keeps (useFamilyData) so the picture changes
// with the family's real weeks without anyone logging anything:
//   • "Lately" — finished chores, past Sunday outings, past tournaments,
//     tonight's dinner, and today's movie or game night once it's
//     happened. Only things that have actually happened count — something
//     on the calendar for next week doesn't mean the family's been doing it.
//   • Calendar moments — garbage day, tournament day, birthdays, trips,
//     movie and game nights, a barbecue, a celebration, the holidays.

export const CATEGORIES = ['wrestling', 'cook', 'outings', 'nest', 'play']

const LINES = {
  winter: { wrestling: 'Lately: back on the mat', cook: 'Lately: something good on the stove', outings: 'Lately: snowy adventures', nest: 'Lately: making the house our own', play: 'Lately: cozy evenings at home' },
  spring: { wrestling: 'Lately: tournament weekends', cook: 'Lately: the first grill nights', outings: 'Lately: exploring the valley', nest: 'Lately: planting the flower boxes', play: 'Lately: hoops in the driveway' },
  summer: { wrestling: 'Lately: summer wrestling', cook: 'Lately: dinner on the grill', outings: 'Lately: exploring the valley', nest: 'Lately: keeping the yard green', play: 'Lately: enjoying the long summer days' },
  fall:   { wrestling: 'Lately: back on the mat', cook: 'Lately: chili weather', outings: 'Lately: crunching through the leaves', nest: 'Lately: making the house our own', play: 'Lately: cozy evenings at home' },
}

// Days between a yyyy-MM-dd (or ISO time) and today; positive = in the past
function daysAgo(s) {
  const d = String(s || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null
  return -getDayDiff(d)
}
const recency = a => (a <= 7 ? 1 : a <= 14 ? 0.6 : 0.35)
const RE = {
  play: /\b(game night|movie night|board games?|bowling|arcade)\b/i,
  movie: /\b(movie night|movies?)\b/i,
  game: /\b(game night|board games?)\b/i,
  garbage: /\b(garbage|trash|recycl\w*|bins?)\b/i,
  birthday: /\b(birthday|b-?day)\b/i,
  trip: /\b(vacation|getaway|trip|cabin|road ?trip|travel|resort)\b/i,
  camping: /\b(camping|camp out|campout|camp)\b/i,
  paddle: /\b(paddle\w*|sup|kayak\w*|canoe\w*)\b/i,
  bbq: /\b(bbq|barbecue|cookout)\b/i,
  party: /\b(party|celebrat\w*|anniversary|graduation|reunion)\b/i,
}

// Today's events with their times, for "has it happened yet"
function todaysEvents(data, t) {
  const today = dateParts(t)
  const day = (data?.calDays || []).find(d => d.date === today)
  return (day?.events || []).map(ev => (typeof ev === 'string' ? { summary: ev } : ev))
}
const minutesOf = s => { const m = String(s || '').match(/(\d+):(\d+)\s*(AM|PM)/i); if (!m) return null; let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12; return h * 60 + +m[2] }

// ── The top categories lately: weighted by how big each thing is and how
// recent, top one plus any with ≥15% of the total, at most four ──
export function familyMood(data, t = ctxNow()) {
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
  for (const p of data.plans || []) {
    const a = daysAgo(p.date)
    if (p.plan && a != null && a >= 0 && a <= 30) add('outings', 180 * recency(a))
  }
  for (const r of data.wrestling || []) {
    const a = daysAgo(r.date)
    if (a != null && a >= 0 && a <= 30) add('wrestling', 240 * recency(a))
  }
  // Bigger household projects finished lately (home improvement, the yard)
  for (const c of data.chores || []) {
    const a = daysAgo(c.completedAt)
    if (c.completedAt && a != null && a >= 0 && a <= 21 && /improvement|landscap|yard|decorat|seasonal/i.test(categoryOf(c))) add('nest', 45 * recency(a))
  }
  // Beyond the Screen and shows/movies the family has actually done/watched
  for (const x of data.activities || []) { const a = daysAgo(x.lastDone); if (a != null && a >= 0 && a <= 30) add('play', 70 * recency(a)) }
  for (const w of data.watch || []) { const a = daysAgo(w.lastWatched); if (a != null && a >= 0 && a <= 14) add('play', 35 * recency(a)) }
  // Tonight's home-cooked dinner, once it's dinnertime
  const tonight = (data.dinners || []).find(d => d.date === dateParts(t) && d.name)
  if (tonight && !isEatingOut(tonight.name) && t.getHours() >= 17) add('cook', 60)
  // Today's movie or game night, once it's started
  const nowMin = t.getHours() * 60 + t.getMinutes()
  for (const ev of todaysEvents(data, t)) {
    const s = evSummary(ev), start = minutesOf(ev.startTime)
    if (RE.play.test(s) && (start == null ? t.getHours() >= 18 : nowMin >= start)) add('play', 90)
  }
  const total = Object.values(w).reduce((a, b) => a + b, 0)
  if (!total) return null
  const order = Object.keys(w).sort((a, b) => w[b] - w[a])
  return { top: order[0], show: order.filter((k, i) => i === 0 || w[k] / total >= 0.15).slice(0, 4) }
}

export function moodLine(mood, season = seasonOf()) {
  return mood ? LINES[season]?.[mood.top] || '' : ''
}

// ── Calendar moments ──
// Preview: ?moment=garbage,tournament,bags,birthday,december,halloween,
// pumpkins,july4,bus,walk,recess,movie,gamenight,trip,away,camping,paddle,
// bbq,bunting,presents,gearaway,tourneydone,paddledone, and from the
// And Stuff tab: mowed,paint,ladder,watering,cleared,bins,garage,plants,
// covers,decor,patio,patiocovered,groceries,hardware,pettoy,gifts,
// popcorn,leftovers,fire,firelit,embers,games,gaming,soda,puzzle,snacks,
// cocoa,sundae,music
export function familyMoments(data, t = ctxNow()) {
  const m = {}
  const force = preview('moment')
  if (force) {
    for (const k of force.split(',').map(s => s.trim())) {
      if (k === 'birthday') m.birthday = ['Someone']
      else if (k === 'trip') m.trip = { state: 'upcoming' }
      else if (k === 'away') m.trip = { state: 'active' }
      else if (k === 'camping') m.trip = { state: 'upcoming', camping: true }
      else if (k === 'presents') m.presents = 6
      else if (k === 'tourneydone') m.tourneyDone = true
      else if (HOME_KEYS[k]) Object.assign(m, HOME_KEYS[k])
      else if (k === 'paddledone') m.paddleDone = true
      else m[k] = true
    }
    return m
  }

  const hour = t.getHours()
  const today = dateParts(t)
  const dayDiff = ds => Math.round((new Date(`${ds}T00:00:00`) - new Date(`${today}T00:00:00`)) / 864e5)
  const events = day => (data?.calDays || []).find(d => dayDiff(d.date) === day)?.events || []
  const titles = day => events(day).map(evSummary)

  // Garbage day: the weekly schedule (out from that evening until
  // two mornings later, family/collection.js: which bins), or else on the
  // calendar today (or tomorrow, from 3 PM), or an unfinished chore due
  // today about the bins
  const choreBins = (data?.chores || []).some(c => !c.done && RE.garbage.test(c.name) && String(c.dueDate || '').slice(0, 10) === today)
  if (titles(0).some(s => RE.garbage.test(s)) || (hour >= 15 && titles(1).some(s => RE.garbage.test(s))) || choreBins) m.garbage = true
  const binNight = binsOutAt(t)
  if (binNight) m.binNight = { garbage: binNight.garbage, recycling: binNight.recycling }

  // Tournament today → the truck is loaded; tomorrow, from 5 PM → bags by the door
  const tournaments = collectTournaments(data?.calDays)
  const g = tournamentForGlance(tournaments, t)
  if (g?.when === 'Today') m.tournament = true
  // After today's tournament has ended: home again, bags dropped by the door
  const todayT = tournaments.find(x => x.date <= today && x.endDate === today)
  if (todayT) {
    const end = minutesOf(todayT.endTime) ?? (minutesOf(todayT.time) ?? 9 * 60) + 8 * 60
    if (hour * 60 + t.getMinutes() >= end) { m.tourneyDone = true; delete m.tournament }
  }
  if (g?.when === 'Tomorrow') m.bags = true

  // Birthdays in the next three days → balloons on the mailbox, one per
  // person; on the day itself, bunting on the porch too
  const bday = []
  for (let d = 0; d <= 2; d++) for (const s of titles(d)) if (RE.birthday.test(s)) bday.push(classifyEvent(s).person || '')
  if (bday.length) m.birthday = bday
  if (titles(0).some(s => RE.birthday.test(s) || RE.party.test(s))) m.bunting = true

  // Movie or game night this evening → the TV's glow / the table in the window
  if (hour >= 16 && titles(0).some(s => RE.movie.test(s) && !RE.game.test(s))) m.movie = true
  if (hour >= 16 && titles(0).some(s => RE.game.test(s))) m.gamenight = true
  if (titles(0).some(s => RE.bbq.test(s))) m.bbq = true

  // A trip: the day before, suitcases (or camping gear) by the truck; while
  // it's on, the truck's gone from the driveway
  const tripOn = day => titles(day).find(s => RE.trip.test(s) || RE.camping.test(s))
  const active = tripOn(0)
  const upcoming = tripOn(1)
  if (active && hour >= 7) m.trip = { state: 'active', camping: RE.camping.test(active) }
  else if (upcoming && hour >= 12) m.trip = { state: 'upcoming', camping: RE.camping.test(upcoming) }
  else if (active) m.trip = { state: 'upcoming', camping: RE.camping.test(active) }
  // Paddleboards on the truck: a paddle day, from the evening before
  if ((titles(0).some(s => RE.paddle.test(s)) && hour < 15) || (hour >= 17 && titles(1).some(s => RE.paddle.test(s)))) m.paddle = true
  // …and back home after: the boards lean on the garage to dry
  else if (titles(0).some(s => RE.paddle.test(s))) m.paddleDone = true

  // Holidays by date; presents pile up under the tree through December
  const mo = t.getMonth(), da = t.getDate()
  if ((mo === 11) || (mo === 0 && da <= 2)) m.december = true
  if (mo === 11 && da <= 26) m.presents = Math.min(8, Math.ceil(da / 3))
  if (mo === 9 && da >= 15) m.halloween = true
  if ((mo === 8 && da >= 20) || mo === 9 || (mo === 10 && da <= 30)) m.pumpkins = true
  if (mo === 6 && da <= 5) m.july4 = true

  // Wrestling season over: the last tournament was in the past ten days and
  // nothing's coming up for six weeks → the gear goes in a bin by the garage
  const past = (data?.wrestling || []).map(r => daysAgo(r.date)).filter(a => a != null && a >= 0)
  if (past.length && Math.min(...past) <= 10 && !tournaments.some(x => dayDiff(x.date) >= 0 && dayDiff(x.date) <= 45)) m.gearAway = true
  Object.assign(m, homeMoments(data, t, m))
  return m
}

// ── From the And Stuff tab: the house, the shopping, the evening ───────
// Three kinds of change, from what's been planned and done:
//   getting ready  — something planned for tonight (popcorn and blankets
//                    out for a movie, chairs round the fire pit)
//   happening now  — that plan, during its evening hours (the TV's glow,
//                    the fire lit)
//   just done      — props left out for a day or so (an empty popcorn bowl,
//                    embers, grocery bags on the porch, paint cans, a ladder)
//   lasting        — finished projects that stay while they make sense
//                    (new plants through the growing season, covers on the
//                    RV and boat through the winter, extra decorations
//                    through the holidays, patio furniture out or covered)
// Everything comes from whether a task is done right now, so reopening a
// task takes its change back out. To keep the yard from filling up, only
// the highest few props are shown (see the cap at the end).
const HOME_KEYS = {
  mowed: { mowed: true }, paint: { paintCans: true }, ladder: { ladder: true }, watering: { wateringCan: true },
  cleared: { cleared: true }, bins: { binsOut: true }, garage: { garageOpen: true }, plants: { newPlants: true },
  covers: { covers: true }, decor: { extraDecor: true }, patio: { patio: 'out' }, patiocovered: { patio: 'covered' },
  groceries: { groceryBags: true }, hardware: { hardware: true }, pettoy: { petToy: true }, gifts: { gifts: true },
  popcorn: { watchNight: 'ready' }, leftovers: { watchNight: 'recent' },
  fire: { act: { key: 'fire', state: 'ready' } }, firelit: { act: { key: 'fire', state: 'now' } }, embers: { act: { key: 'fire', state: 'recent' } },
  games: { act: { key: 'games', state: 'recent' } }, gaming: { act: { key: 'gaming', state: 'now' } }, soda: { act: { key: 'soda', state: 'now' } },
  puzzle: { act: { key: 'puzzle', state: 'recent' } }, snacks: { act: { key: 'snacks', state: 'ready' } }, cocoa: { act: { key: 'cocoa', state: 'now' } },
  sundae: { act: { key: 'sundae', state: 'now' } }, music: { act: { key: 'music', state: 'now' } },
}
const ACT_KEYS = [['fire', /fire|s'?mores/i], ['gaming', /video game|gaming/i], ['games', /board game|card game|trivia/i], ['soda', /soda/i], ['puzzle', /puzzle/i],
  ['snacks', /snack|taste test|popcorn tasting/i], ['lightdrive', /light drive/i], ['music', /music|karaoke/i], ['cocoa', /hot chocolate|cocoa/i], ['sundae', /sundae|ice cream/i], ['tv', /video night|movie/i]]
const hoursSince = (s, t) => { const d = s ? new Date(String(s).length <= 10 ? `${s}T12:00:00` : s) : null; return d && !isNaN(d) ? (t - d) / 36e5 : Infinity }

export function homeMoments(data, t, already = {}) {
  const m = {}
  if (!data) return m
  const today = dateParts(t), h = t.getHours() + t.getMinutes() / 60, mo = t.getMonth()
  // Household
  for (const c of data.chores || []) {
    if (!isDoneNow(c, t)) continue
    const tag = sceneOf(c), age = hoursSince(c.completedAt, t)
    if (age < 0) continue
    if (age <= 36) {
      if (tag === 'mow' || tag === 'hedges') m.mowed = true
      if (tag === 'paint') m.paintCans = true
      if (tag === 'repair') m.ladder = true
      if (tag === 'garden') m.wateringCan = true
      if (tag === 'snow') m.cleared = true
      if (tag === 'garage') m.garageOpen = true
    }
    if (tag === 'garbage' && age <= 16) m.binsOut = true
    // Lasting changes, while they make sense
    const done = new Date(c.completedAt)
    if (tag === 'landscape' && mo >= 2 && mo <= 9 && done.getFullYear() === t.getFullYear() && done.getMonth() >= 2) m.newPlants = true
    if (tag === 'winterize' && (mo >= 9 || mo <= 3) && age < 200 * 24) m.covers = true
    if (tag === 'decorate' && ((mo === 10 && t.getDate() >= 15) || mo === 11 || (mo === 0 && t.getDate() <= 6)) && age < 60 * 24) m.extraDecor = true
    if (tag === 'patio' && age < 120 * 24) m.patio = /put away|cover|store|winter/i.test(c.name) ? 'covered' : 'out'
  }
  // Shopping: just back with it (the last few hours)
  for (const s of data.shopping || []) {
    if (!/^yes$/i.test(s.purchased || '') || hoursSince(s.purchasedAt, t) > 5) continue
    if (s.category === 'Groceries') m.groceryBags = true
    if (s.category === 'Home & Hardware') m.hardware = true
    if (s.category === 'Pets') m.petToy = true
    if (mo === 11 && /gift|present|wrap/i.test(`${s.item} ${s.note || ''}`)) m.gifts = true
  }
  // Unwind: tonight's plan, and what was just watched or done
  const evening = h >= 18.5 && h < 22.5
  const planned = (data.watch || []).find(w => w.planned === today)
  if (planned) m.watchNight = evening ? 'now' : 'ready'
  else if ((data.watch || []).some(w => hoursSince(w.lastWatched, t) <= 16)) m.watchNight = 'recent'
  for (const a of data.activities || []) {
    const key = ACT_KEYS.find(([, re]) => re.test(a.name || ''))?.[0]
    if (!key) continue
    if (a.planned === today) {
      if (key === 'lightdrive') { if (evening) m.trip = m.trip || { state: 'active' } }
      else if (key === 'tv') m.watchNight = evening ? 'now' : 'ready'
      else m.act = { key, state: evening ? 'now' : 'ready' }
    } else if (hoursSince(a.lastDone, t) <= 18 && !m.act && key !== 'lightdrive' && key !== 'tv') m.act = { key, state: 'recent' }
  }
  if (m.watchNight === 'now') m.movie = true
  if (m.act?.key === 'games' && m.act.state === 'now') { m.gamenight = true; delete m.act }
  // Don't crowd the yard: keep the most telling few
  const yard = ['patio', 'covers', 'paintCans', 'ladder', 'wateringCan', 'binsOut', 'groceryBags', 'petToy', 'gifts']
  const shownYard = yard.filter(k => m[k] || already[k])
  for (const k of shownYard.slice(4)) delete m[k]
  return m
}

export default function useFamilyScene() {
  const { data } = useFamilyData()
  useTick(60000)
  const t = ctxNow()
  const day = t.toDateString()
  const slot = Math.floor((t.getHours() * 60 + t.getMinutes()) / 15)
  return useMemo(() => {
    const t2 = ctxNow()
    return {
      data,
      mood: familyMood(data, t2),
      moments: familyMoments(data, t2),
      dinner: (data?.dinners || []).find(d => d.date === dateParts(t2))?.name || '',
    }
    // Recompute when the data changes, and every 15 minutes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, day, slot])
}
