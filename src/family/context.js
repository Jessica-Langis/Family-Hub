import {
  evSummary, classifyEvent, dateParts, timeToMinutes, byDateThenTime, getNextUSHolidays, shortTime, DAY_NAMES,
} from '../utils/calendar'
import { isTournament, collectTournaments, findDetails, kidsFor, packedFor, leaveBy } from '../utils/wrestling'
import { str, minutes, isFavorite, isUntested, recipeText } from '../pages/Recipes/recipeFields'
import { recipeForPlan } from '../pages/Recipes/dinnerPlan'
import { recipeIngredients } from '../pages/Recipes/ingredientIndex'
import { appNow } from '../scene/sky'
import { isOpenDay } from './freeTime'
import { collectionNow } from './collection'
import { isDoneNow } from '../pages/Unwind/householdRules'

// ── What's going on: the family's data, read for meaning ──────────────
// Plain rules, no AI: these functions read the calendar, the plan, the
// wrestling board, the to-do list and the rest (all from useFamilyData)
// and work out what matters right now — the next commitment, when to
// leave, what needs doing, what's coming up, open time worth enjoying.
// At a Glance, the screensaver and the header scene all use the same
// answers, so they never disagree. Nothing here is saved anywhere.
//
// Preview: ?now=2026-12-05T08:30 pretends it's that moment.

export const now = () => appNow()

const DAY_MS = 864e5
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
export const numWord = n => (n >= 0 && n <= 10 ? NUM[n] : String(n))
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s)
const addDays = (ds, k) => { const [y, m, d] = ds.split('-').map(Number); return dateParts(new Date(y, m - 1, d + k)) }
const toDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d) }
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY_MS)
const weekday = ds => DAY_NAMES[toDate(ds).getDay()]
const at = (ds, t) => { const m = timeToMinutes(t); const d = toDate(ds); d.setMinutes(m); return d }
// "in 90 minutes", "in 2 hours", "in 3 days"
export function inWords(ms) {
  const min = Math.round(ms / 60000)
  if (min < 1) return 'now'
  if (min < 100) return `in ${min} minute${min === 1 ? '' : 's'}`
  const h = Math.round(min / 60)
  if (h < 24) return `in ${numWord(h)} hour${h === 1 ? '' : 's'}`
  const d = Math.round(min / 1440)
  return `in ${numWord(d)} day${d === 1 ? '' : 's'}`
}
// "tomorrow", "Saturday", "in 9 days"
export function whenWords(ds, today) {
  const n = daysBetween(today, ds)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n < 7) return weekday(ds)
  return `in ${numWord(n)} days`
}

// ── What kind of thing an event is ──
const RE = {
  birthday: /\b(birthday|b-?day)\b/i,
  performance: /\b(concert|recital|performance|play|musical|show|graduation|ceremony|awards?)\b/i,
  trip: /\b(vacation|getaway|trip|cabin|road ?trip|flight|fly(ing)? to|travel|resort|camping|camp out)\b/i,
  appointment: /\b(appointment|appt|dentist|doctor|dr\.?|ortho\w*|vet|physical|check-?up|haircut|eye exam|therapy)\b/i,
  outing: /\b(hike|hiking|lake|zoo|museum|ski|sledding|park|beach|fair|festival|aquarium|pumpkin patch|orchard)\b/i,
  celebration: /\b(party|celebrat\w*|anniversary|wedding|reunion|shower)\b/i,
  family: /\b(movie night|game night|bbq|barbecue|cookout|potluck)\b/i,
  routine: /\b(practice|garbage|trash|recycl\w*|bins?|lesson|class|rehearsal|club|meeting|pick[\s-]*up|drop[\s-]*off|carpool)\b/i,
  garbage: /\b(garbage|trash|recycl\w*|bins?)\b/i,
  // Store-type errands (not picking up a kid)
  errand: /^\s*(return|buy|grab|post office|pharmacy|groceries|grocery|costco|target|hardware store|pick[\s-]*up (?:the |a )?(?:prescription|package|order|groceries|dry cleaning))\b/i,
}
const KIND_LABEL = { tournament: 'Tournament', birthday: 'Birthday', performance: 'Performance', trip: 'Trip', appointment: 'Appointment', outing: 'Outing', celebration: 'Celebration', family: 'Family time', holiday: 'Holiday', plan: 'Outing' }
export const kindLabel = k => KIND_LABEL[k] || ''

