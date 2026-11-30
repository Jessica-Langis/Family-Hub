// ── Wrestling season helpers ─────────────────────────────────────────
// Tournaments come straight from the family Google Calendar — nobody
// enters dates twice. The hub only stores what the calendar doesn't have
// (weigh-in, leave-by, drive time, duties, packing), in the Wrestling
// sheet tab, keyed to the calendar event.
import { classifyEvent, evSummary, byDateThenTime, timeToMinutes, getDayDiff } from './calendar'

export const KIDS    = ['Tori', 'Nova']
export const PARENTS = ['Mom', 'Dad']

// What a new packing list starts with ("Add the usual list")
export const PACKING_STARTER = [
  'Singlet', 'Headgear', 'Wrestling shoes', 'Warm-ups',
  'Water bottle', 'Snacks', 'Towel', 'Change of clothes',
]

// Leave this long before weigh-in on top of the drive (parking, check-in)
const LEAVE_BUFFER_MIN = 15

// ── Which calendar events are tournaments ──
// Anything with "wrestling" in the title except practice, plus the usual
// competition words ("Districts", "Regional Qualifier", "Invitational")
// as long as the title doesn't name another sport or activity — so
// "Nova - Basketball Tournament" and "Swim meet" stay off the board.
const WRESTLING_RE = /\bwrestl/i
const EVENT_RE     = /\b(?:tournaments?|tourney|invitationals?|meets?|duals?|districts?|sub-?regionals?|regionals?|qualifiers?|mat classic|championships?)\b/i
const OTHER_RE     = /\b(?:basketball|soccer|volleyball|football|baseball|softball|swim\w*|track|golf|tennis|piano|recital|band|choir|chess|robotics)\b/i
const SKIP_RE      = /\bpractice\b|^\s*(?:pick[\s-]*up|drop[\s-]*off|drive|take|bring|get)\b/i

export function isTournament(summary) {
  const s = String(summary || '')
  if (SKIP_RE.test(s)) return false
  if (WRESTLING_RE.test(s)) return true
  return EVENT_RE.test(s) && !OTHER_RE.test(s)
}

// Calendar days (the script's `upcoming` feed) → tournaments, soonest
// first. A multi-day event comes back once per day with the same id, so
// it's merged into one entry with an end date.
export function collectTournaments(calDays) {
  const byKey = new Map()
  for (const day of calDays || []) {
    for (const ev of day.events || []) {
      const summary = evSummary(ev)
      if (!isTournament(summary)) continue
      const key = (typeof ev === 'object' && ev.id) || `${day.date}|${summary}`
      const seen = byKey.get(key)
      if (seen) { seen.endDate = day.date; continue }
      const { person, title } = classifyEvent(summary)
      const timed = typeof ev === 'object' && ev.isAllDay === false
      byKey.set(key, {
        key,
        date: day.date,
        endDate: day.date,
        summary,
        title,
        person: KIDS.includes(person) ? person : null,
        time: timed ? ev.startTime || null : null,
        endTime: timed ? ev.endTime || null : null,
        location: (typeof ev === 'object' && ev.location) || '',
      })
    }
  }
  return [...byKey.values()].sort(byDateThenTime)
}

// The saved hub details for a tournament. Matched by calendar event id,
// or by date + title for details saved before the script sent ids.
export function findDetails(rows, t) {
  if (!t) return null
  return rows.find(r => r.key === t.key)
    || rows.find(r => r.date === t.date && r.title === t.summary)
    || null
}

// Who's wrestling: what was picked on the board, else the kid named in
// the calendar title, else both
export function kidsFor(t, d) {
  const picked = splitList(d?.kids, ',').filter(k => KIDS.includes(k))
  if (picked.length) return picked
  return t?.person ? [t.person] : KIDS
}

export const splitList = (s, sep) => String(s || '').split(sep).map(x => x.trim()).filter(Boolean)
export const packedFor = (d, kid) => splitList(d?.[`packed${kid}`], '|')

// "07:30" (as stored) → "7:30 AM"
export function clock(hhmm) {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})/)
  if (!m) return ''
  const h = +m[1]
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`
}
const toMinutes = hhmm => {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})/)
  return m ? +m[1] * 60 + +m[2] : -1
}
const fromMinutes = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

// When to leave: the time someone set, or — with a drive time — worked out
// from weigh-in (or the calendar start) minus the drive and a 15 min
// cushion, flagged as an estimate.
export function leaveBy(t, d) {
  if (d?.depart) return { time: clock(d.depart), estimated: false }
  const drive = parseInt(d?.drive, 10)
  if (!drive) return null
  const arrive = d?.weighIn ? toMinutes(d.weighIn) : timeToMinutes(t?.time)
  const leave = arrive - drive - LEAVE_BUFFER_MIN
  if (arrive < 0 || leave < 0) return null
  return { time: clock(fromMinutes(leave)), estimated: true }
}

// The tournament At a Glance should call out: today's, or tomorrow's
// from 5 PM on so the night before shows when to leave.
export function tournamentForGlance(list, now = new Date()) {
  const today = list.find(t => getDayDiff(t.date) <= 0 && getDayDiff(t.endDate) >= 0)
  if (today) return { t: today, when: 'Today' }
  if (now.getHours() < 17) return null
  const tomorrow = list.find(t => getDayDiff(t.date) === 1)
  return tomorrow ? { t: tomorrow, when: 'Tomorrow' } : null
}

// Google Maps directions to a place (opens the app on a phone)
export const directionsUrl = place =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`
