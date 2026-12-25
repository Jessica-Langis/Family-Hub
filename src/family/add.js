import { mentionsPerson, parsePersonEvent, evSummary } from '../utils/calendar'

// ── What the Add button assumes ───────────────────────────────────────
// Pure rules, so they can be tested: which kind it opens on, how an
// event's title carries who it's for, and what's been entered before.

// A day picked on screen means an event; otherwise the screen decides
export function kindFor(route, { lastList = '', day = '' } = {}) {
  if (day || route === 'wrestling') return 'event'
  if (route === 'lists') return lastList === 'shopping' ? 'grocery' : 'todo'
  if (route === 'week' || route === 'recipes') return 'dinner'
  if (route === 'family') return 'note'
  return 'grocery'
}

// The calendar has no "who": the name goes in the title, the way the app
// already reads it ("Ava - Dentist", "Dentist (Ava & Mia)")
export function eventTitle(title, people = []) {
  const t = String(title || '').trim()
  const missing = people.filter(p => !mentionsPerson(t, p))
  if (!t || !missing.length) return t
  return people.length === 1 ? `${people[0]} - ${t}` : `${t} (${missing.join(' & ')})`
}

const toInput = t => {
  const m = String(t || '').match(/^(\d{1,2}):(\d{2})\s*([AP])M/i)
  return m ? `${String((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)).padStart(2, '0')}:${m[2]}` : ''
}

// Titles already on the calendar, each with the time and person it had
// the first time it comes up
export function pastEvents(calDays, people) {
  const seen = new Map()
  for (const day of calDays || []) {
    for (const ev of day.events || []) {
      const summary = evSummary(ev).trim()
      const who = people.find(p => parsePersonEvent(summary, p)) || ''
      const title = who ? parsePersonEvent(summary, who) : summary
      if (title && !seen.has(title.toLowerCase())) seen.set(title.toLowerCase(), { title, who, start: toInput(ev.startTime) })
    }
  }
  return [...seen.values()]
}

export const isMine = (ev, me) => !!me && (ev.person === me || mentionsPerson(ev.title, me))
