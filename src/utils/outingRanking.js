// ── Outing recommendations: is it a good idea, and how good? ───────────
// Pure rules (no React), in two steps, from the Outings 2.0 spec:
//   1. Eligibility: could the family realistically do this, in this free
//      time, in this weather? A "no" comes with the reason. What isn't
//      known (no drive time, no hours, no forecast) never counts as a
//      yes: it stays eligible with a note saying what's unknown.
//   2. Ranking: a weighted score from the config below, plus the reasons
//      that scored highest, which become the card's "why" line.
// Every threshold and weight is here, in RANKING, so tuning happens in
// one place.
import {
  categoryOf, seasonFit, bestSeasons, isBeen, interestOf, commitmentOf, driveOf,
  costOf, effortOf, dogsOf, hoursOn, FAMILY, COSTS, EFFORTS, RECENT_DAYS,
} from './adventures'
import { hoursText, clockText } from '../family/freeTime'
import { shortCondition } from '../hooks/useWeather'

export const RANKING = {
  // Initial weights from the spec (they add up to 1)
  weights: { interest: 0.25, season: 0.20, weather: 0.15, time: 0.15, novelty: 0.10, drive: 0.05, cost: 0.05, variety: 0.05 },
  unknown: 0.5,            // score for a factor nobody has data for
  comfy: [50, 88],         // °F: pleasant outdoors
  waterWarm: 72,           // °F: warm enough to want to be on the water
  waterTooCold: 50,        // °F: below this, no paddling (not eligible)
  snowCold: 40,            // °F: at or below, winter fun is on
  snowTooWarm: 55,         // °F: above this with no snow, winter outings are out
  driveNear: 20,           // minutes: close by, full marks
  driveFar: 120,           // minutes: no marks for distance
  cost: { Free: 1, $: 0.8, $$: 0.5, $$$: 0.25 },
  recentOutings: 60,       // days: outings that count for variety
  minReasonScore: 0.6,     // a factor must score this to be named as a reason
}

const W = c => String(c || '').toLowerCase()
// What the forecast means for going out
export function readSky(day) {
  if (!day) return null
  const c = W(day.condition)
  return {
    high: day.high ?? null,
    words: shortCondition(day.condition),
    thunder: /thunder/.test(c),
    rain: /rain|shower|drizzle/.test(c) && !/snow shower/.test(c),
    snow: /snow|flurr|blizzard/.test(c),
    ice: /freezing|sleet|ice/.test(c),
    fog: /fog|smoke|haze/.test(c),
    clear: /sunny|clear/.test(c) && !/rain|snow|shower|thunder/.test(c),
  }
}

const daysBetween = (a, b) => {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 864e5)
}
const clamp = v => Math.max(0, Math.min(1, v))
const names = list => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)

// ── Weather: 0–1 for this place on this day, and whether it rules it out ──
// inSeason: the family marked this place good in this season, so a
// weather rule for its kind of outing (too cold to paddle) doesn't rule it out
function weatherFor(sky, cat, R, inSeason = false) {
  if (!sky) return { score: R.unknown, unknown: true }
  const t = sky.high
  const bad = sky.thunder || sky.ice || sky.rain
  switch (cat.sky) {
    case 'indoor':
      return { score: bad || sky.snow || (t != null && (t < 35 || t > 95)) ? 1 : 0.55, indoorDay: bad || sky.snow }
    case 'mixed':
      return { score: sky.thunder || sky.ice ? 0.3 : sky.rain ? 0.45 : 0.7 }
    case 'water':
      if (sky.thunder) return { score: 0, out: 'Thunderstorms in the forecast' }
      if (t != null && t < R.waterTooCold) return inSeason ? { score: 0.5 } : { score: 0, out: `Too cold for the water (${t}°)` }
      return { score: clamp((sky.clear ? 0.4 : 0.2) + (t != null ? clamp((t - R.waterTooCold) / (R.waterWarm - R.waterTooCold)) * 0.6 : 0.3)), good: sky.clear && t >= R.waterWarm }
    case 'snow':
      if (t != null && t > R.snowTooWarm && !sky.snow) return { score: 0, out: `Too warm for snow (${t}°)` }
      return { score: sky.thunder || sky.rain ? 0.3 : sky.snow ? 1 : t != null && t <= R.snowCold ? 0.85 : 0.5, good: sky.snow || (sky.clear && t != null && t <= R.snowCold) }
    default: { // outdoor, drive (scenic)
      if (sky.thunder) return { score: 0, out: 'Thunderstorms in the forecast' }
      let s = sky.clear ? 1 : sky.rain || sky.ice ? 0.15 : sky.snow ? (cat.sky === 'drive' ? 0.2 : 0.45) : sky.fog ? (cat.sky === 'drive' ? 0.2 : 0.5) : 0.7
      if (t != null && (t < R.comfy[0] || t > R.comfy[1])) s *= t < 32 || t > 98 ? 0.45 : 0.75
      return { score: s, good: s >= 0.9 }
    }
  }
}

