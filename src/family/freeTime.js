import { dateParts, timeToMinutes, getNextUSHolidays, DAY_NAMES } from '../utils/calendar'

// ── Free time: when could the family actually go do something? ─────────
// Reads the calendar (events from flattenEvents in family/context.js) and
// finds the stretches of a day that are open for an outing. Shared by the
// Outings tab and At a Glance, so both agree on what "open" means.
//
// A day's recreational hours are evenings on school/work days and most of
// the day on weekends, holidays and school breaks. Every timed event
// (practices included) takes its own time plus a buffer either side for
// getting there and back. An all-day trip, tournament, family day or
// outing takes the whole day. What's left, in pieces long enough to be
// worth it, is free.
export const FREE_TIME = {
  weekdayStart: 16 * 60, // school and work days: from 4 PM
  weekendStart: 9 * 60,  // weekends, holidays, school breaks: from 9 AM
  end: 20 * 60,          // home by 8 PM
  minWindow: 90,         // shorter than this isn't an outing
  buffer: 30,            // around every timed event, for travel
  openDay: 6 * 60,       // "open day": at least this long free in one go
  // Federal holidays that are days off (Columbus Day usually isn't, here)
  daysOff: ["New Year's Day", 'Martin Luther King Jr. Day', "Presidents' Day", 'Memorial Day', 'Juneteenth',
    'Independence Day', 'Labor Day', 'Veterans Day', 'Thanksgiving', 'Christmas Day'],
}

// All-day calendar events that mean "no school": these days count as days off
const BREAK_RE = /\b(no school|(spring|winter|christmas|holiday|mid-?winter|thanksgiving|fall) break|teacher (work|in-?service)|in-?service day|school'?s out|non-?school day)\b/i
// All-day events that take the whole day (a birthday or "spirit day" doesn't)
const WHOLE_DAY = ['tournament', 'trip', 'outing', 'family', 'celebration']

const addDays = (ds, k) => { const [y, m, d] = ds.split('-').map(Number); return dateParts(new Date(y, m - 1, d + k)) }
const dow = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d).getDay() }

