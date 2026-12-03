// ── Sun, sky and season for the family scene ─────────────────────────
// The scene in the top bar and on the screensaver follows the real day:
// the sun rises and sets on time for home (from VITE_WEATHER_LAT/LON),
// the sky blends through night, dusk, sunset, golden hour, afternoon and
// midday, and the season comes from the month.
//
// Preview anything with URL parameters (handy for checking the look):
//   ?season=winter|spring|summer|fall   ?hour=17.5   ?weather=snow|rain|cloudy|clear|fog|windy|storm|freezing
//   ?scene=wrestling|cook|outings|make|nest|play|all   ?moment=garbage,tournament,bags,birthday,december,halloween,july4
//   ?moon=new|crescent|first|gibbous|full|last (or the moon's age in days, 0–29.5)
//   ?saver=1 (open the screensaver now)   ?idle=20 (screensaver after 20 seconds)
import { WEATHER_CONFIG } from '../api/scripts'

let params = null
export function preview(name) {
  if (!params) { try { params = new URLSearchParams(window.location.search) } catch { params = new URLSearchParams() } }
  return params.get(name)
}

// ── Color helpers ──
export const lerp = (a, b, f) => a + (b - a) * f
export const clamp01 = v => Math.max(0, Math.min(1, v))
export const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f))
export const rgb = (c, a) => (a == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`)
export const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
export function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Season by month: winter Nov–Feb, spring Mar–May, summer Jun–Aug, fall Sep–Oct ──
const SEASONS = ['winter', 'spring', 'summer', 'fall']
export function seasonOf(d = new Date()) {
  const f = preview('season')
  if (SEASONS.includes(f)) return f
  const m = d.getMonth()
  return m >= 10 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'fall'
}

// ── Sunrise and sunset ──
// NOAA's approximation from home's latitude/longitude, in the device's
// local time. Without coordinates, a month-by-month table for the
// Wenatchee valley stands in.
const SUNTAB = [[7.6, 16.6], [7.1, 17.3], [6.7, 18.6], [6.4, 19.7], [5.6, 20.3], [5.2, 20.8], [5.4, 20.7], [6.0, 20.1], [6.7, 19.1], [7.4, 18.1], [6.9, 16.6], [7.5, 16.2]]
const RAD = Math.PI / 180
function noaa(d, lat, lon) {
  const start = Date.UTC(d.getFullYear(), 0, 1)
  const n = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 864e5) + 1
  const g = 2 * Math.PI / 365 * (n - 1)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const cosHa = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl)
  if (cosHa < -1 || cosHa > 1) return null
  const ha = Math.acos(cosHa) / RAD
  const base = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const local = mins => { const t = new Date(base + mins * 60000); return t.getHours() + t.getMinutes() / 60 }
  return { rise: local(720 - 4 * (lon + ha) - eq), set: local(720 - 4 * (lon - ha) - eq) }
}
export function sunTimes(d) {
  const { lat, lon } = WEATHER_CONFIG
  const m = d.getMonth()
  const maxE = 0.42 + 0.55 * (1 - Math.abs(m - 5.5) / 6)
  const calc = lat && lon ? noaa(d, lat, lon) : null
  if (calc) return { ...calc, maxE }
  const nx = (m + 1) % 12, f = (d.getDate() - 1) / 31
  const a = SUNTAB[m], b = SUNTAB[nx]
  return { rise: a[0] + (b[0] - a[0]) * f, set: a[1] + (b[1] - a[1]) * f, maxE }
}

// e: how high the sun is (negative after dark); t: 0 at sunrise → 1 at sunset
export function sunState(d) {
  const st = sunTimes(d), h = d.getHours() + d.getMinutes() / 60
  let e, t = 0
  if (h >= st.rise && h <= st.set) { t = (h - st.rise) / (st.set - st.rise); e = Math.sin(Math.PI * t) * st.maxE }
  else { const dist = h > st.set ? h - st.set : st.rise - h; e = -Math.min(0.35, dist * 0.25); t = h > st.set ? 1 : 0 }
  return { e, t, h, ...st }
}

// Sky keyframes by sun height: night, deep dusk, sunset, golden hour,
// afternoon, midday. Ridges and trees take their colors from the same blend.
const SKY = [
  { e: -0.35, top: [10, 16, 42], bot: [30, 40, 80], far: [40, 50, 92], mid: [27, 35, 70], near: [15, 21, 44], snow: [120, 130, 170] },
  { e: -0.12, top: [36, 38, 92], bot: [196, 104, 112], far: [104, 88, 138], mid: [62, 56, 100], near: [30, 30, 56], snow: [200, 170, 200] },
  { e: 0, top: [70, 92, 160], bot: [245, 160, 92], far: [150, 120, 150], mid: [88, 82, 112], near: [40, 48, 56], snow: [250, 205, 190] },
  { e: 0.18, top: [96, 146, 196], bot: [248, 208, 140], far: [140, 150, 170], mid: [86, 110, 116], near: [42, 66, 56], snow: [255, 236, 214] },
  { e: 0.45, top: [84, 146, 206], bot: [206, 228, 236], far: [150, 176, 196], mid: [98, 134, 136], near: [48, 78, 60], snow: [245, 248, 250] },
  { e: 1, top: [70, 140, 210], bot: [200, 230, 244], far: [156, 184, 204], mid: [100, 140, 140], near: [50, 82, 62], snow: [250, 252, 255] },
]
export function palette(e) {
  let i = 0
  while (i < SKY.length - 2 && e > SKY[i + 1].e) i++
  const A = SKY[i], B = SKY[i + 1], f = clamp01((e - A.e) / (B.e - A.e))
  const o = {}
  for (const k of ['top', 'bot', 'far', 'mid', 'near', 'snow']) o[k] = A[k].map((v, j) => Math.round(lerp(v, B[k][j], f)))
  return o
}

// ── The moon ──
// Phase from the real lunar cycle (days since a known new moon, mod the
// 29.53-day month). Where it is in the sky follows from the phase: the
// moon crosses the sky about 50 minutes later each day, high at noon when
// new, at midnight when full, at sunset at first quarter. It's up for
// roughly 12 hours around that, so some nights it rises late or has
// already set — like the real one.
const SYNODIC = 29.530588853
const KNOWN_NEW = Date.UTC(2000, 0, 6, 18, 14)
const PHASES = [[1.85, 'New moon'], [5.54, 'Waxing crescent'], [9.23, 'First quarter moon'], [12.92, 'Waxing gibbous moon'], [16.61, 'Full moon'], [20.3, 'Waning gibbous moon'], [23.99, 'Last quarter moon'], [27.68, 'Waning crescent'], [99, 'New moon']]
const MOON_PREVIEW = { new: 0.5, crescent: 4, first: 7.4, gibbous: 11, full: 14.8, waning: 18.5, last: 22.1, old: 26 }
export function moonState(d) {
  let age = ((d.getTime() - KNOWN_NEW) / 864e5) % SYNODIC
  if (age < 0) age += SYNODIC
  const f = preview('moon')
  if (f != null) { const n = MOON_PREVIEW[f] ?? parseFloat(f); if (n >= 0 && n < SYNODIC) age = n }
  const phase = age / SYNODIC
  const illum = (1 - Math.cos(2 * Math.PI * phase)) / 2
  const h = d.getHours() + d.getMinutes() / 60
  const transit = (12 + phase * 24) % 24
  const dh = ((h - transit + 36) % 24) - 12
  const up = Math.abs(dh) < 6.2
  return {
    age, phase, illum, waxing: phase < 0.5,
    name: PHASES.find(([lim]) => age < lim)[1],
    up, t: (dh + 6.2) / 12.4, alt: up ? Math.cos(dh / 6.2 * Math.PI / 2) : 0,
  }
}

// The app's "now". Normally the real time; with ?now=2026-12-05T08:30 it
// starts at that moment and runs on from there, so every screen (the
// clock, the scene, At a Glance, the screensaver) can be previewed at any
// time of any day.
const STARTED = Date.now()
export function appNow() {
  const p = preview('now')
  const d = p ? new Date(p) : null
  return d && !isNaN(d) ? new Date(d.getTime() + (Date.now() - STARTED)) : new Date()
}

// The sky right now (or at ?hour=), recomputed at most every 20 seconds.
// evening: golden hour on — the page shifts to its evening colors and
// lights start to glow; it's not just "after sunset".
let cached = null
export function getSky(now = Date.now()) {
  if (cached && now - cached.at < 20000) return cached
  const d = appNow()
  const ph = parseFloat(preview('hour'))
  if (ph >= 0 && ph < 24) d.setHours(Math.floor(ph), Math.round((ph % 1) * 60), 0, 0)
  const sun = sunState(d)
  cached = { at: now, date: d, sun, moon: moonState(d), pal: palette(sun.e), season: seasonOf(d), evening: sun.e < 0.06 }
  return cached
}

export function fmtClock(h) {
  let hh = Math.floor(h), mm = Math.round((h - hh) * 60)
  if (mm === 60) { hh++; mm = 0 }
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`
}

