import { PACKING_LIBRARY, KID_SUGGESTIONS } from '../family/household'

// ── Packing suggestions for the Wrestling tab ─────────────────────────
// The list itself is the household's own (family/household.js). These are
// suggestions only: nothing is on a list until someone adds it.
export const FAMILY_LIBRARY = PACKING_LIBRARY
export { KID_SUGGESTIONS }

// The Family list's sections, in the order they're done
export const SECTIONS = ['Prep', 'Food', 'Pack', 'Meds', 'Kitchen', 'Lock up']
export const SECTION_HINT = {
  'Prep':    'Get ready the day before',
  'Food':    'Food, drinks and the cooler',
  'Pack':    'Clothes, toiletries, electronics, gear',
  'Meds':    'Medicine and first aid',
  'Kitchen': 'Cooking and dishes for the trailer',
  'Lock up': 'The house on the way out',
}

// Trip types a whole set can be added for
export const TRIPS = [
  { id: 'D', label: 'Day trip' },
  { id: 'H', label: 'Hotel trip' },
  { id: 'T', label: 'Trailer trip' },
]

// Items for one trip type, in section order
export const tripSet = id => FAMILY_LIBRARY.filter(s => s.trips.includes(id))

export const sectionOrder = s => {
  const i = SECTIONS.indexOf(s)
  return i === -1 ? SECTIONS.indexOf('Pack') : i
}

// "|" separates packed items in the sheet, so it can't be in a name
export const cleanItem = s => String(s || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()

// Narrow suggestions to what's typed: every word must appear
export function matches(item, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const hay = item.toLowerCase()
  return words.every(w => hay.includes(w))
}
