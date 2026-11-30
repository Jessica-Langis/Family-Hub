// ── Adventures + Sunday planner helpers ─────────────────────────────
import { splitList } from './wrestling'

export const ADVENTURE_KINDS = ['Hike', 'Paddle', 'Picnic', 'Snow', 'Indoors', 'Town']
export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter']

// Sunday suggestions stay within this drive (minutes). Places with no
// drive time entered still count, so a new place isn't left out.
export const MAX_DRIVE_MIN = 90

export function seasonOf(date) {
  const m = date.getMonth()
  if (m === 11 || m <= 1) return 'Winter'
  if (m <= 4) return 'Spring'
  if (m <= 7) return 'Summer'
  return 'Fall'
}

// No season picked means "any time"
export const inSeason = (a, season) => {
  const s = splitList(a.seasons, ',')
  return s.length === 0 || s.includes(season)
}
export const isBeen = a => /^(yes|true|y|1)$/i.test(String(a.been || ''))

// "Add starter ideas" — well-known spots around Chelan County. Drive
// times are left blank: they depend on where home is, so the family
// fills them in.
export const ADVENTURE_STARTERS = [
  { name: 'Saddle Rock',                 kind: 'Hike',    seasons: 'Spring,Fall',        place: 'Saddle Rock Trailhead, Wenatchee, WA' },
  { name: 'Apple Capital Loop Trail',    kind: 'Hike',    seasons: 'Spring,Summer,Fall', place: 'Walla Walla Point Park, Wenatchee, WA' },
  { name: 'Mission Ridge',               kind: 'Snow',    seasons: 'Winter',             place: 'Mission Ridge Ski Area, Wenatchee, WA' },
  { name: 'Lake Chelan State Park',      kind: 'Paddle',  seasons: 'Summer',             place: 'Lake Chelan State Park, Chelan, WA' },
  { name: 'Pybus Public Market',         kind: 'Indoors', seasons: '',                   place: 'Pybus Public Market, Wenatchee, WA' },
  { name: 'Leavenworth',                 kind: 'Town',    seasons: 'Winter,Fall',        place: 'Front Street Park, Leavenworth, WA' },
  { name: 'Riverwalk Park',              kind: 'Picnic',  seasons: 'Spring,Summer,Fall', place: 'Riverwalk Park, Chelan, WA' },
  { name: 'Echo Valley',                 kind: 'Snow',    seasons: 'Winter',             place: 'Echo Valley Ski Area, Chelan, WA' },
  { name: 'Icicle Gorge Loop',           kind: 'Hike',    seasons: 'Summer,Fall',        place: 'Icicle Gorge Trailhead, Leavenworth, WA' },
  { name: 'Lake Wenatchee State Park',   kind: 'Paddle',  seasons: 'Summer,Winter',      place: 'Lake Wenatchee State Park, WA' },
  { name: 'Ohme Gardens',                kind: 'Picnic',  seasons: 'Spring,Summer',      place: 'Ohme Gardens, Wenatchee, WA' },
  { name: 'Wenatchee Valley Museum',     kind: 'Indoors', seasons: '',                   place: 'Wenatchee Valley Museum & Cultural Center, Wenatchee, WA' },
  { name: 'Horan Natural Area',          kind: 'Hike',    seasons: 'Spring,Fall,Winter', place: 'Horan Natural Area, Wenatchee, WA' },
]

// One suggestion per open Sunday: places in season for that day and
// within the drive limit, places nobody's been yet first. Sundays take
// turns through the list so they don't all suggest the same place, a
// place already planned for another Sunday is skipped, and `shuffle`
// ({ date: n }) moves one Sunday further along the list.
export function suggestFor(sundays, adventures, plans, shuffle = {}) {
  const planned = new Set(Object.values(plans).map(p => p.toLowerCase()))
  const out = {}
  let turn = 0
  for (const s of sundays) {
    if (!s.open || plans[s.date]) continue
    const season = seasonOf(new Date(s.date + 'T00:00:00'))
    const pool = adventures
      .filter(a => inSeason(a, season) && !planned.has(a.name.toLowerCase()))
      .filter(a => !(parseInt(a.drive, 10) > MAX_DRIVE_MIN))
      .sort((a, b) => isBeen(a) - isBeen(b) || a.name.localeCompare(b.name))
    out[s.date] = pool.length ? pool[(turn + (shuffle[s.date] || 0)) % pool.length] : null
    turn++
  }
  return out
}
