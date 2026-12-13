// ── Adventures: what a place is, when it's good, how long it takes ─────
// Pure rules shared by the Outings tab (and anything else that suggests
// an outing). No React here. Category icons are Microsoft's Fluent Emoji
// 3D set (MIT licensed, github.com/microsoft/fluentui-emoji), like the
// recipe categories.
import { splitList } from './wrestling'
import outsideIcon from '../assets/outing-icons/outside.png'
import waterIcon from '../assets/outing-icons/water.png'
import driveIcon from '../assets/outing-icons/drive.png'
import exploreIcon from '../assets/outing-icons/explore.png'
import playIcon from '../assets/outing-icons/play.png'
import scenicIcon from '../assets/outing-icons/scenic.png'
import differentIcon from '../assets/outing-icons/different.png'
import spontaneousIcon from '../assets/outing-icons/spontaneous.png'
import winterIcon from '../assets/outing-icons/winter.png'

export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter']

// How good each season is for a kind of outing, from the Outings 2.0 spec
// (Very high 4 · High 3 · Medium 2 · Conditional 1.5 · Low 1). Seasonality
// ranks; it doesn't exclude. "Conditional" means the weather decides.
const VH = 4, H = 3, M = 2, C = 1.5, L = 1

// Categories. `kinds` are the older Type values (and other words people
// type) that file under each one, so existing places need no editing.
// `minutes` is a typical time there, not counting the drive: an estimate
// until a place has its own. `sky` is how much the weather matters:
// outdoor · water (wants warm) · snow (wants cold or snow) · drive
// (scenic: wants clear and daylight) · mixed · indoor (a rainy-day pick).
export const CATEGORIES = [
  { id: 'outside',     label: 'Get Outside',           short: 'Outside',     icon: outsideIcon,     tint: 'var(--accent6)', minutes: 150, sky: 'outdoor',
    kinds: ['hike', 'hiking', 'picnic', 'park', 'swim', 'bike', 'walk', 'trail'], season: { Spring: H, Summer: VH, Fall: H, Winter: C } },
  { id: 'water',       label: 'Get on the Water',      short: 'Water',       icon: waterIcon,       tint: 'var(--accent3)', minutes: 180, sky: 'water',
    kinds: ['paddle', 'kayak', 'boat', 'canoe', 'beach', 'lake'], season: { Spring: M, Summer: VH, Fall: M, Winter: L } },
  { id: 'food',        label: 'Worth the Drive',       short: 'Food',        icon: driveIcon,       tint: 'var(--accent)',  minutes: 75, sky: 'indoor',
    kinds: ['cafe', 'café', 'coffee', 'restaurant', 'bakery', 'food', 'eat'], season: { Spring: H, Summer: H, Fall: H, Winter: H } },
  { id: 'explore',     label: 'Explore Somewhere',     short: 'Explore',     icon: exploreIcon,     tint: 'var(--accent4)', minutes: 150, sky: 'mixed',
    kinds: ['town', 'shop', 'shopping', 'market', 'museum', 'indoors'], season: { Spring: H, Summer: H, Fall: H, Winter: C } },
  { id: 'play',        label: 'Play Together',         short: 'Play',        icon: playIcon,        tint: 'var(--person-mom)', minutes: 120, sky: 'indoor',
    kinds: ['bowling', 'escape room', 'mini golf', 'arcade', 'skating', 'games'], season: { Spring: M, Summer: L, Fall: M, Winter: H } },
  { id: 'scenic',      label: 'Take the Scenic Route', short: 'Scenic',      icon: scenicIcon,      tint: 'var(--person-dad)', minutes: 120, sky: 'drive',
    kinds: ['drive', 'scenic', 'viewpoint', 'lookout'], season: { Spring: H, Summer: H, Fall: VH, Winter: C } },
  { id: 'different',   label: 'Something Different',   short: 'Different',   icon: differentIcon,   tint: 'var(--accent5)', minutes: 120, sky: 'mixed',
    kinds: ['different', 'unusual', 'tour'], season: { Spring: H, Summer: H, Fall: H, Winter: H } },
  { id: 'spontaneous', label: 'Spontaneous',           short: 'Spontaneous', icon: spontaneousIcon, tint: 'var(--accent)',       minutes: 60, sky: 'mixed',
    kinds: ['spontaneous', 'quick'], season: { Spring: H, Summer: H, Fall: H, Winter: H } },
  { id: 'winter',      label: 'Winter Adventures',     short: 'Winter',      icon: winterIcon,      tint: 'var(--accent2)',      minutes: 240, sky: 'snow',
    kinds: ['snow', 'ski', 'sled', 'sledding', 'snowshoe', 'tubing'], season: { Spring: C, Summer: L, Fall: C, Winter: VH } },
]
const BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]))
const FALLBACK = BY_ID.different