// Calendar days → one sorted list of events, each classified. An event
// counts as recurring when its title comes up on separate occasions in the
// window (consecutive days of one multi-day event are one occasion).
export function flattenEvents(calDays, t = now()) {
  const todayStr = dateParts(t)
  const all = []
  for (const day of calDays || []) {
    if (day.date < todayStr) continue
    for (const raw of day.events || []) {
      const ev = typeof raw === 'string' ? { summary: raw, isAllDay: true } : raw
      const summary = evSummary(ev)
      const time = ev.isAllDay === false && ev.startTime ? ev.startTime : null
      const endTime = ev.isAllDay === false && ev.endTime ? ev.endTime : null
      const { isSports, person, title } = classifyEvent(summary)
      all.push({ id: ev.id || '', date: day.date, time, endTime, title, person, isSports, summary, location: ev.location || '' })
    }
  }
  all.sort(byDateThenTime)
  const key = e => `${e.person || ''}|${e.title}`.toLowerCase()
  const dates = new Map()
  all.forEach(e => { const k = key(e); if (!dates.has(k)) dates.set(k, new Set()); dates.get(k).add(e.date) })
  const occasions = set => [...set].filter(d => !set.has(addDays(d, -1))).length
  for (const e of all) {
    e.key = key(e)
    const recurring = occasions(dates.get(e.key)) > 1
    e.kind = isTournament(e.summary) ? 'tournament'
      : RE.birthday.test(e.summary) ? 'birthday'
      : RE.trip.test(e.summary) ? 'trip'
      : RE.performance.test(e.summary) ? 'performance'
      : RE.celebration.test(e.summary) ? 'celebration'
      : RE.family.test(e.summary) ? 'family'
      : RE.appointment.test(e.summary) ? 'appointment'
      : RE.outing.test(e.summary) ? 'outing'
      : 'other'
    // Routine: repeats, or practice/garbage-type things. Tournaments,
    // birthdays and trips are never routine even if a title repeats.
    e.routine = !['tournament', 'birthday', 'trip'].includes(e.kind) && (recurring || RE.routine.test(e.summary))
    e.significant = !e.routine && e.kind !== 'other' ? true : !e.routine && !!e.title
    e.major = ['tournament', 'birthday', 'trip', 'performance', 'celebration'].includes(e.kind)
  }
  return all
}

// A timed event is over at its end time (an hour after it starts if it has
// none); all-day events last the whole day
export function isOver(e, t = now()) {
  if (!e.time) return e.date < dateParts(t)
  const start = at(e.date, e.time)
  let end = e.endTime ? at(e.date, e.endTime) : new Date(start.getTime() + 3600e3)
  if (end < start) end = new Date(end.getTime() + DAY_MS)
  return t >= end
}
export const hasStarted = (e, t = now()) => !!e.time && t >= at(e.date, e.time)
export const startsAt = e => (e.time ? at(e.date, e.time) : toDate(e.date))

// ── Time of day ──
export function timeContext(t = now()) {
  const h = t.getHours() + t.getMinutes() / 60
  const part = h < 5 ? 'night' : h < 8.5 ? 'early' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night'
  const dow = t.getDay()
  return { hour: h, part, dow, isFriday: dow === 5, isSaturday: dow === 6, isSunday: dow === 0, isWeekend: dow === 0 || dow === 6 }
}

// ── Tournaments: when to leave, where, how packing's going ──
export function tournamentInfo(data, t = now()) {
  const list = collectTournaments(data.calDays)
  const todayStr = dateParts(t)
  return list.filter(x => x.endDate >= todayStr).map(x => {
    const d = findDetails(data.wrestling || [], x)
    const leave = leaveBy(x, d)
    const kids = kidsFor(x, d)
    const rows = data.packing || []
    const lists = [{ name: 'Family', items: rows.filter(r => r.kid === 'Family' && r.event === x.key).map(r => r.item) },
      ...kids.map(k => ({ name: k, items: rows.filter(r => r.kid === k && !r.event).map(r => r.item) }))]
    let done = 0, total = 0
    for (const l of lists) {
      const packed = packedFor(d, l.name)
      total += l.items.length
      done += l.items.filter(i => packed.includes(i)).length
    }
    const dayIn = daysBetween(todayStr, x.date)
    const today = x.date <= todayStr && x.endDate >= todayStr
    const startMin = x.time ? timeToMinutes(x.time) : 9 * 60
    const nowMin = t.getHours() * 60 + t.getMinutes()
    const endMin = x.endTime ? timeToMinutes(x.endTime) : startMin + 8 * 60
    const leaveMin = leave ? timeToMinutes(leave.time) : -1
    const state = !today ? (dayIn > 0 ? 'before' : 'after')
      : x.endDate > todayStr ? 'during'
      : nowMin >= endMin ? 'after'
      : nowMin >= startMin || (leaveMin >= 0 && nowMin >= leaveMin) ? 'during' : 'before'
    const where = (x.title.match(/@\s*(.+)$/) || [])[1] || x.location.split(',')[0] || ''
    const name = where ? `${where.replace(/\s+high school$/i, '').trim()} tournament` : 'Tournament'
    return { t: x, d, leave, kids, prep: total ? { done, total } : null, dayIn, today, state, name, where }
  })
}

// ── Dinner: tonight, tomorrow, what it needs ──
const DINNER_AT_MIN = 18 * 60
// Pantry basics not worth a reminder
const STAPLES = /^(flour|sugar|brown sugar|butter|oil|olive oil|vegetable oil|garlic powder|onion powder|baking soda|baking powder|vanilla|vinegar|soy sauce|cornstarch|honey|ketchup|mustard|spices?|paprika|cumin|chili powder|oregano|basil|cinnamon)$/i
export const isEatingOut = name => /\b(eating out|eat out|takeout|take-out|restaurant|order in|pizza night out)\b/i.test(name || '')
const isDinnerType = r => /main|dinner|soup|stew|chili|entree|lunch/i.test(str(r.category))
const isQuickRecipe = r => (minutes(r) > 0 && minutes(r) <= 40) || (!minutes(r) && /quick/i.test(str(r.effort)))

