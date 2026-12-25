// ── Who and where this household is ───────────────────────────────────
// The repository and the built site are public, so nothing about the
// family is written in the code. The signed-in app asks the script for it
// (?type=household), keeps a copy on the device, and fills in the lists
// below. They're changed in place, so a module that imported one sees the
// new contents; the app is redrawn when they change (HouseholdGate).
//
// Until a profile arrives: the two parent roles, no bin schedule, no home
// location, and a short general packing list.

const DEFAULT_PACKING = [
  ['Charge phones and tablets', 'Prep', 'DHT'],
  ['Cooler and ice', 'Food', 'DHT'],
  ['Snacks', 'Food', 'DHT'],
  ['Water bottles', 'Food', 'DHT'],
  ['Phones and chargers', 'Pack', 'DHT'],
  ['Blankets', 'Pack', 'DHT'],
  ['Pajamas', 'Pack', 'HT'],
  ['Toiletries', 'Pack', 'HT'],
  ['Towels', 'Pack', 'T'],
  ['First aid kit', 'Meds', 'DHT'],
  ['Plates and utensils', 'Kitchen', 'T'],
  ['Lock the doors', 'Lock up', 'DHT'],
]
const DEFAULT_KID_SUGGESTIONS = [
  'Wrestling bag', 'Singlet', 'Headgear', 'Wrestling shoes and socks', 'Warm-ups',
  'Water bottle', 'Snacks', 'Towel', 'Change of clothes', 'Headphones',
]
const DEFAULT_PARENTS = ['Mom', 'Dad']

export const PEOPLE = [...DEFAULT_PARENTS] // everyone, parents first
export const PARENTS = [...DEFAULT_PARENTS]
export const KIDS = []
// The weekly bin night (dow 0 = Sunday; null = no schedule)
export const COLLECTION = { dow: null, recyclingAnchor: '', binsOutHour: 17, binsInHour: 5 }
export const HOME = { lat: 0, lon: 0 }
export const PACKING_LIBRARY = []
export const KID_SUGGESTIONS = []
export const OUTING_STARTERS = []

// A newer answer that leaves something out is no reason to forget it: the
// Household tab may be missing or mistyped. To remove a setting on
// purpose, give it an empty value ({} or []), which does replace.
const OPTIONAL = ['collection', 'packing', 'kidSuggestions', 'outingStarters', 'location']
export function mergeProfile(kept, fresh) {
  if (!kept) return fresh
  const out = { ...fresh }
  for (const k of OPTIONAL) if (out[k] == null && kept[k] != null) out[k] = kept[k]
  // Names guessed from the wishlist tabs don't replace names that were set
  if (fresh.peopleFrom === 'tabs' && kept.peopleFrom !== 'tabs') {
    out.people = kept.people
    out.peopleFrom = kept.peopleFrom
  }
  return out
}

// What a person should be told is missing, or ''
export function profileGap(p) {
  if (!p) return 'Household details haven’t loaded, so names, bin night, packing and weather are general or missing.'
  const gaps = [
    p.peopleFrom === 'tabs' && 'names',
    p.packing == null && 'packing list',
    p.collection == null && 'bin night',
    p.location == null && 'home location',
  ].filter(Boolean)
  return gaps.length ? `Household setup is incomplete: ${gaps.join(', ')}.` : ''
}

const fill = (list, items) => { list.length = 0; list.push(...items) }
// A name ends up in a CSS selector and a sheet tab name
const SAFE_NAME = /^[\p{L}\p{N} '-]{1,24}$/u
const round2 = v => Math.round((Number(v) || 0) * 100) / 100

export function applyHousehold(profile) {
  const p = profile || {}
  const people = (Array.isArray(p.people) ? p.people : []).filter(x => x && SAFE_NAME.test(x.name || ''))
  const parents = people.filter(x => x.role === 'parent').map(x => x.name)
  const kids = people.filter(x => x.role !== 'parent').map(x => x.name)
  fill(PARENTS, parents.length ? parents : DEFAULT_PARENTS)
  fill(KIDS, kids)
  fill(PEOPLE, [...PARENTS, ...KIDS])

  const c = p.collection || {}
  Object.assign(COLLECTION, {
    dow: Number.isInteger(c.dow) && c.recyclingAnchor ? c.dow : null,
    recyclingAnchor: c.recyclingAnchor || '',
    binsOutHour: c.binsOutHour ?? 17,
    binsInHour: c.binsInHour ?? 5,
  })
  Object.assign(HOME, { lat: round2(p.location?.lat), lon: round2(p.location?.lon) })

  const packing = Array.isArray(p.packing) && p.packing.length ? p.packing : DEFAULT_PACKING
  fill(PACKING_LIBRARY, packing.map(([item, section, trips]) => ({ item, section, trips: trips || '' })))
  fill(KID_SUGGESTIONS, Array.isArray(p.kidSuggestions) && p.kidSuggestions.length ? p.kidSuggestions : DEFAULT_KID_SUGGESTIONS)
  fill(OUTING_STARTERS, Array.isArray(p.outingStarters) ? p.outingStarters : [])
  colorPeople()
}

// Each child takes the next child color (tokens.css); Mom and Dad have
// their own rules in global.css
function colorPeople() {
  if (typeof document === 'undefined') return
  let style = document.getElementById('hb-people')
  if (!style) {
    style = document.createElement('style')
    style.id = 'hb-people'
    document.head.appendChild(style)
  }
  style.textContent = KIDS.map((n, i) => `[data-person="${n.toLowerCase()}"] { --person: var(--person-kid${(i % 2) + 1}); }`).join('\n')
}

applyHousehold(null)
