// ── The Discovery Board: which places to show, and why ────────────────
// Pure functions (no React). Each place is assessed by the shared rules
// in utils/outingRanking.js (eligibility first, then a weighted score
// with its reasons); this file turns that into four varied cards with a
// theme and a "why" line, and the pool Surprise Us spins from.
//
// Stable: the board only changes when something it depends on does (the
// day, the free time picked, the forecast, the calendar, who wants to
// go, the season, a place added or been to) or Shuffle is pressed. A
// small per-day tiebreak keeps equal scores in a steady order.
import { categoryOf, commitmentOf, isBeen, interestOf, isSkipped, costOf, FAMILY, RECENT_DAYS } from '../../utils/adventures'
import { assess } from '../../utils/outingRanking'

export const BOARD_SIZE = 4

function steady(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}

// Ranked so that categories take turns: the best of each category first,
// then the second-best of each, and so on. Any four in a row are varied.
function varied(ranked) {
  const byCat = new Map()
  for (const r of ranked) {
    if (!byCat.has(r.category.id)) byCat.set(r.category.id, [])
    byCat.get(r.category.id).push(r)
  }
  const out = []
  const lists = [...byCat.values()]
  for (let round = 0; out.length < ranked.length; round++) {
    lists.map(l => l[round]).filter(Boolean).sort((x, y) => y.score - x.score).forEach(r => out.push(r))
  }
  return out
}

const daysAgo = (ds, today) => {
  if (!ds) return Infinity
  const [y, m, d] = ds.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number)
  return Math.round((new Date(ty, tm - 1, td) - new Date(y, m - 1, d)) / 864e5)
}

// What to call a card. Each theme at most twice, so four cards don't all
// say the same thing (categories already differ).
function themeFor(r, opp, todayStr, used) {
  const { a, x } = r
  const fans = interestOf(a).length
  const level = r.commitment.level.id
  const options = [
    fans === FAMILY.length && 'Everyone’s interested',
    isBeen(a) && fans >= 2 && 'Family favorite',
    x.weatherGood && opp && 'Perfect conditions',
    opp && ['now', 'later'].includes(opp.kind) && level === 'escape' && 'Let’s just go',
    !isBeen(a) && daysAgo(a.added, todayStr) <= RECENT_DAYS && 'Something new',
    r.category.id === 'different' && 'Something different',
    r.category.id === 'spontaneous' && 'Let’s just go',
    ['Free', '$'].includes(costOf(a)) && level !== 'day' && level !== 'weekend' && 'Cheap thrills',
    x.indoorDay && 'Rainy-day pick',
    x.factors.season >= 0.75 && 'Seasonal find',
    !isBeen(a) && 'Never been',
    isBeen(a) && 'Rediscover',
    'Worth a look',
  ].filter(Boolean)
  const pick = options.find(t => (used.get(t) || 0) < 2) || options[0]
  used.set(pick, (used.get(pick) || 0) + 1)
  return pick
}

// The "why" line: the two strongest reasons
const whyFor = x => x.reasons.slice(0, 2).map(r => r.text).join(' · ') || 'Worth a look'

// Every place that could go on the board, assessed. Shared by the board
// and Surprise Us so they follow the same rules.
//   ctx: what assess() needs ({ opp, season, todayStr, sky, sun, recent,
//        filters }) plus planned (lower-case names planned ahead), hidden
//        ("Not today" names), only (one person's picks)
function candidates(adventures, ctx) {
  const { planned = new Set(), hidden = new Set(), only = '' } = ctx
  const ok = [], out = []
  for (const a of adventures) {
    if (!a.name || planned.has(a.name.toLowerCase()) || hidden.has(a.name) || isSkipped(a)) continue
    if (only && !interestOf(a).includes(only)) continue
    const x = assess(a, ctx)
    const r = { a, x, category: categoryOf(a), commitment: commitmentOf(a), fit: x.fit, score: x.score + steady(`${a.name}|${ctx.todayStr}`) * 0.02 }
    ;(x.eligible ? ok : out).push(r)
  }
  return { ok, out }
}

// Why places were left off, counted ("3 need more time than that · 2 are closed then")
function leftOffSummary(out) {
  const groups = new Map()
  for (const r of out) {
    const why = r.x.out
    const key = /^Needs about/.test(why) ? 'need more time than that'
      : /not set$/.test(why) ? 'are missing info for your filters'
      : /^Dark by/.test(why) ? 'need more daylight'
      : /Thunder|Too cold|Too warm/.test(why) ? 'need better weather'
      : /^Closed|^Open /.test(why) ? 'are closed then'
      : /^Best in/.test(why) ? 'are out of season'
      : 'don’t match your filters'
    groups.set(key, (groups.get(key) || 0) + 1)
  }
  return [...groups].map(([k, n]) => `${n} ${k}`).join(' · ')
}

// The board.
//   adventures  rows from the Adventures tab
//   ctx         see candidates(), plus category (an id, or ''), shuffle
//               (times Shuffle was pressed)
// → { cards: [{ a, x, category, commitment, fit, theme, why, notes }],
//     total, leftOff (count), leftOffWhy (summary) }
export function curateBoard(adventures, ctx) {
  const { opp = null, category = '', shuffle = 0, todayStr, size = BOARD_SIZE } = ctx
  const { ok, out } = candidates(adventures, ctx)
  const pool = category ? ok.filter(r => r.category.id === category) : ok
  const leftOff = category ? out.filter(r => r.category.id === category) : out
  pool.sort((x, y) => y.score - x.score)
  const order = varied(pool)
  const n = Math.min(size, order.length)
  const start = order.length ? (shuffle * size) % order.length : 0
  const picked = Array.from({ length: n }, (_, i) => order[(start + i) % order.length])
  const used = new Map()
  const cards = picked.map(r => ({ ...r, theme: themeFor(r, opp, todayStr, used), why: whyFor(r.x), notes: r.x.notes }))
  return { cards, total: order.length, leftOff: leftOff.length, leftOffWhy: leftOffSummary(leftOff) }
}

// ── Surprise Us: what the reel may land on ──
// The same eligible places as the board, minus the ranking: any of these
// is fair.   mode  'any' · 'now' (fits the time free now) · 'new' (nobody's been)
export function surprisePool(adventures, ctx, mode = 'any') {
  return candidates(adventures, ctx).ok.map(r => r.a).filter(a => mode !== 'new' || !isBeen(a))
}
