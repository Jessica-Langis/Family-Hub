// ── Where things are ──────────────────────────────────────────────────
// Four places and one Add button, the same words on every screen. A place
// holds one or more routes (the address: #week, #recipes …); each route is
// shown by a page, and a page can serve several routes. Settings is not a
// place: it opens from the gear.

export const PLACES = [
  { id: 'today',  label: 'Today',  route: 'glance', art: 'glance'  },
  { id: 'week',   label: 'Week',   route: 'week',   art: 'recipes' },
  { id: 'lists',  label: 'Lists',  route: 'lists',  art: 'unwind'  },
  { id: 'family', label: 'Family', route: 'family', art: 'wishlists' },
]

export const ROUTES = {
  glance:    { place: 'today',    page: 'glance',    label: 'Today' },
  week:      { place: 'week',     page: 'recipes',   label: 'This week' },
  recipes:   { place: 'week',     page: 'recipes',   label: 'Recipes' },
  wrestling: { place: 'week',     page: 'wrestling', label: 'Tournaments' },
  lists:     { place: 'lists',    page: 'unwind',    label: 'Lists' },
  family:    { place: 'family',   page: 'family',    label: 'Notes & votes' },
  outings:   { place: 'family',   page: 'outings',   label: 'Outings' },
  watch:     { place: 'family',   page: 'unwind',    label: 'Watch' },
  wishlists: { place: 'family',   page: 'wishlists', label: 'Wishlists' },
  settings:  { place: 'settings', page: 'settings',  label: 'This device' },
  inbox:     { place: 'settings', page: 'unwind',    label: 'Inbox' },
  reference: { place: 'settings', page: 'unwind',    label: 'House file' },
}

// The routes offered in a row above a place's screens. (Lists switches
// between its lists inside the page.)
export const SECTIONS = {
  week:     ['week', 'recipes', 'wrestling'],
  family:   ['family', 'outings', 'watch', 'wishlists'],
  settings: ['settings', 'inbox', 'reference'],
}

// The screen a place opens on (a screen inside it goes back there)
export const rootOf = route => PLACES.find(p => p.id === ROUTES[route].place)?.route || 'settings'
// How far down the ladder a screen is: Today, a place, a screen inside one
export const depthOf = route => (route === 'glance' ? 0 : route === rootOf(route) ? 1 : 2)

export const placeLabel = place => PLACES.find(p => p.id === place)?.label || (place === 'settings' ? 'Settings' : '')

// Old addresses and bookmarks
const ALIAS = { unwind: 'lists' }
export const routeFromName = name => ALIAS[name] || (ROUTES[name] ? name : 'glance')

// goTo(page, intent) → the route that shows it (utils/intents.js)
export function routeFor(tab, intent = '') {
  const i = String(intent || '')
  if (tab === 'unwind') return { watch: 'watch', inbox: 'inbox', reference: 'reference' }[i] || 'lists'
  if (tab === 'recipes') return i === 'week' || i === 'spin' || i.startsWith('pick-dinner') ? 'week' : 'recipes'
  return routeFromName(tab)
}
