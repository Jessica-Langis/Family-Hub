import { useEffect, useLayoutEffect } from 'react'
import { lerp, clamp01, mix, rgb, hex, palette, getSky, preview, seasonOf } from './sky'
import useFamilyContext from '../family/useFamilyContext'
import { useWeather } from '../hooks/useWeather'

// ── The environment: one shared state for the world and the interface ──
// Season, light (from the sun), weather (from the forecast) and the family's
// occasion decide how the living world is painted AND how every page looks.
// There is no fixed decorative theme: `uiPalette()` gives the interface
// colors, `worldPalette()` gives the scene colors, both from the same state.
//
// Pure functions first (tested in environment.test.js), then the hook that
// writes the result onto <html> once a minute.

// ── Light, weather, particles ──
// Half an hour before sunrise to 1¼ hours after is "sunrise"; the last hour
// and three quarters of daylight, and 40 minutes after, is "sunset".
export function lightBucket(sun) {
  const { h, rise, set } = sun
  if (h < rise - 0.5 || h > set + 0.7) return 'night'
  if (h < rise + 1.25) return 'sunrise'
  if (h > set - 1.75) return 'sunset'
  return h < 12.5 ? 'morning' : 'afternoon'
}

const WEATHER_PREVIEW = { snow: 'snow', rain: 'rain', cloudy: 'cloudy', clear: 'clear', fog: 'fog', partly: 'cloudy', windy: 'wind', storm: 'rain', freezing: 'clear' }
export function weatherKind(condition, forced) {
  if (forced && WEATHER_PREVIEW[forced]) return WEATHER_PREVIEW[forced]
  const f = String(condition || '').toLowerCase()
  if (/snow|flurr|blizzard/.test(f)) return 'snow'
  if (/rain|shower|drizzle|thunder|sleet|freezing/.test(f)) return 'rain'
  if (/fog|haze|smoke/.test(f)) return 'fog'
  if (/wind|breezy|gust/.test(f)) return 'wind'
  if (/cloud|overcast/.test(f)) return 'cloudy'
  return 'clear'
}

// What drifts across the world, if anything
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

// ── Appearance: auto, or the family's own choice ──
export const APPEARANCES = ['auto', 'day', 'night']
const KEY = 'hb-appearance'
export function getAppearance() {
  const p = preview('appearance')
  if (APPEARANCES.includes(p)) return p
  try { const v = localStorage.getItem(KEY); return APPEARANCES.includes(v) ? v : 'auto' } catch { return 'auto' }
}
export function setAppearance(v) {
  try { localStorage.setItem(KEY, v) } catch { /* private mode: it just won't stick */ }
  window.dispatchEvent(new Event('hb-appearance'))
}

// ── The state ──
// sun: sky.js's sunState. override: 'auto' | 'day' | 'night'.
export function envState({ sun, season, weather = 'clear', occasion = null, override = 'auto' }) {
  const light = lightBucket(sun)
  const auto = sun.e >= 0.08 ? 'day' : 'night'
  const mode = override === 'day' || override === 'night' ? override : auto
  return { season, light, weather, mode, e: sun.e, occasion: occasion?.kind || '', override }
}