export function recipeNotes(r) {
  if (!r) return { slowCooker: false, ahead: [] }
  const text = `${recipeText(r)} ${str(r.description)}`.toLowerCase()
  const ahead = []
  if (/\b(thaw|defrost)/.test(text)) ahead.push('thaw')
  if (/\bmarinat/.test(text)) ahead.push('marinate')
  if (/\b(overnight|soak)\b/.test(text)) ahead.push('overnight')
  const slowCooker = /crock|slow cook/i.test(str(r.method)) || /\b(crockpot|crock-pot|slow cooker)\b/.test(text)
  return { slowCooker, ahead, minutes: minutes(r) }
}
const clockOf = min => { const h = Math.floor(min / 60), m = min % 60; return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}` }

export function dinnerInfo(data, events, t = now()) {
  const todayStr = dateParts(t), tomorrowStr = addDays(todayStr, 1)
  const recipes = data.recipes || []
  const plans = Object.fromEntries((data.dinners || []).filter(p => p.name).map(p => [p.date, p]))
  const read = ds => {
    const p = plans[ds]
    if (!p) return null
    const recipe = recipeForPlan(p, recipes)
    return { date: ds, name: p.name, mealId: p.mealId, recipe, eatingOut: isEatingOut(p.name), notes: recipeNotes(recipe) }
  }
  const tonight = read(todayStr), tomorrow = read(tomorrowStr)
  // Busy evening: something starts between 3 and 7:30 PM today
  const evening = events.filter(e => e.date === todayStr && e.time && timeToMinutes(e.time) >= 15 * 60 && timeToMinutes(e.time) <= 19.5 * 60)
  const openAfternoon = !events.some(e => e.date === todayStr && e.time && timeToMinutes(e.time) >= 13 * 60)
  const busy = evening.length > 0
  // A couple of suggestions when nothing's planned: quick ones on a busy
  // night, anything (the bigger projects too) on an open afternoon.
  // Favorites first; which ones rotates by the day so it's not always the same.
  // Only what can still be ready by dinner (a 7-hour slow cooker at 3 PM can't)
  const nowMin0 = t.getHours() * 60 + t.getMinutes()
  const fits = r => !minutes(r) || nowMin0 + minutes(r) <= DINNER_AT_MIN + 45 || nowMin0 < 9 * 60
  let pool = recipes.filter(r => isDinnerType(r) && !isUntested(r) && fits(r))
  if (busy) pool = pool.filter(isQuickRecipe)
  else if (!openAfternoon) pool = pool.filter(r => !minutes(r) || minutes(r) <= 75)
  pool.sort((a, b) => (isFavorite(b) - isFavorite(a)) || str(a.name).localeCompare(str(b.name)))
  const favs = pool.filter(isFavorite), rest = pool.filter(r => !isFavorite(r))
  const seed = toDate(todayStr).getTime() / DAY_MS
  const pick = (list, k) => (list.length ? list[Math.floor(seed + k) % list.length] : null)
  const suggestions = [...new Set([pick(favs, 0), pick(favs.length > 1 ? favs : rest, 1), pick(rest, 2)].filter(Boolean))].slice(0, 2)

  // Things to do ahead
  const reminders = []
  const nowMin = t.getHours() * 60 + t.getMinutes()
  if (tonight?.recipe && tonight.notes.slowCooker && tonight.notes.minutes >= 120) {
    const start = DINNER_AT_MIN - tonight.notes.minutes
    if (nowMin < start + 30) reminders.push({ when: 'today', text: `Start the slow cooker by ${clockOf(Math.max(start, 6 * 60))}`, urgent: nowMin >= start - 90, at: start })
  }
  if (tomorrow?.recipe && tomorrow.notes.ahead.length && t.getHours() >= 14) {
    const what = tomorrow.notes.ahead.includes('thaw') ? 'Thaw' : tomorrow.notes.ahead.includes('marinate') ? 'Marinate' : 'Prep'
    reminders.push({ when: 'tonight', text: `${what} for tomorrow's ${tomorrow.name}`, urgent: t.getHours() >= 18 })
  }
  if (tomorrow?.recipe && tomorrow.notes.slowCooker && tomorrow.notes.minutes >= 240 && t.getHours() >= 18) {
    reminders.push({ when: 'tomorrow', text: `Tomorrow's ${tomorrow.name} is a slow-cooker day`, urgent: false })
  }
  return { tonight, tomorrow, busy, busyWith: evening[0] || null, openAfternoon, suggestions, reminders }
}

// ── Same person, two places at once ──
export function conflicts(events, t = now()) {
  const todayStr = dateParts(t), until = addDays(todayStr, 7)
  const out = []
  const timed = events.filter(e => e.time && e.person && e.date <= until)
  for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length; j++) {
    const a = timed[i], b = timed[j]
    if (a.date !== b.date || a.person !== b.person || a.key === b.key) continue
    const aEnd = a.endTime ? timeToMinutes(a.endTime) : timeToMinutes(a.time) + 60
    if (timeToMinutes(b.time) < aEnd) out.push({ a, b })
  }
  return out
}