// The category a place files under: its own Category if it has one
// (by label, short name or id), else its older Type, else "Something
// Different". Never changes what's in the sheet.
export function categoryOf(a) {
  const pick = v => {
    const lc = String(v || '').trim().toLowerCase()
    if (!lc) return null
    return CATEGORIES.find(c => c.id === lc || c.label.toLowerCase() === lc || c.short.toLowerCase() === lc || c.kinds.includes(lc)) || null
  }
  return pick(a.category) || pick(a.kind) || FALLBACK
}
export const categoryById = id => BY_ID[id] || null

export function seasonOf(date) {
  const m = date.getMonth()
  if (m === 11 || m <= 1) return 'Winter'
  if (m <= 4) return 'Spring'
  if (m <= 7) return 'Summer'
  return 'Fall'
}

// The family's own "best season" picks; none picked means any time
export const bestSeasons = a => splitList(a.seasons, ',')
export const inSeason = (a, season) => {
  const s = bestSeasons(a)
  return s.length === 0 || s.includes(season)
}
export const isBeen = a => /^(yes|true|y|1)$/i.test(String(a.been || ''))

// ── The family's say ──
// Interested: who wants to go (names, ";"-separated, written one tap at a
// time with toggleMember). Saved: on the family bucket list. Not For Us:
// "Yes" keeps it out of suggestions (it stays in the full list, and can
// come back). Three separate things; planned is a fourth (SundayPlans).
export const FAMILY = ['Mom', 'Dad', 'Tori', 'Nova']
const YES = /^(yes|true|y|1)$/i
export const interestOf = a => FAMILY.filter(n => String(a.interested || '').split(';').map(s => s.trim()).includes(n))
export const isSkipped = a => YES.test(String(a.skip || ''))
// Places from before the bucket list had its own column (no Added date)
// were all deliberately put on the list, so they count as saved. New
// ones: saved when someone adds it themselves, or taps Save.
export const isSaved = a => YES.test(String(a.saved || '')) || (!/^no$/i.test(String(a.saved || '')) && !a.added)

const daysSince = (ds, today) => {
  const [y, m, d] = String(ds || '').split('-').map(Number)
  if (!y) return Infinity
  const [ty, tm, td] = today.split('-').map(Number)
  return Math.round((new Date(ty, tm - 1, td) - new Date(y, m - 1, d)) / 864e5)
}
export const RECENT_DAYS = 30

// The bucket list in groups, each place in its first group only:
// everyone's in, most wanted (2+ people), just added to the list, never
// tried, and worth doing again (been, and someone wants to go back).
export function bucketGroups(adventures, todayStr) {
  const live = adventures.filter(a => !isSkipped(a))
  const groups = [
    { id: 'everyone', label: 'Everyone’s in',     test: a => interestOf(a).length === FAMILY.length && !isBeen(a) },
    { id: 'wanted',   label: 'Most wanted',       test: a => interestOf(a).length >= 2 && !isBeen(a), sort: (x, y) => interestOf(y).length - interestOf(x).length },
    { id: 'recent',   label: 'Just added',        test: a => isSaved(a) && daysSince(a.added, todayStr) <= RECENT_DAYS, sort: (x, y) => (x.added < y.added ? 1 : -1) },
    { id: 'never',    label: 'Never tried',       test: a => isSaved(a) && !isBeen(a) },
    { id: 'again',    label: 'Let’s do it again', test: a => isBeen(a) && interestOf(a).length > 0 },
  ]
  const seen = new Set()
  return groups.map(g => {
    const items = live.filter(a => !seen.has(a.id) && g.test(a))
    if (g.sort) items.sort(g.sort)
    items.forEach(a => seen.add(a.id))
    return { ...g, items }
  }).filter(g => g.items.length)
}

// 0–1: how good this season is for the place. The category's seasonal
// rating, lowered (not zeroed) when the family said it's best another time.
export function seasonFit(a, season) {
  const base = categoryOf(a).season[season] / VH
  return inSeason(a, season) ? base : base * 0.4
}

// Drive in minutes, or null when nobody has entered it (unknown, not zero)
export function driveOf(a) {
  const n = parseInt(a.drive, 10)
  return Number.isFinite(n) && n >= 0 ? n : null
}