// "Sunset 4:12 PM · 3 hr 12 min of light left", or after dark
// "Sun's down · sunrise 7:30 AM · Waxing gibbous moon"
export function sunLine(sky = getSky()) {
  const s = sky.sun, moon = sky.moon.up && sky.moon.illum > 0.03 ? ` · ${sky.moon.name}` : ''
  if (s.h < s.rise) return { night: true, text: `Sunrise at ${fmtClock(s.rise)}${moon}` }
  if (s.h > s.set) {
    const tomorrow = sunTimes(new Date(sky.date.getTime() + 864e5))
    return { night: true, text: `Sun's down · sunrise ${fmtClock(tomorrow.rise)}${moon}` }
  }
  const left = s.set - s.h, hrs = Math.floor(left), mins = Math.round((left - hrs) * 60)
  return { night: false, text: `Sunset ${fmtClock(s.set)} · ${hrs ? `${hrs} hr ` : ''}${mins} min of light left` }
}

// ── Pause the top bar's scene while the screensaver's is up ──
let saverOpen = false
const listeners = new Set()
export const isSaverOpen = () => saverOpen
export function setSaverOpen(v) { saverOpen = v; listeners.forEach(fn => fn()) }
export function onSaverChange(fn) { listeners.add(fn); return () => listeners.delete(fn) }