// ── One place, assessed ──
// ctx: { opp, season, todayStr, sky (readSky of the day), sun ({ rise,
//   set } in minutes, for the day), recent ([{ date, category, name }]
//   past outings), filters ({ cost, effort, dogs }) }
// → { eligible, out (why not), notes (what's unknown), factors, score,
//     reasons (best first), fit }
export function assess(a, ctx, R = RANKING) {
  const { opp, season, todayStr, sky, sun, recent = [], filters = {} } = ctx
  const cat = categoryOf(a)
  const c = commitmentOf(a)
  const drive = driveOf(a)
  const notes = []
  const reasons = []
  let out = null
  const no = why => { if (!out) out = why }

  // ── Filters the family picked (unknown doesn't pass a filter) ──
  if (filters.cost != null) {
    const v = costOf(a)
    if (!v) no('Cost not set'); else if (COSTS.indexOf(v) > filters.cost) no(`Costs ${v}`)
  }
  if (filters.effort != null) {
    const v = effortOf(a)
    if (!v) no('Effort not set'); else if (EFFORTS.indexOf(v) > filters.effort) no(`${v} effort`)
  }
  if (filters.dogs) {
    const v = dogsOf(a)
    if (v == null) no('Dogs: not set'); else if (!v) no('No dogs')
  }

  // ── Time: round trip plus time there ──
  let fit = null
  let timeScore = R.unknown
  if (opp) {
    if (c.total > opp.minutes) { fit = 'no'; no(`Needs about ${hoursText(c.total)}`) }
    else {
      fit = c.driveKnown ? 'yes' : 'unknown'
      const used = c.total / opp.minutes
      timeScore = fit === 'unknown' ? 0.4 : used >= 0.3 ? 1 : 0.65
      if (fit === 'yes') reasons.push({ f: 'time', text: opp.minutes - c.total >= 60 ? `Fits in ${hoursText(c.total)}, time to spare` : `Fits the ${hoursText(opp.minutes)} free` })
    }
    if (!c.driveKnown) notes.push('drive time not set')
  }

  // ── Opening hours, on the day picked ──
  if (opp && cat.sky !== 'drive') {
    const h = hoursOn(a, opp.date)
    if (h === false) no('Closed that day')
    else if (h) {
      const start = Math.max(opp.start + (drive ?? 0), h.open)
      const end = Math.min(opp.end - (drive ?? 0), h.close)
      if (end - start < Math.min(c.minutes, 60)) no(`Open ${clockText(h.open)}–${clockText(h.close)}`)
    } else if (a.hours) notes.push('check the hours')
    // Places with doors (cafés, shops, museums…) might be closed
    else if (['indoor', 'mixed'].includes(cat.sky)) notes.push('hours not set')
  }

  // ── Daylight, for outdoor things ──
  if (opp && sun && ['outdoor', 'water', 'snow', 'drive'].includes(cat.sky)) {
    const arrive = opp.start + (drive ?? 0)
    const light = Math.min(opp.end, sun.set) - Math.max(arrive, sun.rise)
    if (light < Math.min(c.minutes, 90)) no(`Dark by ${clockText(Math.round(sun.set))}`)
  }

  // ── Weather ──
  // (sky is the forecast for the day picked; with no day picked it's null
  // and weather neither helps nor hurts)
  const wx = weatherFor(sky, cat, R, bestSeasons(a).includes(season))
  if (wx.out) no(wx.out)
  if (wx.unknown && opp) notes.push('no forecast yet')
  if (wx.good && sky) reasons.push({ f: 'weather', text: `${sky.words}${sky.high != null ? `, ${sky.high}°` : ''}: a good day for it` })
  if (wx.indoorDay && sky) reasons.push({ f: 'weather', text: `${sky.words} out: a good inside pick` })

  // ── Season (the family's best seasons, then the kind of outing) ──
  const seasonScore = seasonFit(a, season)
  const best = bestSeasons(a)
  // Out of season and a poor season for this kind of thing: not now
  if (best.length && !best.includes(season) && cat.season[season] <= 1) no(`Best in ${best.join(', ').toLowerCase()}`)
  if (best.includes(season) && best.length < 4) reasons.push({ f: 'season', text: best.length === 1 ? `Best in ${season.toLowerCase()}` : `Good in ${season.toLowerCase()}` })
  // Only a kind of outing that's at its very best now (fall drives, winter snow)
  else if (cat.season[season] >= 4) reasons.push({ f: 'season', text: `A ${season.toLowerCase()} favorite` })

  // ── Family interest ──
  const fans = interestOf(a)
  const interestScore = fans.length / FAMILY.length
  if (fans.length === FAMILY.length) reasons.push({ f: 'interest', text: 'Everyone wants to go' })
  else if (fans.length) reasons.push({ f: 'interest', text: `${names(fans)} ${fans.length === 1 ? 'wants' : 'want'} to go` })

  // ── Novelty ──
  const recentlyAdded = a.added && daysBetween(a.added, todayStr) <= RECENT_DAYS
  const noveltyScore = isBeen(a) ? 0.2 : 1
  if (!isBeen(a)) reasons.push({ f: 'novelty', text: recentlyAdded ? 'New on the list' : 'Nobody’s been yet' })

  // ── Drive ──
  const driveScore = drive == null ? R.unknown : clamp(1 - (drive - R.driveNear) / (R.driveFar - R.driveNear))
  if (drive != null && drive <= R.driveNear) reasons.push({ f: 'drive', text: `Only ${drive} min away` })

  // ── Cost ──
  const cost = costOf(a)
  const costScore = cost ? R.cost[cost] : R.unknown
  if (cost === 'Free') reasons.push({ f: 'cost', text: 'Free' })

  // ── Variety: a change from the last few outings ──
  const lately = recent.filter(r => daysBetween(r.date, todayStr) <= R.recentOutings)
  const sameKind = lately.filter(r => r.category === cat.id).length
  const samePlace = lately.some(r => r.name && r.name.toLowerCase() === a.name.toLowerCase())
  const varietyScore = samePlace ? 0 : lately.length ? clamp(1 - sameKind / Math.max(2, lately.length)) : R.unknown
  if (lately.length && !sameKind && !samePlace) reasons.push({ f: 'variety', text: 'A change from your last outings' })

  const factors = {
    interest: interestScore, season: seasonScore, weather: wx.score, time: timeScore,
    novelty: noveltyScore, drive: driveScore, cost: costScore, variety: varietyScore,
  }
  const score = Object.entries(R.weights).reduce((sum, [k, w]) => sum + w * factors[k], 0)
  // Best reasons first: by how much that factor added to the score
  reasons.sort((x, y) => R.weights[y.f] * factors[y.f] - R.weights[x.f] * factors[x.f])
  return {
    eligible: !out, out, notes, fit, factors, score,
    reasons: reasons.filter(r => factors[r.f] >= R.minReasonScore || r.f === 'interest'),
    weatherGood: !!wx.good, indoorDay: !!wx.indoorDay,
  }
}