// 16:30 → "4:30 PM"; 9:00 → "9 AM"
export function clockText(min) {
  const h = Math.floor(min / 60) % 24, m = min % 60
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}
// "9 AM–8 PM", "4–8 PM"
export function rangeText(start, end) {
  const a = clockText(start), b = clockText(end)
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`
}
// 150 → "2½ hrs", 60 → "1 hr", 480 → "8 hrs"
export function hoursText(min) {
  const h = Math.floor(min / 60), half = min % 60 >= 30
  if (h === 0) return `${min} min`
  return `${h}${half ? '½' : ''} hr${h === 1 && !half ? '' : 's'}`
}

function holidayMap() {
  return Object.fromEntries(getNextUSHolidays(11)
    .filter(h => FREE_TIME.daysOff.includes(h.name))
    .map(h => [dateParts(h.date), h.name]))
}

// One day: what kind of day it is and its free windows.
//   from   minute of the day to start looking (now, for today); omit for
//          the whole day
// → { date, type: 'weekday'|'weekend'|'holiday'|'break', dayOff, holiday,
//     blockedBy, windows: [{ start, end, minutes }], longest }
export function freeDay(events, ds, { from, holidays = holidayMap() } = {}) {
  const evs = events.filter(e => e.date === ds)
  const brk = evs.find(e => !e.time && BREAK_RE.test(e.summary))
  const holiday = holidays[ds] || null
  const weekend = [0, 6].includes(dow(ds))
  const type = holiday ? 'holiday' : brk ? 'break' : weekend ? 'weekend' : 'weekday'
  const dayOff = type !== 'weekday'
  const base = { date: ds, type, dayOff, holiday: holiday || brk?.title || null }

  const whole = evs.find(e => !e.time && !e.routine && WHOLE_DAY.includes(e.kind))
  if (whole) return { ...base, blockedBy: whole.title, windows: [], longest: 0 }

  let start = dayOff ? FREE_TIME.weekendStart : FREE_TIME.weekdayStart
  const end = FREE_TIME.end
  if (from != null) start = Math.max(start, Math.ceil(from / 15) * 15)

  // Busy stretches: every timed event plus travel either side
  const busy = evs.filter(e => e.time).map(e => {
    const s = timeToMinutes(e.time)
    let f = e.endTime ? timeToMinutes(e.endTime) : s + 60
    if (f <= s) f = 24 * 60 // runs past midnight
    return [s - FREE_TIME.buffer, f + FREE_TIME.buffer]
  }).sort((a, b) => a[0] - b[0])

  const windows = []
  let cur = start
  for (const [s, f] of busy) {
    if (s > cur) windows.push([cur, Math.min(s, end)])
    cur = Math.max(cur, f)
    if (cur >= end) break
  }
  if (cur < end) windows.push([cur, end])
  const good = windows
    .map(([s, f]) => ({ start: s, end: f, minutes: f - s }))
    .filter(w => w.minutes >= FREE_TIME.minWindow)
  return { ...base, blockedBy: null, windows: good, longest: Math.max(0, ...good.map(w => w.minutes)) }
}

// Is this a day with a long stretch open (for "Sunday is open")?
export const isOpenDay = (events, ds) => freeDay(events, ds).longest >= FREE_TIME.openDay

// What a day is called in the strip: "Today", "Tomorrow", "Saturday",
// "Sat 12/20" further out
export function dayWord(ds, todayStr) {
  if (ds === todayStr) return 'Today'
  if (ds === addDays(todayStr, 1)) return 'Tomorrow'
  const [, m, d] = ds.split('-').map(Number)
  const name = DAY_NAMES[dow(ds)]
  return ds <= addDays(todayStr, 6) ? name : `${name.slice(0, 3)} ${m}/${d}`
}

// ── Opportunities: the few free windows worth offering ────────────────
// Right now (if it's open now), later today, the next free weekday
// evening, this weekend, the next holiday or school break, and the next
// fully open day. A day that already has an outing planned isn't offered
// (it's taken, happily). At most `max`, soonest first.
//   events   from flattenEvents
//   plans    { 'yyyy-MM-dd': 'Plan text' }
//   horizon  how many days of calendar there are to look through
// → [{ id, kind, date, label, start, end, minutes, when, holiday }]
export function findOpportunities(events, t, { plans = {}, horizon = 60, max = 4 } = {}) {
  const todayStr = dateParts(t)
  const nowMin = t.getHours() * 60 + t.getMinutes()
  const holidays = holidayMap()
  const picks = []
  const taken = new Set(Object.keys(plans).filter(d => plans[d]))
  const used = new Set()
  const add = (kind, day, w, label) => {
    if (!w || used.has(day.date) && kind !== 'later') return
    used.add(day.date)
    picks.push({
      id: `${kind}-${day.date}`, kind, date: day.date, label,
      start: w.start, end: w.end, minutes: w.minutes,
      when: rangeText(w.start, w.end), holiday: day.holiday,
    })
  }
  const best = day => day.windows.reduce((a, w) => (!a || w.minutes > a.minutes ? w : a), null)

  // Today
  if (!taken.has(todayStr)) {
    const today = freeDay(events, todayStr, { from: nowMin, holidays })
    const nowW = today.windows.find(w => w.start <= nowMin + 15)
    if (nowW) add('now', today, nowW, 'Right now')
    const later = today.windows.find(w => w !== nowW)
    if (later) add('later', today, later, 'Later today')
  }

  const days = []
  for (let i = 1; i < horizon; i++) {
    const ds = addDays(todayStr, i)
    if (!taken.has(ds)) days.push(freeDay(events, ds, { holidays }))
  }

  // This weekend (the next Saturday and Sunday)
  for (const day of days.filter(d => d.type === 'weekend' || [0, 6].includes(dow(d.date))).slice(0, 2)) {
    if (day.date > addDays(todayStr, 7)) break
    const w = best(day)
    if (w && w.minutes >= 3 * 60) add('weekend', day, w, dayWord(day.date, todayStr))
  }
  // The next free school-night evening this week
  const eve = days.find(d => d.type === 'weekday' && d.date <= addDays(todayStr, 6)
    && d.windows.some(w => w.end === FREE_TIME.end && w.start <= 17 * 60 && !used.has(d.date)))
  if (eve) add('evening', eve, eve.windows.find(w => w.end === FREE_TIME.end), `${dayWord(eve.date, todayStr).slice(0, 3).replace(/^Tom$/, 'Tomorrow')} evening`)
  // The next holiday or school break with time free
  const off = days.find(d => (d.type === 'holiday' || d.type === 'break') && best(d)?.minutes >= 3 * 60 && !used.has(d.date))
  if (off) add('holiday', off, best(off), `${dayWord(off.date, todayStr)} · ${off.holiday}`)
  // The next day open all day
  const open = days.find(d => d.dayOff && d.longest >= FREE_TIME.openDay && !used.has(d.date))
  // Labeled by its day; the hours under it (9 AM–8 PM · 11 hrs) say it's wide open
  if (open) add('open', open, best(open), dayWord(open.date, todayStr))

  return picks.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start)).slice(0, max)
}

// Free time on any day someone picks ("More dates")
export function opportunityFor(events, ds, t) {
  const todayStr = dateParts(t)
  const day = freeDay(events, ds, ds === todayStr ? { from: t.getHours() * 60 + t.getMinutes() } : {})
  const w = day.windows.reduce((a, x) => (!a || x.minutes > a.minutes ? x : a), null)
  return {
    id: `pick-${ds}`, kind: 'pick', date: ds, label: dayWord(ds, todayStr),
    start: w?.start ?? null, end: w?.end ?? null, minutes: w?.minutes ?? 0,
    when: w ? rangeText(w.start, w.end) : day.blockedBy ? `${day.blockedBy}` : 'Busy', holiday: day.holiday,
  }
}
