import { clock } from '../utils/wrestling'
import { whenWords } from '../family/context'
import { shortTime } from '../utils/calendar'

// ── The Family Almanac: which picture, which light ────────────────────
// Pure rules (no React, no images) that decide what the briefing and the
// screensaver look like right now, from things the app already works out:
//   collection   one of eight artwork groups, from the family's day
//                (family/context.js's reading of the calendar and plan)
//   light        sunrise / morning / afternoon / sunset / night, from
//                the sun (scene/sky.js)
//   weather      clear / cloudy / rain / snow / wind / fog, from the
//                forecast words (hooks/useWeather)
//   season       the four landscapes (fall's is "autumn")
// scene/almanacArt.js holds the images these point at.

export const COLLECTIONS = ['everyday', 'relaxation', 'wrestling', 'adventure', 'travel', 'birthday', 'movie', 'celebration']

const DAY_MS = 864e5
const dayDiff = (from, to) => {
  const [y1, m1, d1] = from.split('-').map(Number), [y2, m2, d2] = to.split('-').map(Number)
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / DAY_MS)
}
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s)

// ── Which collection ──
// First match wins, most specific first: a birthday beats a tournament
// beats a trip… and an ordinary day is "everyday".
export function collectionFor(ctx, forced) {
  // ?collection=birthday previews a picture (see scene/sky.js's preview URLs)
  if (COLLECTIONS.includes(forced)) return forced
  const { occasion, tourney, events = [], todayStr, tc = {}, remaining = [], plans = {}, sundayOpen, opportunities = [] } = ctx
  if (occasion?.kind === 'birthday') return 'birthday'
  if (tourney && tourney.state !== 'after') return 'wrestling'
  if (events.some(e => e.kind === 'trip' && e.date >= todayStr && dayDiff(todayStr, e.date) <= 7)) return 'travel'
  if (occasion?.kind === 'holiday' || occasion?.kind === 'season'
    || events.some(e => e.date === todayStr && (e.kind === 'celebration' || e.kind === 'performance'))) return 'celebration'
  const movieEvent = events.some(e => e.date === todayStr && e.kind === 'family' && /movie/i.test(e.title) && !isPast(e, ctx))
  const movieEvening = opportunities.some(o => o.id === 'movie') && (tc.isFriday || tc.isSaturday)
  if (movieEvent || movieEvening) return 'movie'
  if (plans[todayStr] || (sundayOpen && (tc.isFriday || tc.isSaturday || tc.isSunday))) return 'adventure'
  if ((tc.part === 'evening' || tc.part === 'night') && remaining.length === 0) return 'relaxation'
  return 'everyday'
}
const isPast = (e, ctx) => !ctx.remaining.includes(e)

// ── The light ──
// Hours: sun = { h, rise, set } (scene/sky.js's sunState). Half an hour
// before sunrise to 1¼ hours after is "sunrise"; the last hour and three
// quarters of daylight, and 40 minutes after, is "sunset".
export function lightBucket(sun) {
  const { h, rise, set } = sun
  if (h < rise - 0.5 || h > set + 0.7) return 'night'
  if (h < rise + 1.25) return 'sunrise'
  if (h > set - 1.75) return 'sunset'
  return h < 12.5 ? 'morning' : 'afternoon'
}

// ── The weather ──
const WEATHER_PREVIEW = { snow: 'snow', rain: 'rain', cloudy: 'cloudy', clear: 'clear', fog: 'fog', partly: 'cloudy', windy: 'wind', storm: 'rain', freezing: 'clear' }
export function weatherKind(condition, preview) {
  if (preview && WEATHER_PREVIEW[preview]) return WEATHER_PREVIEW[preview]
  const f = String(condition || '').toLowerCase()
  if (/snow|flurr|blizzard/.test(f)) return 'snow'
  if (/rain|shower|drizzle|thunder|sleet|freezing/.test(f)) return 'rain'
  if (/fog|haze|smoke/.test(f)) return 'fog'
  if (/wind|breezy|gust/.test(f)) return 'wind'
  if (/cloud|overcast/.test(f)) return 'cloudy'
  return 'clear'
}

// scene/sky.js says "fall"; the painting is "autumn"
export const landscapeOf = season => (season === 'fall' ? 'autumn' : season)

