// ── The Discovery Board: which places to show, and why ────────────────
// Pure functions (no React). Ranking (Outings 2.0 phases 1–2): season
// fit, how many of the family want to go, places nobody's been first, and
// whether it fits the free time picked. "Not for us" places and ones put
// off with "Not today" stay off. Phase 3 replaces `scoreOf` with the
// weighted scoring from one config; the board's shape (variety, themes,
// reasons) stays.
import { categoryOf, seasonFit, isBeen, fitsWindow, commitmentOf, bestSeasons, interestOf, isSkipped, FAMILY } from '../../utils/adventures'
import { hoursText } from '../../family/freeTime'

export const BOARD_SIZE = 4

// A steady 0–1 number per place and day, so the board doesn't reshuffle
// every time the page opens, only when the day (or what's known) changes
function steady(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}

function scoreOf(a, { season, fit, seed }) {
  return seasonFit(a, season) * 3
    + interestOf(a).length * 0.6
    + (isBeen(a) ? 0 : 1)
    + (fit === 'yes' ? 0.8 : 0)
    + steady(`${a.name}|${seed}`) * 0.9
}

// Ranked so that categories take turns: the best of each category first,
// then the second-best of each, and so on. Any four in a row are varied.
function varied(ranked) {
  const byCat = new Map()
  for (const r of ranked) {
    const id = r.category.id
    if (!byCat.has(id)) byCat.set(id, [])
    byCat.get(id).push(r)
  }
  const out = []
  const lists = [...byCat.values()]
  for (let round = 0; out.length < ranked.length; round++) {
    // Within a round, keep the overall ranking order
    lists.map(l => l[round]).filter(Boolean).sort((x, y) => y.score - x.score).forEach(r => out.push(r))
  }
  return out
}

// What to call a card, so four cards don't all say the same thing
function themeFor(r, opp, season, used) {
  const level = r.commitment.level.id
  const fans = interestOf(r.a).length
  const options = [
    fans === FAMILY.length && 'Everyone’s interested',
    isBeen(r.a) && fans >= 2 && 'Family favorite',
    opp && ['now', 'later'].includes(opp.kind) && level === 'escape' && 'Let’s just go',
    r.category.id === 'different' && 'Something different',
    r.category.id === 'spontaneous' && 'Let’s just go',
    bestSeasons(r.a).includes(season) && r.fitSeason >= 0.75 && 'Seasonal find',
    !isBeen(r.a) && 'Never been',
    isBeen(r.a) && 'Rediscover',
    'Worth a look',
  ].filter(Boolean)
  const pick = options.find(t => (used.get(t) || 0) < 2) || options[0]
  used.set(pick, (used.get(pick) || 0) + 1)
  return pick
}

// The short "why now" line: something about this place (its season, or
// that nobody's been), then how it fits the free time picked. The free
// time itself (and its weather) is on the board's header and the strip.
function whyFor(r, opp, season) {
  const best = bestSeasons(r.a)
  const fans = interestOf(r.a)
  const about = fans.length === FAMILY.length ? 'Everyone wants to go'
    : fans.length >= 2 ? `${fans.slice(0, -1).join(', ')} and ${fans[fans.length - 1]} want to go`
    : best.length === 1 && best[0] === season ? `Best in ${season.toLowerCase()}`
    : best.includes(season) && best.length < 4 ? `Good in ${season.toLowerCase()}`
    : !isBeen(r.a) ? 'Nobody’s been yet'
    : r.fitSeason >= 0.75 ? `Good in ${season.toLowerCase()}`
    : 'Worth another visit'
  if (!opp) return best.length || fans.length >= 2 ? about : `${about}, any time of year`
  const total = hoursText(r.commitment.total)
  if (r.fit === 'yes') {
    const spare = opp.minutes - r.commitment.total
    return `${about} · about ${total} with the drive${spare >= 60 ? `, time to spare` : ''}`
  }
  return `${about} · about ${hoursText(r.commitment.minutes)} there`
}

// The board.
//   adventures   rows from the Adventures tab
//   opp          the free time picked (or null for "anything")
//   category     a category id, or '' for all
//   planned      Set of lower-case names already planned ahead
//   hidden       Set of names put off with "Not today" on this device
//   only         a family member: just the places they want to go
//   season       'Winter'…; seed: today's date; shuffle: how many times
//                Shuffle was pressed
// → { cards: [{ a, category, commitment, fit, theme, why }], total, tooLong }
export function curateBoard(adventures, { opp = null, category = '', planned = new Set(), hidden = new Set(), only = '', season, seed, shuffle = 0, size = BOARD_SIZE }) {
  let tooLong = 0
  const ranked = []
  for (const a of adventures) {
    if (!a.name || planned.has(a.name.toLowerCase()) || hidden.has(a.name) || isSkipped(a)) continue
    if (only && !interestOf(a).includes(only)) continue
    const cat = categoryOf(a)
    if (category && cat.id !== category) continue
    const fit = opp ? fitsWindow(a, opp.minutes) : null
    if (fit === 'no') { tooLong++; continue }
    ranked.push({ a, category: cat, commitment: commitmentOf(a), fit, fitSeason: seasonFit(a, season), score: scoreOf(a, { season, fit, seed }) })
  }
  ranked.sort((x, y) => y.score - x.score)
  const order = varied(ranked)
  const n = Math.min(size, order.length)
  const start = order.length ? (shuffle * size) % order.length : 0
  const picked = Array.from({ length: n }, (_, i) => order[(start + i) % order.length])
  const used = new Map()
  const cards = picked.map(r => ({ ...r, theme: themeFor(r, opp, season, used), why: whyFor(r, opp, season) }))
  return { cards, total: order.length, tooLong }
}

// ── Surprise Us: what the reel may land on ──
// Same rules as the board (not planned, not "Not for us", not put off
// today, fits the free time), minus the ranking: any of these is fair.
//   mode  'any' · 'now' (fits the window open right now) · 'new' (nobody's been)
export function surprisePool(adventures, { opp = null, planned = new Set(), hidden = new Set(), mode = 'any' }) {
  return adventures.filter(a => a.name
    && !planned.has(a.name.toLowerCase()) && !hidden.has(a.name) && !isSkipped(a)
    && (mode !== 'new' || !isBeen(a))
    && (!opp || fitsWindow(a, opp.minutes) !== 'no'))
}