// ── Interface colors ──
// Eight hand-picked palettes (day/night × four seasons); each clears 4.5:1
// for text on its surface, for accents as text, and for on-accent text.
// A family occasion swaps one restrained accent (birthday pink, holiday red).
const DAY = {
  winter: { bg: '#e4ecf2', surface: '#f7fafc', surface2: '#dde7ee', border: '#aebfcd', accent: '#1f5f8b', text: '#17232d', muted: '#43566a' },
  spring: { bg: '#e8f1e4', surface: '#f8fbf5', surface2: '#dfebd9', border: '#b3c8aa', accent: '#2c6a3a', text: '#1b2a1d', muted: '#45604a' },
  summer: { bg: '#f2edda', surface: '#fffcf3', surface2: '#ece5cd', border: '#cdbf98', accent: '#8f4a08', text: '#2a2414', muted: '#574d30' },
  fall:   { bg: '#efe5d9', surface: '#fcf8f2', surface2: '#e9dccd', border: '#cdb9a2', accent: '#9a3b10', text: '#2b1f16', muted: '#5a4636' },
}
const NIGHT = {
  winter: { bg: '#0f1822', surface: '#1b2a39', surface2: '#152230', border: '#3b5368', accent: '#8fc7f0', text: '#e8f0f7', muted: '#b4c4d2' },
  spring: { bg: '#111a15', surface: '#1d2b23', surface2: '#17241c', border: '#3a5445', accent: '#a6dc9c', text: '#e9f2ea', muted: '#b3c6b6' },
  summer: { bg: '#18170f', surface: '#292619', surface2: '#211f14', border: '#524c2e', accent: '#f0c070', text: '#f4efdf', muted: '#c9c1a4' },
  fall:   { bg: '#1a1411', surface: '#2a201a', surface2: '#221a15', border: '#58443a', accent: '#f2a56c', text: '#f6ece2', muted: '#cdb9a8' },
}
const ACCENTS_DAY = { accent2: '#1d6a8a', accent3: '#1b6890', accent4: '#a3285a', accent5: '#b0361f', accent6: '#3f6a1c', danger: '#b3261e', dangerFill: '#b3261e', onAccent: '#ffffff' }
const ACCENTS_NIGHT = { accent2: '#9fcbe0', accent3: '#87ceeb', accent4: '#f5b8ce', accent5: '#f2a095', accent6: '#b5c47e', danger: '#f2a095', dangerFill: '#b3382c', onAccent: '#0f1117' }
const OCCASION_ACCENT = {
  day:   { birthday: '#a3285a', holiday: '#a8281f' },
  night: { birthday: '#f5b8ce', holiday: '#f2a095' },
}

export function uiPalette({ season, mode, occasion = '' }) {
  const base = (mode === 'night' ? NIGHT : DAY)[season] || DAY.winter
  const acc = mode === 'night' ? ACCENTS_NIGHT : ACCENTS_DAY
  const accent = OCCASION_ACCENT[mode][occasion] || base.accent
  return { ...base, ...acc, accent }
}

// CSS custom properties for the interface (applied to <html>)
export function uiVars(p, mode) {
  const night = mode === 'night'
  return {
    '--bg': p.bg, '--surface': p.surface, '--surface2': p.surface2, '--border': p.border,
    '--accent': p.accent, '--accent2': p.accent2, '--accent3': p.accent3, '--accent4': p.accent4,
    '--accent5': p.accent5, '--accent6': p.accent6,
    '--danger': p.danger, '--danger-fill': p.dangerFill, '--on-accent': p.onAccent,
    '--text': p.text, '--muted': p.muted,
    '--person-tori': p.accent4, '--person-nova': p.accent3, '--person-mom': night ? '#c3a6f0' : '#6c47ad',
    '--person-dad': night ? '#f0a868' : '#9a5412', '--person-other': p.accent6,
    '--page-bg': night
      ? `linear-gradient(180deg, ${p.bg}, ${p.surface2})`
      : `linear-gradient(180deg, ${p.surface}, ${p.bg})`,
    '--veil': night ? 'rgba(6,10,16,.72)' : 'rgba(20,28,36,.45)',
  }
}

// ── Contrast (used by the tests, and handy when adding a palette) ──
const chan = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
export const luminance = h => { const [r, g, b] = hex(h); return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b) }
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