// What drifts across the screensaver, if anything
export function particleKind({ season, weather, light }) {
  if (weather === 'rain') return 'rain'
  if (weather === 'snow') return 'snow'
  if (weather === 'wind') return 'leaf'
  if (weather === 'fog') return 'fog'
  if (season === 'fall') return 'leaf'
  if (season === 'spring') return 'petal'
  if (season === 'summer' && light === 'night') return 'firefly'
  if (light === 'night' && weather === 'clear') return 'star'
  return 'none'
}

// ── How the picture is lit ──
// A tint over the painted sky, and a veil for the weather. Both are plain
// CSS values, set when the light or weather changes (never per frame).
export const LIGHT_FILTER = {
  sunrise: 'brightness(.92) saturate(1.1)',
  morning: 'brightness(1.06) saturate(.85)',
  afternoon: 'brightness(1.15) saturate(.82)',
  sunset: 'brightness(.98) saturate(1.1)',
  night: 'brightness(.42) saturate(.62)',
}
export const LIGHT_WASH = {
  sunrise: 'linear-gradient(135deg,#efab502a,transparent 65%)',
  morning: 'transparent',
  afternoon: 'transparent',
  sunset: 'linear-gradient(135deg,#a943251c,transparent 60%)',
  night: 'linear-gradient(#101b4b55,#11173522)',
}
export const WEATHER_VEIL = {
  clear: 'transparent',
  cloudy: '#63718240',
  rain: '#33465b54',
  snow: '#a5bdd21a',
  wind: 'transparent',
  fog: 'linear-gradient(0deg,#e5e3df50, #e3e5e18c 44%,transparent 80%)',
}

// Where the collection's picture sits on the rock shelf of each landscape
// (percent of the 16:9 scene)
export const SHELF = {
  width: { everyday: 23, relaxation: 31, wrestling: 31, adventure: 29, travel: 26, birthday: 24, movie: 30, celebration: 30 },
  left: { spring: 12, summer: 13, autumn: 12, winter: 12 },
  baseline: { spring: 72, summer: 73, autumn: 72, winter: 75 },
}

