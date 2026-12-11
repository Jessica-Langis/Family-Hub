import { useState, useEffect } from 'react'
import { WEATHER_CONFIG } from '../api/scripts'
import { cacheGet, cacheSet } from '../utils/cache'
import { dateParts, DAY_ABBR } from '../utils/calendar'

const NWS_HEADERS = { 'User-Agent': 'HomeBaseApp (home-base)' }

// The NWS "points" lookup just resolves lat/lon → forecast office grid —
// for a fixed home location that answer never changes, so there's no
// reason to re-fetch it every single page load. Cache it for a month.
const POINTS_TTL_MS   = 30 * 24 * 60 * 60 * 1000
// The actual forecast does change — refresh at most every 30 min, but show
// the last cached forecast instantly instead of a loading spinner while
// the fresh one comes in (stale-while-revalidate).
const FORECAST_TTL_MS = 30 * 60 * 1000

// Always fetches the full week (At a Glance shows a forecast per day in
// its 7-day strip); the top bar trims to what it shows itself. "v2"
// because each day now carries its date — older cached entries didn't.
const FORECAST_DAYS = 7

function forecastCacheKey() {
  const { lat, lon } = WEATHER_CONFIG
  return `nws_forecast_v2_${lat},${lon}`
}

function nwsToIcon(shortForecast) {
  if (!shortForecast) return '🌡️'
  const f = shortForecast.toLowerCase()
  if (f.includes('thunderstorm') || f.includes('thunder'))              return '⛈️'
  if (f.includes('blizzard')     || f.includes('heavy snow'))           return '❄️'
  if (f.includes('snow shower')  || f.includes('snow and'))             return '🌨️'
  if (f.includes('snow'))                                                return '🌨️'
  if (f.includes('freezing')     || f.includes('sleet') || f.includes('wintry')) return '🌧️'
  if (f.includes('heavy rain')   || f.includes('rain shower'))          return '🌧️'
  if (f.includes('showers')      || f.includes('rain'))                 return '🌧️'
  if (f.includes('drizzle'))                                             return '🌦️'
  if (f.includes('fog')          || f.includes('haze') || f.includes('smoke')) return '🌫️'
  if (f.includes('windy')        || f.includes('breezy'))               return '💨'
  if (f.includes('mostly cloudy') || f.includes('partly cloudy'))       return '⛅'
  if (f.includes('overcast')     || f.includes('cloudy'))               return '☁️'
  if (f.includes('mostly sunny') || f.includes('partly sunny'))         return '🌤️'
  if (f.includes('sunny')        || f.includes('clear'))                return '☀️'
  return '🌡️'
}

// A short label for the top bar's day boxes. NWS strings can run long
// ("Slight Chance Rain And Snow then Chance Rain And Snow"), which wraps
// to five lines and makes the whole bar taller. Short ones are kept as-is;
// long ones become the kinds of precipitation in the order they appear
// ("Rain & Snow"), or the first part of the day if there's none
// ("Mostly Sunny then Partly Cloudy" → "Mostly Sunny").
const PRECIP = [
  ['T-storms',  /thunder/],
  ['Ice',       /freezing (rain|drizzle)|sleet|wintry|ice pellet/],
  ['Snow',      /snow|flurr|blizzard/],
  // "Snow Showers" is snow; "Freezing Rain" is ice
  ['Rain',      /(?<!freezing )(rain|drizzle)|(?<!snow )shower/],
  ['Fog',       /fog|haze|smoke/],
]
export function shortCondition(text) {
  if (!text) return ''
  if (text.length <= 14 && !/ then /i.test(text)) return text
  const f = text.toLowerCase()
  const found = PRECIP
    .map(([label, re]) => ({ label, at: f.search(re) }))
    .filter(p => p.at >= 0)
    .sort((a, b) => a.at - b.at)
    .slice(0, 2)
    .map(p => p.label)
  if (found.length) return found.join(' & ')
  return text.split(/ then /i)[0]
}

// One forecast request at a time for the whole app — the top bar and At a
// Glance's 7-day strip both use this hook, and on a cold cache they'd
// otherwise each hit NWS at the same moment.
let inflight = null

// No home location (VITE_WEATHER_LAT/LON not set — e.g. the GitHub test
// build, which has no secrets): no forecast, rather than asking the
// weather service about 0,0 and getting a 404 every half hour.
export const hasHomeLocation = () => !!(WEATHER_CONFIG.lat || WEATHER_CONFIG.lon)