// ── The world's colors ──
// Base colors per season in full daylight; `light` then dims and tints them
// for the hour (warm at sunrise and sunset, blue at night) and the weather
// greys them. Everything is a CSS variable on the world's wrapper, so the
// drawing itself never changes when the light does.
const SEASON = {
  winter: { grass: [146, 182, 140], grass2: [130, 168, 128], leaf: [58, 104, 84], leaf2: [44, 84, 68], bare: [112, 96, 84], orchard: [120, 104, 92], field: [196, 206, 190], snow: 0.45, cap: 0.85, bloom: [160, 60, 70] },
  spring: { grass: [132, 190, 96], grass2: [112, 172, 84], leaf: [104, 176, 90], leaf2: [86, 152, 76], bare: [112, 92, 76], orchard: [244, 206, 220], field: [150, 196, 110], snow: 0, cap: 0.6, bloom: [240, 150, 180] },
  summer: { grass: [112, 174, 72], grass2: [94, 158, 62], leaf: [64, 146, 62], leaf2: [48, 124, 52], bare: [112, 92, 76], orchard: [92, 156, 66], field: [176, 178, 108], snow: 0, cap: 0.25, bloom: [250, 196, 70] },
  fall:   { grass: [168, 168, 84], grass2: [150, 152, 74], leaf: [214, 140, 52], leaf2: [188, 92, 44], bare: [112, 92, 76], orchard: [220, 130, 50], field: [196, 170, 100], snow: 0, cap: 0.4, bloom: [210, 100, 50] },
}
const LIGHT_KEYS = [
  { e: -0.3, k: 0.46, tint: [30, 50, 110], a: 0.46 },
  { e: -0.12, k: 0.62, tint: [100, 84, 150], a: 0.26 },
  { e: 0, k: 0.84, tint: [255, 160, 100], a: 0.2 },
  { e: 0.18, k: 0.95, tint: [255, 200, 140], a: 0.08 },
  { e: 0.4, k: 1, tint: [255, 255, 255], a: 0 },
]
function lightAt(e) {
  const K = LIGHT_KEYS
  if (e <= K[0].e) return K[0]
  if (e >= K[K.length - 1].e) return K[K.length - 1]
  let i = 0
  while (e > K[i + 1].e) i++
  const f = clamp01((e - K[i].e) / (K[i + 1].e - K[i].e))
  return { k: lerp(K[i].k, K[i + 1].k, f), a: lerp(K[i].a, K[i + 1].a, f), tint: mix(K[i].tint, K[i + 1].tint, f) }
}
const WEATHER_GREY = { clear: 0, wind: 0.05, cloudy: 0.3, rain: 0.42, snow: 0.3, fog: 0.5 }

// Each building has a "look" (siding, trim, roof, door, as plain RGB from
// scene/world/property.js). They are lit exactly like everything else, so a
// green house with navy trim stays green with navy trim at noon, at dusk
// and in snow; only the light on it changes.
// How much snow is lying around (0..1): some all winter, much more while it
// snows, a little if it snows out of season. Roofs, lawns, hedges and the
// edges of things use it; evergreens and house colors keep their own.
export function snowCover({ season, weather }) {
  const base = season === 'winter' ? 0.45 : 0
  return clamp01(base + (weather === 'snow' ? (season === 'winter' ? 0.4 : 0.55) : 0))
}

