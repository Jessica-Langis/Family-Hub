// ── Color-coded name tag ───────────────────────────────────────────────
// Shows who a task belongs to in that person's color (--person-* in
// tokens.css), capitalized — "ava" in the sheet shows as "Ava". Names
// it doesn't recognize still get a tag, in the shared "other" color.
import { EVENT_PEOPLE } from '../../utils/calendar'

const known = key => EVENT_PEOPLE.some(p => p.toLowerCase() === key)

export function personKey(name) {
  const k = String(name || '').trim().toLowerCase()
  return known(k) ? k : 'other'
}

function displayName(name) {
  return String(name || '').trim().replace(/\b\w/g, c => c.toUpperCase())
}

export default function PersonTag({ name }) {
  if (!String(name || '').trim()) return null
  return (
    <span className="person-tag" data-person={personKey(name)}>{displayName(name)}</span>
  )
}