// ── Special days: birthdays, holidays, the start of a season ──
const SEASON_STARTS = [[2, 20, 'First day of spring'], [5, 21, 'First day of summer'], [8, 22, 'First day of fall'], [11, 21, 'First day of winter']]
export function occasionOf(events, t = now()) {
  const todayStr = dateParts(t)
  const bdays = events.filter(e => e.date === todayStr && e.kind === 'birthday')
  if (bdays.length) {
    const names = [...new Set(bdays.map(e => e.person).filter(Boolean))]
    return { kind: 'birthday', text: names.length ? `Happy Birthday, ${names.join(' & ')}!` : 'Happy Birthday!', short: 'Happy Birthday!' }
  }
  const m = t.getMonth(), d = t.getDate()
  if (m === 11 && d === 25) return { kind: 'holiday', text: 'Merry Christmas!', short: 'Merry Christmas!' }
  if (m === 11 && d === 24) return { kind: 'holiday', text: "It's Christmas Eve", short: "It's Christmas Eve" }
  if (m === 0 && d === 1) return { kind: 'holiday', text: 'Happy New Year!', short: 'Happy New Year!' }
  if (m === 9 && d === 31) return { kind: 'holiday', text: 'Happy Halloween!', short: 'Happy Halloween!' }
  const hol = getNextUSHolidays(3).find(h => dateParts(h.date) === todayStr)
  if (hol) return { kind: 'holiday', text: `Happy ${hol.name}`, short: hol.name }
  const s = SEASON_STARTS.find(([mm, dd]) => mm === m && dd === d)
  if (s) return { kind: 'season', text: s[2], short: s[2] }
  return null
}