export function worldPalette({ season, e, weather = 'clear', looks = {} }) {
  const S = SEASON[season] || SEASON.summer
  const L = lightAt(e)
  const grey = WEATHER_GREY[weather] ?? 0
  const lit = (c, f = 1) => {
    const dim = c.map(v => Math.min(255, v * L.k * f))
    const tinted = mix(dim, L.tint.map(v => v * L.k), L.a)
    return grey ? mix(tinted, [150, 158, 166].map(v => v * L.k), grey * 0.6) : tinted
  }
  const sky = palette(e)
  const skyG = c => (grey ? mix(c, weather === 'fog' ? [196, 200, 204].map(v => v * Math.max(0.35, L.k)) : [128, 138, 150].map(v => v * Math.max(0.35, L.k)), grey) : c)
  const snow = snowCover({ season, weather })
  const groundBase = mix(S.grass, [238, 243, 247], snow * 0.7)
  const ground2 = mix(S.grass2, [230, 237, 243], snow * 0.7)
  const white = (c, k) => mix(c, [236, 240, 244], snow * k)   // pavement under snow, still lighter or darker than the street
  const road = mix([86, 92, 102], [140, 146, 154], snow * 0.25)
  const night = clamp01((0.08 - e) / 0.2)       // 0 by day → 1 deep night
  const twilight = clamp01(1 - Math.abs(e) / .23) * (1 - grey)
  const visibility = clamp01(1 - grey * 2.4)
  const o = {
    '--w-sky-top': rgb(skyG(sky.top)), '--w-sky-bot': rgb(skyG(sky.bot)),
    '--w-far': rgb(skyG(sky.far)), '--w-mid': rgb(skyG(sky.mid)), '--w-near': rgb(skyG(sky.near)),
    '--w-peak': rgb(mix(skyG(sky.far), sky.snow, S.cap)),
    '--w-ridge0': rgb(mix(skyG(sky.far), skyG(sky.bot), 0.55)),
    '--w-hill1': rgb(lit(mix(mix(S.leaf2, [86, 128, 98], 0.5), [236, 242, 246], snow * 0.45))),
    '--w-forest': rgb(lit([38, 84, 72])), '--w-forest2': rgb(lit([34, 78, 56])),
    '--w-grass': rgb(lit(groundBase)), '--w-grass2': rgb(lit(ground2)),
    '--w-field': rgb(lit(S.field)), '--w-meadow': rgb(lit(mix(groundBase, [74, 140, 82], 0.28))),
    '--w-leaf': rgb(lit(S.leaf)), '--w-leaf2': rgb(lit(S.leaf2)),
    '--w-bare': rgb(lit(S.bare)), '--w-orchard': rgb(lit(S.orchard)),
    '--w-road': rgb(lit(road)), '--w-road2': rgb(lit(road, 1.12)), '--w-line': rgb(lit([240, 226, 150])), '--w-edge': rgb(lit([226, 230, 234])),
    '--w-drive': rgb(lit(white([196, 194, 188], 0.6))), '--w-drive2': rgb(lit(white([196, 194, 188], 0.6), 0.86)), '--w-path': rgb(lit(white([206, 196, 176], 0.6))),
    '--w-walk': rgb(lit(white([214, 214, 208], 0.7))), '--w-curb': rgb(lit(white([226, 226, 220], 0.7))), '--w-curb2': rgb(lit(white([226, 226, 220], 0.7), 0.78)),
    '--w-shrub': rgb(lit(mix(S.leaf, [40, 90, 56], 0.45))), '--w-shrub2': rgb(lit(mix(S.leaf2, [34, 72, 50], 0.45))),
    '--w-leaf3': rgb(lit(mix(S.leaf, [255, 255, 220], 0.22))),
    '--w-bloom': rgb(lit(S.bloom)),
    '--w-bed': rgb(lit(mix([112, 86, 62], [226, 232, 238], snow * 0.6))),
    '--w-pine': rgb(lit([56, 108, 76])), '--w-pine2': rgb(lit([44, 92, 66])),
    '--w-stone': rgb(lit([150, 146, 136])), '--w-stone-r': rgb(lit([150, 146, 136], 0.8)),
    '--w-mat': rgb(lit([150, 112, 78])), '--w-lampbody': rgb(lit([30, 34, 44])), '--w-mail': rgb(lit([60, 66, 78])),
    '--w-chrome': rgb(lit([196, 202, 210])), '--w-headlight': 'rgba(236,240,250,.9)', '--w-garage': rgb(lit([238, 232, 214])),
    '--w-glass': rgb(lit([58, 84, 112], 0.9)), '--w-glint': 'rgba(255,255,255,.55)',
    '--w-wood': rgb(lit([166, 124, 88])), '--w-wood2': rgb(lit([166, 124, 88], 0.8)),
    '--w-shadowfill': `rgba(20,30,52,${(0.17 + 0.07 * (1 - night)).toFixed(2)})`,
    '--w-fence': rgb(lit([244, 240, 230])),
    '--w-car': rgb(lit([150, 54, 50])), '--w-car-r': rgb(lit([150, 54, 50], 0.78)), '--w-car-top': rgb(lit([150, 54, 50], 1.12)), '--w-car2': rgb(lit([88, 96, 108])), '--w-car2-r': rgb(lit([88, 96, 108], 0.78)), '--w-car2-top': rgb(lit([88, 96, 108], 1.1)), '--w-tire': rgb(lit([34, 38, 46])),
    '--w-shadow': `rgba(20,28,44,${(0.16 + 0.1 * (1 - night)).toFixed(2)})`,
    '--w-snow': rgb(lit([246, 250, 252])),
    '--w-cloud': rgb(mix(lit([255, 255, 255]), [255, 205, 159], twilight)),
    '--w-cloud2': rgb(mix(lit([198, 219, 239]), skyG(sky.far), .42)),
    '--w-glow': (night * 0.95 + (1 - night) * clamp01((0.14 - e) / 0.14) * 0.7).toFixed(2),
    '--w-star': (clamp01((-0.04 - e) / 0.14)).toFixed(2),
    '--w-moon': (visibility * clamp01((0.1 - e) / 0.2)).toFixed(2),
    '--w-sun-alpha': (visibility * clamp01((e + 0.02) / 0.06)).toFixed(2),
  }
  // Lit window and lamp color is the same warm light at any hour
  o['--w-lamp'] = 'rgb(255,214,140)'
  // Each building's own colors, lit the same way (left faces lit, right in shade)
  // Buildings are dimmed less than the ground at night (streetlight, windows
  // and a stylized moon), so a green house stays green and navy stays navy.
  const litB = (c, f = 1) => {
    const k = 0.55 + 0.45 * L.k
    const dim = c.map(v => Math.min(255, v * k * f))
    const tinted = mix(dim, L.tint.map(v => v * k), L.a * 0.5)
    return grey ? mix(tinted, [150, 158, 166].map(v => v * k), grey * 0.45) : tinted
  }
  for (const [name, L2] of Object.entries(looks)) {
    const roofC = L2.roof
    o[`--w-${name}-wall-l`] = rgb(litB(L2.wall)); o[`--w-${name}-wall-r`] = rgb(litB(L2.wall, 0.8))
    o[`--w-${name}-trim`] = rgb(litB(L2.trim)); o[`--w-${name}-trim-r`] = rgb(litB(L2.trim, 0.8))
    o[`--w-${name}-roof-l`] = rgb(litB(roofC)); o[`--w-${name}-roof-r`] = rgb(litB(roofC, 0.8))
    o[`--w-${name}-door`] = rgb(litB(L2.door)); o[`--w-${name}-door-r`] = rgb(litB(L2.door, 0.8))
    o[`--w-${name}-found`] = rgb(litB(mix(L2.wall, [120, 124, 130], 0.55), 0.9))
    o[`--w-${name}-brick`] = rgb(litB([156, 96, 80]))
  }
  return o
}