function getForecast() {
  if (!hasHomeLocation()) return Promise.resolve([])
  const cached = cacheGet(forecastCacheKey(), FORECAST_TTL_MS)
  if (cached) return Promise.resolve(cached)
  if (!inflight) inflight = fetchForecast().finally(() => { inflight = null })
  return inflight
}

async function fetchForecast() {
  const forecastKey = forecastCacheKey()
  const { lat, lon } = WEATHER_CONFIG

  // Step 1 — resolve the NWS grid for this lat/lon. This never
  // changes for a fixed home location, so skip the round trip
  // entirely once we've resolved it once.
  const pointsKey = `nws_points_${lat},${lon}`
  let forecastUrl = cacheGet(pointsKey, POINTS_TTL_MS)
  if (!forecastUrl) {
    const pointsRes = await fetch(
      `https://api.weather.gov/points/${lat},${lon}`,
      { headers: NWS_HEADERS }
    )
    if (!pointsRes.ok) throw new Error(`NWS points ${pointsRes.status}`)
    const pointsData = await pointsRes.json()
    forecastUrl = pointsData.properties?.forecast
    if (!forecastUrl) throw new Error('No forecast URL from NWS')
    cacheSet(pointsKey, forecastUrl)
  }

  // Step 2 — fetch the daily forecast periods
  const fxRes  = await fetch(forecastUrl, { headers: NWS_HEADERS })
  if (!fxRes.ok) throw new Error(`NWS forecast ${fxRes.status}`)
  const fxData = await fxRes.json()
  const periods = fxData.properties?.periods
  if (!periods?.length) throw new Error('No forecast periods')

  // Build date → { high, low, icon, condition } from periods
  // NWS splits into daytime (high) and nighttime (low) half-day periods
  const byDate = new Map()
  for (const p of periods) {
    const dateStr = p.startTime.slice(0, 10)
    if (!byDate.has(dateStr)) byDate.set(dateStr, {})
    const entry = byDate.get(dateStr)
    if (p.isDaytime) {
      entry.high      = p.temperature
      entry.icon      = nwsToIcon(p.shortForecast)
      entry.condition = p.shortForecast
    } else {
      entry.low = p.temperature
      // If today's first period is overnight (afternoon already passed),
      // use night period for icon fallback
      if (entry.icon == null) {
        entry.icon      = nwsToIcon(p.shortForecast)
        entry.condition = p.shortForecast
      }
    }
  }

  const today    = new Date(); today.setHours(0, 0, 0, 0)

  const result = []
  for (let i = 0; result.length < FORECAST_DAYS && i < 8; i++) {
    const d       = new Date(today)
    d.setDate(d.getDate() + i)
    const dateStr = dateParts(d)
    const entry   = byDate.get(dateStr)
    if (!entry) continue

    const hi   = entry.high != null ? `${entry.high}°` : '—'
    const lo   = entry.low  != null ? `${entry.low}°`  : '—'
    const temp = `${hi} / ${lo}`

    result.push({
      date:      dateStr,
      name:      i === 0 ? 'Today' : DAY_ABBR[d.getDay()],
      high:      entry.high ?? null,
      low:       entry.low  ?? null,
      icon:      entry.icon      ?? '🌡️',
      temp,
      condition: entry.condition ?? '',
    })
  }

  cacheSet(forecastKey, result)
  return result
}

export function useWeather() {
  const [days,    setDays]    = useState(() => cacheGet(forecastCacheKey()) || [])
  const [loading, setLoading] = useState(() => !cacheGet(forecastCacheKey()))
  const [error,   setError]   = useState(null)

  useEffect(() => {
    let alive = true
    const load = () => getForecast()
      .then(result => { if (alive) { setDays(result); setError(null) } })
      .catch(e => { if (alive) setError(e.message) })
      .finally(() => { if (alive) setLoading(false) })

    load()
    // A wall kiosk stays open for days: re-check every FORECAST_TTL so the
    // forecast (and which day is "Today") keeps up. Cheap when the cache
    // is still fresh — getForecast doesn't touch the network then.
    const id = setInterval(load, FORECAST_TTL_MS)
    return () => { alive = false; clearInterval(id) }
  }, [])

  return { days, loading, error }
}