// ── The whole picture ─────────────────────────────────────────────────
export function deriveContext(data, weather = [], t = now()) {
  data = data || {}
  const todayStr = dateParts(t), tomorrowStr = addDays(todayStr, 1)
  const tc = timeContext(t)
  const events = flattenEvents(data.calDays, t)
  const todays = events.filter(e => e.date === todayStr)
  const remaining = todays.filter(e => !isOver(e, t))
  const remainingTimed = remaining.filter(e => e.time)
  const tomorrow = events.filter(e => e.date === tomorrowStr)
  const tournaments = tournamentInfo(data, t)
  const dinner = dinnerInfo(data, events, t)
  const occasion = occasionOf(events, t)
  const forecast = Object.fromEntries((weather || []).filter(w => w.date).map(w => [w.date, w]))
  const plans = Object.fromEntries((data.plans || []).filter(p => p.plan).map(p => [p.date, p.plan]))
  const clashes = conflicts(events, t)

  // The next Sunday (today if it's Sunday) and whether it's open
  const sunOffset = (7 - t.getDay()) % 7
  const sunday = addDays(todayStr, sunOffset)
  // Open: a long stretch free (practices and the like count as busy; see
  // family/freeTime.js, which the Outings tab uses too) and nothing planned
  const sundayOpen = isOpenDay(events, sunday) && !plans[sunday]

  // ── The tournament to talk about right now ──
  const tourney = tournaments.find(x => x.today && x.state !== 'after')
    || tournaments.find(x => x.dayIn === 1)
    || null

  // ── Headline for the Today panel ──
  const next = remainingTimed.find(e => !hasStarted(e, t)) || null
  const nowOn = remainingTimed.find(e => hasStarted(e, t)) || null
  const nextIn = next ? startsAt(next) - t : Infinity
  let headline
  if (tourney?.today && tourney.state === 'before') {
    headline = { text: tourney.leave ? `Tournament day — leave by ${tourney.leave.time}` : 'Tournament day', tone: 'major', icon: 'medal' }
  } else if (tourney?.today && tourney.state === 'during') {
    headline = { text: 'Wrestling tournament today', tone: 'major', icon: 'medal' }
  } else if (tournaments.some(x => x.today && x.state === 'after') && !next) {
    headline = { text: 'Tournament day complete', tone: 'major', icon: 'medal' }
  } else if (nowOn && nowOn.major) {
    headline = { text: `${nowOn.title} is on now`, tone: 'major', person: nowOn.person }
  } else if (next && nextIn < 3 * 3600e3) {
    headline = { text: `${cap(next.title)} ${inWords(nextIn)}`, tone: next.major ? 'major' : 'routine', event: next }
  } else if (tourney && tourney.dayIn === 1 && tc.hour >= 12) {
    headline = { text: tourney.leave ? `Tournament tomorrow — leave by ${tourney.leave.time}` : 'Tournament tomorrow', tone: 'major', icon: 'medal' }
  } else if (remainingTimed.length >= 3 && tc.part !== 'evening') {
    headline = { text: `A busy ${tc.part === 'afternoon' ? 'afternoon' : 'day'} — ${numWord(remainingTimed.length)} events remaining`, tone: 'normal' }
  } else if (next) {
    headline = { text: `${cap(next.title)} at ${shortTime(next.time)}`, tone: next.major ? 'major' : 'routine', event: next }
  } else if (tc.part === 'evening' || tc.part === 'night') {
    headline = tomorrow.filter(e => !e.routine).length === 0 && tomorrow.filter(e => e.time).length === 0
      ? { text: 'A quiet evening ahead — and tomorrow is wide open', tone: 'calm' }
      : { text: 'A quiet evening ahead', tone: 'calm' }
  } else {
    headline = { text: todays.length ? 'Nothing else on the calendar today' : 'Today is wide open', tone: 'calm' }
  }

  // ── Countdowns worth knowing (the next couple of big things) ──
  const significantAhead = events.filter(e => e.date > todayStr && e.major)
  const seenKey = new Set()
  const countdowns = significantAhead.filter(e => {
    if (seenKey.has(e.key) || daysBetween(todayStr, e.date) > 21) return false
    seenKey.add(e.key); return true
  }).slice(0, 2).map(e => ({ text: countdownText(e, todayStr), event: e }))

  // ── Opportunities: nice-to-haves, never obligations ──
  const opportunities = []
  const goodOutdoor = w => w && /sunny|clear|fair/i.test(w.condition || '') && !/rain|snow|shower/i.test(w.condition || '') && (w.high ?? 0) >= (t.getMonth() >= 10 || t.getMonth() <= 1 ? 35 : 55)
  if (sundayOpen && sunOffset <= 5) {
    const w = forecast[sunday]
    opportunities.push({ id: 'sunday', text: goodOutdoor(w) ? `Sunday looks open — and ${shortSky(w)}` : sunOffset === 0 ? 'Today looks open — a good day for an adventure' : 'Sunday is wide open', short: sunOffset === 0 ? 'A good day for an adventure' : 'Sunday is wide open', link: { tab: 'outings', intent: 'plan-sunday' }, weight: tc.isFriday || tc.isSaturday ? 3 : 1 })
  }
  const eveningFree = !events.some(e => e.date === todayStr && e.time && timeToMinutes(e.time) >= 16 * 60 && !isOver(e, t))
  const watch = (data.watch || []).filter(w => !w.status || /want|watching/i.test(w.status)).length
  if (eveningFree && tc.hour >= 15 && tc.hour < 21) {
    opportunities.push({ id: 'movie', text: watch ? `A good evening for a family movie — ${numWord(watch)} on the watch list` : 'A good evening for a family movie', short: 'Movie night?', link: { tab: 'unwind', intent: 'watch' }, weight: tc.isFriday || tc.isSaturday ? 3 : 2 })
  }
  // The next evening (after tonight) with nothing on it
  for (let k = 1; k <= 6; k++) {
    const ds = addDays(todayStr, k)
    if (!events.some(e => e.date === ds && e.time && timeToMinutes(e.time) >= 16 * 60)) {
      opportunities.push({ id: 'free-evening', text: `${k === 1 ? 'Tomorrow' : weekday(ds)} evening looks free`, short: `${k === 1 ? 'Tomorrow' : weekday(ds)} evening looks free`, weight: 1 })
      break
    }
  }
  // A weekend with nothing on it
  const nextSat = addDays(todayStr, (6 - t.getDay() + 7) % 7 || 7)
  if (![nextSat, addDays(nextSat, 1)].some(ds => events.some(e => e.date === ds && e.time)) && daysBetween(todayStr, nextSat) <= 6) {
    opportunities.push({ id: 'weekend', text: 'This weekend looks wide open', short: 'Weekend looks wide open', link: { tab: 'outings' }, weight: tc.isFriday ? 3 : 1 })
  }
  // Clear skies at the weekend
  for (const ds of [nextSat, addDays(nextSat, 1)]) {
    if (goodOutdoor(forecast[ds]) && !events.some(e => e.date === ds && e.kind === 'tournament')) {
      opportunities.push({ id: `outdoor-${ds}`, text: `${shortSky(forecast[ds], true)} ${weekday(ds)} — consider an outing`, short: `${shortSky(forecast[ds], true)} ${weekday(ds)}`, link: { tab: 'outings' }, weight: 1 })
      break
    }
  }
  // Errands that could ride along with a trip
  for (const e of events.filter(x => RE.errand.test(x.title) && daysBetween(todayStr, x.date) <= 6)) {
    const trip = events.find(x => x.date === e.date && x !== e && (x.kind === 'tournament' || x.kind === 'trip' || x.location))
    if (trip) { opportunities.push({ id: `errand-${e.date}`, text: `${cap(e.title)} — on the way to ${trip.kind === 'tournament' ? 'the tournament' : trip.title}?`, short: `Combine ${e.title} with the trip`, event: e, weight: 1 }); break }
  }
  opportunities.sort((a, b) => b.weight - a.weight)

  // ── Needs attention (up to three, most urgent first) ──
  const attention = []
  const chores = (data.chores || []).filter(c => !c.done && c.name)
  const due = c => String(c.dueDate || '').slice(0, 10)
  // Repeating and seasonal jobs keep their old date, so only a one-off task
  // with a date of its own can be overdue
  const overdue = chores.filter(c => !c.frequency && !c.season && due(c) && due(c) < todayStr)
  const dueToday = chores.filter(c => due(c) === todayStr && !isDoneNow(c, t))
  if (overdue.length) attention.push({ id: 'overdue', icon: 'alert', text: overdue.length === 1 ? `${overdue[0].name} is overdue` : `${cap(numWord(overdue.length))} overdue tasks`, sub: overdue.length > 1 ? overdue.slice(0, 3).map(c => c.name).join(', ') : '', urgency: 48, link: { tab: 'unwind' } })
  if (dueToday.length) {
    const busyDay = remainingTimed.length >= 2
    attention.push({ id: 'due-today', icon: 'check', text: dueToday.length === 1 ? `${dueToday[0].name} — due today` : `${cap(numWord(dueToday.length))} tasks due today`, sub: busyDay ? 'A busy day — fit it in early' : '', urgency: tc.part === 'evening' ? 62 : 50, link: { tab: 'unwind' } })
  }
  // Tasks that land on a busy day later this week
  for (const c of chores.filter(c => due(c) > todayStr && daysBetween(todayStr, due(c)) <= 3)) {
    const big = events.find(e => e.date === due(c) && (e.kind === 'tournament' || e.kind === 'trip'))
    if (big) { attention.push({ id: `busy-${c.id}`, icon: 'calendar', text: `${c.name} is due ${weekday(due(c))}`, sub: `That's ${big.kind === 'tournament' ? 'a tournament day' : 'a travel day'} — maybe do it sooner`, urgency: 45, link: { tab: 'unwind' } }); break }
  }
  for (const x of tournaments.filter(x => x.dayIn <= 2 && x.state === 'before')) {
    if (x.prep && x.prep.done < x.prep.total) attention.push({ id: `pack-${x.t.key}`, icon: 'backpack', text: `${x.name}: packed ${x.prep.done} of ${x.prep.total}`, sub: x.dayIn === 0 ? 'Today' : x.dayIn === 1 ? 'Tomorrow' : weekday(x.t.date), urgency: x.dayIn === 0 ? 92 : x.dayIn === 1 ? 80 : 58, link: { tab: 'wrestling', intent: `prep:${x.t.key}` } })
  }
  for (const x of tournaments.filter(x => x.dayIn >= 0 && x.dayIn <= 6 && x.state === 'before' && !x.leave)) {
    attention.push({ id: `leave-${x.t.key}`, icon: 'car', text: `When to leave for the ${x.name}?`, sub: `${cap(whenWords(x.t.date, todayStr))} — add a leave time or drive`, urgency: x.dayIn <= 1 ? 75 : 48, link: { tab: 'wrestling', intent: `prep:${x.t.key}` } })
  }
  for (const r of dinner.reminders) {
    attention.push({ id: `dinner-${r.text}`, icon: 'utensils', text: r.text, sub: r.when === 'tonight' ? 'For tomorrow' : '', urgency: r.urgent ? 85 : 55, link: { tab: 'recipes', intent: r.when === 'today' && dinner.tonight?.mealId ? `open:${dinner.tonight.mealId}` : dinner.tomorrow?.mealId ? `open:${dinner.tomorrow.mealId}` : 'week' } })
  }
  // Recipes + the grocery list: the main things a planned dinner needs,
  // as "worth checking" — the hub can't know what's in the pantry, so it
  // never says anything's missing. Anything already on the grocery list
  // is called out as covered. Tonight's before 2 PM (time to shop),
  // tomorrow's after.
  const shopFor = tc.hour < 14 ? dinner.tonight : dinner.tomorrow
  if (shopFor?.recipe && !shopFor.eatingOut) {
    const names = [...recipeIngredients(shopFor.recipe, recipeText(shopFor.recipe))].filter(n => !STAPLES.test(n))
    const main = String(shopFor.recipe.ingredient || '').toLowerCase()
    names.sort((a, b) => (main.includes(b.toLowerCase()) - main.includes(a.toLowerCase())))
    const list = (data.grocery || []).map(g => g.toLowerCase())
    const onList = names.filter(n => list.some(g => g.includes(n.toLowerCase()) || n.toLowerCase().includes(g)))
    const check = names.filter(n => !onList.includes(n)).slice(0, 4)
    if (check.length) attention.push({ id: 'check-ingredients', icon: 'basket', text: `For ${tc.hour < 14 ? "tonight's" : "tomorrow's"} ${shopFor.name}: check for ${check.map(n => n.toLowerCase()).join(', ')}`, sub: onList.length ? `Already on the grocery list: ${onList.slice(0, 3).map(n => n.toLowerCase()).join(', ')}` : 'Add anything you need to the grocery list', urgency: tc.hour < 14 ? 44 : 40, link: { tab: 'unwind', intent: 'add-grocery' }, soft: true })
  }
  // Bins: the fixed weekly schedule (family/collection.js) first; a
  // garbage event on the calendar only when the schedule has nothing to
  // say today, so the same night is never reminded twice
  const collection = collectionNow(t)
  const garbage = !collection && events.find(e => RE.garbage.test(e.summary) && (e.date === todayStr ? tc.hour < 20 : e.date === tomorrowStr && tc.hour >= 15))
  // Collection day is informational: below everything with something to do
  if (collection) attention.push({ id: 'garbage', icon: 'house', text: collection.text, sub: '', urgency: collection.phase === 'today' ? 25 : tc.part === 'evening' || tc.part === 'night' ? 78 : 60 })
  else if (garbage) attention.push({ id: 'garbage', icon: 'house', text: garbage.date === todayStr ? 'Bins to the curb today' : 'Bins to the curb tonight', sub: '', urgency: tc.part === 'evening' ? 78 : 60, event: garbage })
  const bseen = new Set()
  for (const e of events.filter(e => e.kind === 'birthday' && e.date > todayStr && daysBetween(todayStr, e.date) <= 10)) {
    if (bseen.has(e.key)) continue
    bseen.add(e.key)
    const n = daysBetween(todayStr, e.date)
    const ideas = e.person && data.wishlists ? data.wishlists[e.person] : 0
    attention.push({ id: `bday-${e.key}`, icon: 'gift', text: `${e.person ? `${e.person}'s birthday` : cap(e.title)} ${n === 1 ? 'is tomorrow' : `in ${numWord(n)} days`}`, sub: ideas ? `${cap(numWord(ideas))} idea${ideas === 1 ? '' : 's'} on the wishlist` : '', urgency: 30 + (10 - n) * 4, link: { tab: 'wishlists' } })
  }
  const trip = events.find(e => e.kind === 'trip' && e.date > todayStr && daysBetween(todayStr, e.date) <= 5)
  if (trip) attention.push({ id: `trip-${trip.key}`, icon: 'car', text: `${cap(trip.title)} ${whenWords(trip.date, todayStr) === 'tomorrow' ? 'tomorrow' : inWords(startsAt(trip) - t)}`, sub: 'Time to start getting ready', urgency: 40, event: trip })
  for (const { a, b } of clashes.slice(0, 1)) {
    attention.push({ id: `clash-${a.key}-${b.key}`, icon: 'alert', text: `${a.person} has two things ${whenWords(a.date, todayStr)}`, sub: `${a.title} ${shortTime(a.time)} · ${b.title} ${shortTime(b.time)}`, urgency: a.date === todayStr ? 72 : 52, event: a })
  }
  attention.sort((x, y) => y.urgency - x.urgency)

  // ── Coming up: the significant things, not the routine ones ──
  const comingUp = []
  const cseen = new Set()
  for (const e of events) {
    if (e.date <= todayStr || e.routine || cseen.has(e.key)) continue
    cseen.add(e.key)
    comingUp.push({ date: e.date, time: e.time, title: e.title, person: e.person, kind: e.kind, event: e })
  }
  for (const [date, plan] of Object.entries(plans)) {
    if (date > todayStr && daysBetween(todayStr, date) <= 30) comingUp.push({ date, title: plan, kind: 'plan', link: { tab: 'outings' } })
  }
  for (const h of getNextUSHolidays(4)) {
    const ds = dateParts(h.date)
    if (ds > todayStr && daysBetween(todayStr, ds) <= 45 && !comingUp.some(c => c.date === ds && c.title === h.name)) comingUp.push({ date: ds, title: h.name, kind: 'holiday' })
  }
  comingUp.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.major ? 0 : 1)))

  // ── Time-of-day focus for the Today panel ──
  const focus = []
  const w = forecast[todayStr]
  if (tc.part === 'early' && w) focus.push({ id: 'weather', icon: 'sun', text: `${w.condition}${w.high != null ? `, high ${w.high}°` : ''}${w.low != null ? ` · low ${w.low}°` : ''}` })
  if (tc.part === 'morning' || tc.part === 'early') {
    if (dinner.reminders[0]) focus.push({ id: 'dinner-prep', icon: 'utensils', text: dinner.reminders[0].text })
    if (dueToday.length) focus.push({ id: 'tasks', icon: 'check', text: dueToday.length === 1 ? `${dueToday[0].name} is due today` : `${cap(numWord(dueToday.length))} tasks due today`, link: { tab: 'unwind' } })
  }
  if (tc.part === 'afternoon') {
    const after = remainingTimed.filter(e => timeToMinutes(e.time) >= 14 * 60 && timeToMinutes(e.time) <= 19 * 60)
    if (after.length) focus.push({ id: 'after-school', icon: 'clock', text: `After school: ${after.slice(0, 2).map(e => `${e.person ? `${e.person} ` : ''}${e.title.toLowerCase()} ${shortTime(e.time)}`).join(' · ')}` })
    if (dinner.tonight) focus.push({ id: 'dinner', icon: 'utensils', text: dinner.tonight.eatingOut ? 'Dinner: eating out tonight' : `Tonight: ${dinner.tonight.name}` })
  }
  if (tc.part === 'evening' || tc.part === 'night') {
    const tm = tomorrow.filter(e => e.time || !e.routine)
    focus.push({ id: 'tomorrow', icon: 'calendar', text: tm.length ? `Tomorrow: ${tm.slice(0, 2).map(e => `${e.title}${e.time ? ` ${shortTime(e.time)}` : ''}`).join(' · ')}${tm.length > 2 ? ` +${tm.length - 2}` : ''}` : 'Tomorrow is wide open', action: 'tomorrow' })
  }
  if (tc.isFriday && tc.hour >= 12) {
    const sat = addDays(todayStr, 1), sun = addDays(todayStr, 2)
    const summary = ds => { const big = events.find(e => e.date === ds && !e.routine); return big ? big.title : events.some(e => e.date === ds && e.time) ? 'a few things' : 'open' }
    focus.push({ id: 'weekend', icon: 'calendar', text: `This weekend: Sat — ${summary(sat)} · Sun — ${plans[sun] || summary(sun)}` })
  }
  if (tc.isSunday) {
    const week = events.filter(e => e.date > todayStr && daysBetween(todayStr, e.date) <= 6 && !e.routine)
    const tCount = week.filter(e => e.kind === 'tournament').length
    if (week.length) focus.push({ id: 'week', icon: 'calendar', text: `This week: ${tCount ? `${numWord(tCount)} tournament${tCount > 1 ? 's' : ''}${week.length > tCount ? ', ' : ''}` : ''}${week.filter(e => e.kind !== 'tournament').slice(0, 2).map(e => `${e.title} ${weekday(e.date).slice(0, 3)}`).join(', ')}` })
    if (plans[todayStr]) focus.push({ id: 'adventure', icon: 'mountain', text: `Today's adventure: ${plans[todayStr]}`, link: { tab: 'outings' } })
  }
  // One opportunity, gently, when the day has room for it
  const opp = opportunities.find(o => o.id !== 'free-evening' || tc.part === 'evening')
  if (opp && focus.length < 3 && !(tourney?.today)) focus.push({ id: `opp-${opp.id}`, icon: 'sparkle', text: opp.text, link: opp.link, soft: true })

  return {
    t, todayStr, tomorrowStr, tc, events, todays, remaining, tomorrow, next, tourney, tournaments,
    dinner, occasion, headline, countdowns, opportunities, attention, comingUp, focus, forecast,
    plans, sunday, sundayOpen, clashes, collection,
  }
}