// ── The state, ready to use ──
export function currentEnvironment(days, occasion) {
  const sky = getSky()
  const today = days?.[0]
  const weather = weatherKind(today?.condition, preview('weather'))
  return envState({ sun: sky.sun, season: seasonOf(sky.date), weather, occasion, override: getAppearance() })
}

// ── The hook: puts the environment on <html> ──
// Called once, in App. Writes data-season / data-mode / data-light /
// data-weather and the interface's CSS variables, rechecked every minute,
// when the screen wakes, and when the appearance choice changes.
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect
export default function useEnvironment() {
  const { days } = useWeather()
  const { ctx } = useFamilyContext()
  const condition = days?.[0]?.condition
  const occasionKind = ctx?.occasion?.kind

  useIso(() => {
    const root = document.documentElement
    let meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta) }
    const apply = () => {
      const sky = getSky()
      const env = envState({
        sun: sky.sun, season: seasonOf(sky.date), weather: weatherKind(condition, preview('weather')),
        occasion: occasionKind ? { kind: occasionKind } : null, override: getAppearance(),
      })
      const p = uiPalette(env)
      const vars = uiVars(p, env.mode)
      for (const k of Object.keys(vars)) root.style.setProperty(k, vars[k])
      root.dataset.season = env.season
      root.dataset.mode = env.mode
      root.dataset.light = env.light
      root.dataset.weather = env.weather
      root.dataset.sky = env.mode === 'night' ? 'evening' : 'day'
      root.style.colorScheme = env.mode === 'night' ? 'dark' : 'light'
      meta.content = p.bg
    }
    apply()
    const id = setInterval(apply, 60000)
    const onVis = () => { if (!document.hidden) apply() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('hb-appearance', apply)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('hb-appearance', apply) }
  }, [condition, occasionKind])
}