// ── More about a place (all optional; blank means nobody's said) ──
export const COSTS = ['Free', '$', '$$', '$$$']
export const EFFORTS = ['Easy', 'Moderate', 'Hard']
const oneOf = (list, v) => list.find(x => x.toLowerCase() === String(v || '').trim().toLowerCase()) || null
export const costOf = a => oneOf(COSTS, a.cost)
export const effortOf = a => oneOf(EFFORTS, a.effort)
// true · false · null (not known)
export const dogsOf = a => (/^(yes|y|true|1)$/i.test(String(a.dogs || '').trim()) ? true : /^(no|n|false|0)$/i.test(String(a.dogs || '').trim()) ? false : null)

// Opening hours, typed the way people write them: "Wed–Sun 10–4",
// "Daily 9am-5pm", "Mon-Fri 7-3, Sat 8-2", "Closed Tue". Anything it
// can't read counts as unknown (never as open).
// → [{ days: Set(0–6), open, close }] in minutes, or null
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
function dayIndex(w) { const i = DAY_KEYS.indexOf(w.slice(0, 3).toLowerCase()); return i }
function readTime(h, m, ap) {
  let hh = Number(h) % 12
  if (ap) { if (/p/i.test(ap)) hh += 12 } else if (Number(h) === 12) hh = 12
  return hh * 60 + (m ? Number(m) : 0)
}
export function parseHours(text) {
  const src = String(text || '').trim()
  if (!src) return null
  const out = []
  for (const part of src.split(/[,;]|\band\b(?=\s*(?:mon|tue|wed|thu|fri|sat|sun|daily))/i).map(x => x.trim()).filter(Boolean)) {
    if (/^closed/i.test(part)) continue
    let days = null
    const lc = part.toLowerCase()
    if (/\b(daily|every ?day|7 days)\b/.test(lc)) days = new Set([0, 1, 2, 3, 4, 5, 6])
    else if (/\bweekends?\b/.test(lc)) days = new Set([0, 6])
    else if (/\bweekdays?\b/.test(lc)) days = new Set([1, 2, 3, 4, 5])
    else {
      const range = lc.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?\s*(?:-|–|to|thru|through)\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*/)
      if (range) {
        days = new Set()
        for (let i = dayIndex(range[1]), n = 0; n < 7; i = (i + 1) % 7, n++) { days.add(i); if (i === dayIndex(range[2])) break }
      } else {
        const list = [...lc.matchAll(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*/g)].map(m => dayIndex(m[1]))
        if (list.length) days = new Set(list)
      }
    }
    const tm = part.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?/i)
    let open = 0, close = 24 * 60
    if (tm) {
      open = readTime(tm[1], tm[2], tm[3] || (tm[6] && Number(tm[1]) > Number(tm[4]) ? 'am' : tm[6]))
      close = readTime(tm[4], tm[5], tm[6] || 'pm')
      if (!tm[3] && open >= 12 * 60 && open > close) open -= 12 * 60
      if (close <= open) close += 12 * 60
    } else if (!days) continue
    out.push({ days: days || new Set([0, 1, 2, 3, 4, 5, 6]), open, close })
  }
  // "Closed Tue" on its own: open every other day, hours unknown
  const closed = src.match(/closed\s+(?:on\s+)?(sun|mon|tue|wed|thu|fri|sat)/i)
  if (!out.length && closed) return [{ days: new Set([0, 1, 2, 3, 4, 5, 6].filter(d => d !== dayIndex(closed[1]))), open: 0, close: 24 * 60, roughly: true }]
  return out.length ? out : null
}
// Open hours on one day: { open, close } · false (closed) · null (unknown)
export function hoursOn(a, ds) {
  const spans = parseHours(a.hours)
  if (!spans) return null
  const [y, m, d] = ds.split('-').map(Number)
  const dow = new Date(y, m - 1, d).getDay()
  const today = spans.filter(sp => sp.days.has(dow))
  if (!today.length) return false
  return { open: Math.min(...today.map(sp => sp.open)), close: Math.max(...today.map(sp => sp.close)) }
}

// ── Commitment: the whole outing, drive there and back included ──
export const COMMITMENT = [
  { id: 'escape',  label: 'Little escape',      max: 120 },
  { id: 'half',    label: 'Half-day adventure', max: 240 },
  { id: 'day',     label: 'Day trip',           max: 480 },
  { id: 'weekend', label: 'Weekend getaway',    max: Infinity },
]
// → { minutes (on site), total (with known drive), level, estimated,
//     driveKnown }. `estimated` while the time there is the category's
// typical time rather than the place's own.
export function commitmentOf(a) {
  const own = parseInt(a.minutes, 10)
  const minutes = Number.isFinite(own) && own > 0 ? own : categoryOf(a).minutes
  const drive = driveOf(a)
  const total = minutes + (drive ?? 0) * 2
  return {
    minutes, total, driveKnown: drive != null, estimated: !(own > 0),
    level: COMMITMENT.find(l => total <= l.max),
  }
}