function countdownText(e, todayStr) {
  const n = daysBetween(todayStr, e.date)
  const what = e.kind === 'birthday' && e.person ? `${e.person}'s birthday`
    : e.kind === 'trip' ? cap(e.title)
    : e.person ? `${e.person}'s ${e.title.toLowerCase()}`
    : cap(e.title)
  return n === 1 ? `${what} tomorrow` : `${what} in ${numWord(n)} days`
}
function shortSky(w, capital = false) {
  const c = String(w?.condition || '').toLowerCase()
  const s = /clear/.test(c) ? 'clear skies' : /mostly sunny|partly/.test(c) ? 'mostly sunny' : 'sunny'
  return capital ? cap(s) : s
}

// ── Lines for the screensaver: short, across-the-room ────────────────
// Up to three, most important first. Time-sensitive ones stay put; the
// last slot can rotate slowly (every few minutes) among nice-to-knows.
export function saverMessages(ctx, bandEvents = []) {
  const { t, tc, todayStr, tourney, dinner, attention, comingUp, opportunities, occasion, next } = ctx
  const fixed = [], rotating = []
  const inBand = new Set(bandEvents.map(e => `${e.title}|${e.date}`.toLowerCase()))
  if (occasion) fixed.push({ id: 'occasion', text: occasion.short, tone: 'occasion' })
  // The bins, on collection night and all of collection day (stands in for
  // the Needs Attention item)
  const bins = ctx.collection && (ctx.collection.phase === 'today' || tc.hour >= 17)
  if (bins) fixed.push({ id: 'collection', text: ctx.collection.text, tone: 'attention' })
  const doneToday = ctx.tournaments.find(x => x.today && x.state === 'after')
  if (doneToday && !tourney?.today) fixed.push({ id: 'tourney-done', tone: 'major', text: 'Tournament day complete' })
  if (tourney) {
    const x = tourney
    if (x.today && x.state === 'before') fixed.push({ id: 'tourney', tone: 'major', text: x.name, sub: [x.leave && `Leave by ${x.leave.time}`, x.prep && `Packing ${x.prep.done} of ${x.prep.total}`].filter(Boolean).join(' · ') })
    else if (x.today && x.state === 'during') fixed.push({ id: 'tourney', tone: 'major', text: 'Wrestling tournament today' })
    else if (x.dayIn === 1 && tc.hour >= 12) fixed.push({ id: 'tourney', tone: 'major', text: x.leave ? `Tournament tomorrow — leave by ${x.leave.time}` : 'Tournament tomorrow', sub: x.prep ? `Packing ${x.prep.done} of ${x.prep.total}` : '' })
  }
  if (next && startsAt(next) - t < 75 * 60e3 && !tourney?.today) fixed.push({ id: 'next', tone: 'soon', text: `${cap(next.title)} at ${shortTime(next.time)}` })
  for (const a of attention.filter(a => a.urgency >= 60 && !(bins && a.id === 'garbage') && !a.id.startsWith('pack-') && !a.id.startsWith('leave-')).slice(0, 2)) fixed.push({ id: a.id, text: a.text, tone: 'attention' })
  // Dinner: tonight, or tomorrow's in the evening; "undecided" only in the late afternoon
  if (tc.hour >= 19.5 && dinner.tomorrow) rotating.push({ id: 'dinner', text: dinner.tomorrow.eatingOut ? 'Tomorrow: eating out' : `Tomorrow: ${dinner.tomorrow.name}`, tone: 'dinner', stable: true })
  else if (dinner.tonight && tc.hour < 20.5) rotating.push({ id: 'dinner', text: dinner.tonight.eatingOut ? 'Dinner: eating out' : `Tonight: ${dinner.tonight.name}`, tone: 'dinner', stable: true })
  else if (!dinner.tonight && tc.hour >= 14 && tc.hour < 18.5) rotating.push({ id: 'dinner', text: 'Dinner undecided', tone: 'dinner', stable: true })
  for (const c of comingUp.filter(c => c.kind !== 'holiday' && !inBand.has(`${c.title}|${c.date}`.toLowerCase())).slice(0, 2)) {
    rotating.push({ id: `up-${c.date}-${c.title}`, text: c.kind === 'tournament' ? `Tournament ${whenWords(c.date, todayStr)}` : `${cap(c.title)} ${whenWords(c.date, todayStr)}`, tone: 'upcoming' })
  }
  for (const o of opportunities.slice(0, 2)) rotating.push({ id: `opp-${o.id}`, text: o.short || o.text, tone: 'opportunity' })
  if (tc.isSunday && tc.hour < 16 && ctx.sundayOpen) rotating.push({ id: 'adventure', text: 'A good afternoon for an adventure', tone: 'opportunity' })
  // Fill up to three: everything fixed, the dinner line, then one rotating
  const out = fixed.slice(0, 3)
  const stable = rotating.filter(r => r.stable)
  const loose = rotating.filter(r => !r.stable && !out.some(o => o.id === r.id))
  for (const r of stable) if (out.length < 3) out.push(r)
  if (out.length < 3 && loose.length) out.push(loose[Math.floor(t.getTime() / (4 * 60e3)) % loose.length])
  return out
}