// ── What the hero says ──
// { kicker, title, desc, time, detail, prep, action } for the collection.
// The words come from the family's real day; the generic lines are what
// a collection says when there's nothing more specific. `action` is
// { label, to: { tab, intent } | { event } | { day } } — the page decides
// how to follow it.
export function heroFor(ctx, id = collectionFor(ctx)) {
  const { tourney, occasion, headline, todayStr, tomorrowStr, events = [], remaining = [], plans = {}, opportunities = [], focus = [] } = ctx
  const hero = { id, kicker: '', title: '', desc: '', time: '', detail: '', prep: null, action: null, occasion: '' }

  // A collection the day has nothing for (only when previewing one by URL)
  // says its generic line instead of reaching for data that isn't there
  if (id === 'wrestling' && tourney) {
    const where = String(tourney.t.location || '').split(',')[0].trim()
    const d = tourney.d || {}
    hero.kicker = tourney.today ? "Today's tournament" : "Tomorrow's tournament"
    hero.title = `${tourney.today ? 'Today' : 'Tomorrow'} we're headed to ${where || 'the tournament'}.`
    hero.desc = tourney.name
    if (tourney.leave) hero.time = `Leave by ${tourney.leave.estimated ? '~' : ''}${tourney.leave.time}`
    hero.detail = [d.weighIn && `Weigh-in ${clock(d.weighIn)}`, d.driver && `${d.driver.split(',').join(' & ')} driving`].filter(Boolean).join(' · ')
    hero.prep = tourney.prep || null
    hero.action = { label: 'Tournament prep →', to: { tab: 'wrestling', intent: `prep:${tourney.t.key}` } }
    return withOccasion(hero, occasion, id)
  }
  if (id === 'wrestling') {
    hero.kicker = 'Wrestling'
    hero.title = 'Time on the mat.'
    hero.desc = 'Practice, meets and tournaments.'
    hero.action = { label: 'Tournament prep →', to: { tab: 'wrestling' } }
    return hero
  }
  if (id === 'birthday') {
    hero.kicker = 'A special day'
    hero.title = occasion?.text || 'Happy Birthday!'
    hero.desc = 'Make today a little extra special.'
    hero.detail = 'Cake, wishes and family time.'
    hero.action = { label: 'See wishlists →', to: { tab: 'wishlists' } }
    return hero
  }
  if (id === 'travel') {
    const trip = events.find(e => e.kind === 'trip' && e.date >= todayStr && dayDiff(todayStr, e.date) <= 7)
    hero.kicker = 'A trip on the horizon'
    hero.title = 'Adventure awaits.'
    hero.desc = trip ? `${cap(trip.title)} · ${whenWords(trip.date, todayStr)}` : 'A family getaway is coming up.'
    hero.detail = 'Check the plan before you leave.'
    if (trip) hero.action = { label: 'Trip details →', to: { event: trip } }
    return withOccasion(hero, occasion, id)
  }
  if (id === 'celebration') {
    const party = events.find(e => e.date === todayStr && (e.kind === 'celebration' || e.kind === 'performance'))
    hero.kicker = 'Something to celebrate'
    hero.title = occasion ? occasion.text : party ? cap(party.title) : 'Here’s to good times.'
    hero.desc = occasion && party ? cap(party.title) : 'A special occasion with the family.'
    hero.detail = 'Enjoy being together.'
    if (party) hero.action = { label: 'See event details →', to: { event: party } }
    return hero
  }
  if (id === 'movie') {
    const opp = opportunities.find(o => o.id === 'movie')
    hero.kicker = 'Family time'
    hero.title = 'A cozy night in.'
    hero.desc = opp ? opp.text : 'Popcorn, blankets and a good movie.'
    hero.detail = 'Make some time together.'
    hero.action = { label: 'Choose a movie →', to: { tab: 'unwind', intent: 'watch' } }
    return withOccasion(hero, occasion, id)
  }
  if (id === 'adventure') {
    const plan = plans[todayStr]
    hero.kicker = plan ? "Today's adventure" : 'An open day'
    hero.title = plan ? plan : (ctx.tc?.isSunday ? 'Today is yours.' : 'Sunday is yours.')
    hero.desc = plan ? 'Have a wonderful time.' : (opportunities.find(o => o.id === 'sunday')?.text || 'A whole day to do something together.')
    hero.action = plan ? { label: 'See outings →', to: { tab: 'outings' } } : { label: 'Find an adventure →', to: { tab: 'outings', intent: 'plan-sunday' } }
    return withOccasion(hero, occasion, id)
  }
  if (id === 'relaxation') {
    hero.kicker = 'A quiet evening'
    hero.title = 'You’re done for today.'
    hero.desc = headline?.text || 'Enjoy your evening.'
    hero.detail = 'Tomorrow can wait.'
    hero.action = ctx.tomorrow?.length ? { label: 'See tomorrow →', to: { day: tomorrowStr } } : null
    return withOccasion(hero, occasion, id)
  }
  // Everyday: the headline is the day's one line
  hero.kicker = 'Today’s rhythm'
  hero.title = headline?.text || 'Here’s what’s happening today.'
  hero.desc = focus[0]?.text || ''
  hero.detail = remaining.length ? 'One thing at a time.' : ''
  hero.action = remaining.length || events.some(e => e.date === todayStr) ? { label: 'See today →', to: { day: todayStr } } : null
  return withOccasion(hero, occasion, id)
}

// A holiday or season start that the collection didn't already say
function withOccasion(hero, occasion, id) {
  if (occasion && !['birthday', 'celebration'].includes(id)) hero.occasion = occasion.text
  return hero
}

// ── The day cards in the week ahead ──
// One short tag per day: the big thing, the single thing, "Busy · 3
// events" or "Open day". `tone` colors it (peach / green / pink).
export function dayTag(day) {
  const events = day.events || []
  const big = events.find(e => e.major)
  if (big) {
    const leave = big.leave ? ` · leave ${big.leave}` : ''
    return { text: `${cap(big.title)}${leave}`, tone: 'major' }
  }
  const lively = events.filter(e => !e.routine)
  if (events.length >= 3 || lively.length >= 2) return { text: `Busy · ${events.length} events`, tone: 'busy' }
  if (events.length === 0) return day.plan ? { text: day.plan, tone: 'plan' } : { text: 'Open day', tone: 'open' }
  const e = events[0]
  const when = e.time ? ` · ${shortTime(e.time)}` : ''
  return { text: `${cap(e.title)}${when}`, tone: 'normal' }
}