// Does it fit in a free window of `windowMin` minutes?
// 'yes' · 'no' · 'unknown' (no drive time, and it isn't obviously too long)
export function fitsWindow(a, windowMin) {
  const c = commitmentOf(a)
  if (c.total > windowMin) return 'no'
  return c.driveKnown ? 'yes' : 'unknown'
}

// "Add starter ideas": well-known spots around Chelan County. Drive times
// are left blank: they depend on where home is, so the family fills them in.
export const ADVENTURE_STARTERS = [
  { name: 'Saddle Rock',               category: 'Get Outside',           seasons: 'Spring,Fall',        place: 'Saddle Rock Trailhead, Wenatchee, WA',                       about: 'A short, steep climb to the rocks with big views over Wenatchee.' },
  { name: 'Apple Capital Loop Trail',  category: 'Get Outside',           seasons: 'Spring,Summer,Fall', place: 'Walla Walla Point Park, Wenatchee, WA',                      about: 'A flat paved loop along both banks of the Columbia. Bikes welcome.' },
  { name: 'Mission Ridge',             category: 'Winter Adventures',     seasons: 'Winter',             place: 'Mission Ridge Ski Area, Wenatchee, WA',                      about: 'The valley’s ski hill, up in the hills above Wenatchee.' },
  { name: 'Lake Chelan State Park',    category: 'Get on the Water',      seasons: 'Summer',             place: 'Lake Chelan State Park, Chelan, WA',                         about: 'A swim beach and calm water for paddling on the lake’s south shore.' },
  { name: 'Pybus Public Market',       category: 'Explore Somewhere',     seasons: '',                   place: 'Pybus Public Market, Wenatchee, WA',                         about: 'An indoor market on the riverfront: food stalls, coffee and shops.' },
  { name: 'Leavenworth',               category: 'Explore Somewhere',     seasons: 'Winter,Fall',        place: 'Front Street Park, Leavenworth, WA',                         about: 'The Bavarian-style village: shops, treats, and lights in winter.' },
  { name: 'Riverwalk Park',            category: 'Get Outside',           seasons: 'Spring,Summer,Fall', place: 'Riverwalk Park, Chelan, WA',                                 about: 'A lakeside park in downtown Chelan with lawns and a walking path.' },
  { name: 'Echo Valley',               category: 'Winter Adventures',     seasons: 'Winter',             place: 'Echo Valley Ski Area, Chelan, WA',                           about: 'A small family ski hill just outside Chelan.' },
  { name: 'Icicle Gorge Loop',         category: 'Get Outside',           seasons: 'Summer,Fall',        place: 'Icicle Gorge Trailhead, Leavenworth, WA',                    about: 'An easy forest loop crossing the creek, up Icicle Road from Leavenworth.' },
  { name: 'Lake Wenatchee State Park', category: 'Get on the Water',      seasons: 'Summer,Winter',      place: 'Lake Wenatchee State Park, WA',                              about: 'A lake beach in summer; snowshoe and ski trails in winter.' },
  { name: 'Ohme Gardens',              category: 'Get Outside',           seasons: 'Spring,Summer',      place: 'Ohme Gardens, Wenatchee, WA',                                about: 'Hillside alpine gardens with pools and views over the valley.' },
  { name: 'Wenatchee Valley Museum',   category: 'Explore Somewhere',     seasons: '',                   place: 'Wenatchee Valley Museum & Cultural Center, Wenatchee, WA',   about: 'Local history and hands-on exhibits downtown.' },
  { name: 'Horan Natural Area',        category: 'Get Outside',           seasons: 'Spring,Fall,Winter', place: 'Horan Natural Area, Wenatchee, WA',                          about: 'Flat wetland trails by the river. Good for birds and an easy walk.' },
  { name: 'Anjou Bakery',              category: 'Worth the Drive',       seasons: '',                   place: 'Anjou Bakery, Cashmere, WA',                                 about: 'An orchard-side bakery near Cashmere known for its pastries and bread.' },
  { name: 'Chelan Butte Lookout',      category: 'Take the Scenic Route', seasons: 'Spring,Summer,Fall', place: 'Chelan Butte Lookout, Chelan, WA',                           about: 'Drive up for a view over Lake Chelan and the valley.' },
  { name: 'Rocky Reach Dam',           category: 'Something Different',   seasons: 'Spring,Summer,Fall', place: 'Rocky Reach Dam Discovery Center, Wenatchee, WA',            about: 'A visitor center with fish-ladder viewing and gardens on the Columbia.' },
]
