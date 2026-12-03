// ── The family home, painted ──────────────────────────────────────────
// A flat, picture-book house in the valley with the Cascades behind it.
// Everything is drawn in code on a <canvas>; nothing here is an image.
//
// buildScene(W, H, variant) lays the scene out once per size:
//   'strip' — the top bar, a short wide band: the house in the middle and,
//             on wider screens, the neighborhood out to Vale Elementary
//   'full'  — the screensaver, the whole screen with the house right of center
// Both have the street along the front: sidewalk, curb, a two-lane road
// with a double yellow line, power poles, and the odd car going by. On the
// screensaver the street is deeper: past the lanes there's the near curb,
// a sidewalk and a strip of lawn, where today's events sit over it.
// paintScene(g, scene, state, time) draws one frame. state carries the sky
// (sky.js), the forecast, what the family's been up to (mood) and today's
// calendar moments; time drives the gentle motion.
//
// Sizes are in house units (u): the house is 118u tall from the ground to
// the roof peak, and x positions are measured from the middle of its front.
import { mix, rgb, clamp01, mulberry, hex, preview } from './sky'

const NIGHT = [14, 18, 36]
const SKIN = [226, 180, 140]
const PERSON = { Tori: hex('#f5b8ce'), Nova: hex('#87ceeb'), Mom: hex('#c3a6f0'), Dad: hex('#f0a868') }
const LIGHTS = ['255,200,115', '255,140,120', '160,215,255', '190,250,160']

// ── Layout ──────────────────────────────────────────────────────────────
// span: the width over which the range rises and falls about six times —
// the screen width, but capped on a long thin strip so it isn't stretched flat
function ridgeLine(seed, W, base, amp, step, sharp, span = W) {
  const pts = [], r = mulberry(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6]
  for (let x = -step; x <= W + step; x += step) {
    const q = x / Math.max(span, 1) * 6.5
    let v = 0.55 * (1 - Math.abs(Math.sin(q * 0.9 + ph[0]))) + 0.3 * (1 - Math.abs(Math.sin(q * 2.1 + ph[1]))) + 0.15 * Math.sin(q * 5.3 + ph[2]) + 0.06 * Math.sin(q * 13 + ph[3])
    if (!sharp) v = 0.5 + 0.35 * Math.sin(q * 0.8 + ph[0]) + 0.15 * Math.sin(q * 2.4 + ph[1])
    pts.push([x, base - amp * v])
  }
  return pts
}
function interp(pts, x) {
  for (let k = 1; k < pts.length; k++) if (pts[k][0] >= x) {
    const a = pts[k - 1], b = pts[k], f = (x - a[0]) / (b[0] - a[0] || 1)
    return a[1] + (b[1] - a[1]) * f
  }
  return pts[pts.length - 1][1]
}
function fillRidge(g, pts, bottom) {
  g.beginPath(); g.moveTo(pts[0][0], bottom)
  for (const p of pts) g.lineTo(p[0], p[1])
  g.lineTo(pts[pts.length - 1][0], bottom); g.closePath()
}

export function buildScene(W, H, variant) {
  const full = variant === 'full'
  const portrait = full && H > W
  const hh = full ? Math.min(H * 0.27, W * (portrait ? 0.24 : 0.19)) : H * 0.58
  const u = hh / 118
  const gy = full ? H * 0.52 : H * 0.74      // where the houses stand
  const curb = full ? H * 0.63 : H * 0.855   // front of the yards / back of the sidewalk
  const road = full ? H * 0.65 : H * 0.885   // where the road starts
  const lanes = full ? H * 0.76 : H           // where the two lanes end
  const hz = gy - (full ? H * 0.09 : H * 0.14)
  // The top bar has no text on it, so the house sits in the middle
  const hx = full ? W * (portrait ? 0.56 : 0.62) : W <= 640 ? W * 0.5 : W * 0.56
  const peakTop = full ? hz - H * 0.3 : H * 0.04
  const range = hz - peakTop
  const span = full ? W : Math.min(W, H * 9)
  const s = {
    // front: the front of the yard, where the mailbox stands
    W, H, full, u, gy, hz, hx, curb, road, lanes, front: gy + Math.min((curb - gy) * 0.55, 22 * u),
    far: ridgeLine(11, W, hz, range * (full ? 1 : 1.15), Math.max(3, span / 300), true, span),
    mid: ridgeLine(29, W, hz + 2, range * 0.5, 5, true, span),
    near: ridgeLine(47, W, hz + 3, Math.max(4, range * 0.1), 8, false, span),
  }
  const r = mulberry(91)
  // Pines along the near hill, kept clear of the house
  s.pines = []
  for (let x = -10; x < W + 10; x += (7 + r() * 12) * Math.max(0.7, u)) {
    if (Math.abs(x - (hx + 30 * u)) < 110 * u) continue
    s.pines.push([x, interp(s.near, x) + 2, (10 + r() * 18) * Math.max(0.6, u), (3 + r() * 4) * Math.max(0.6, u)])
  }
  const rs = mulberry(7)
  s.stars = []
  for (let k = 0; k < Math.min(260, Math.round(W * hz / 2600)); k++) s.stars.push([rs() * W, rs() * hz * 0.85, rs() * 1.3 + 0.3, rs() * 6.28])
  // Clouds: shown according to the forecast's cloud cover
  const rc = mulberry(19)
  const cs = full ? H * 0.05 : H * 0.12
  s.clouds = []
  for (let k = 0; k < 9; k++) {
    const size = cs * (0.7 + rc() * 0.7), puffs = []
    for (let i = 0; i < 6; i++) puffs.push([(i - 2.5) * size * 0.42 + (rc() - 0.5) * size * 0.2, -rc() * size * 0.35, size * (0.32 + rc() * 0.22)])
    s.clouds.push({ x: rc() * (W + 400) - 200, y: (full ? H * 0.06 : H * 0.05) + rc() * hz * (full ? 0.4 : 0.35), size, puffs, speed: 0.004 + rc() * 0.006 })
  }
  // Snow, rain, petals and leaves
  const rp = mulberry(5)
  const area = W * H
  s.flakes = []; for (let k = 0; k < Math.min(260, area / 2600); k++) s.flakes.push([rp() * W, rp() * H, 0.7 + rp() * 1.8, 0.02 + rp() * 0.03, rp() * 6.28])
  s.drops = []; for (let k = 0; k < Math.min(240, area / 2400); k++) s.drops.push([rp() * W, rp() * H, 6 + rp() * 8, 0.35 + rp() * 0.25])
  s.drift = []; for (let k = 0; k < (full ? 26 : 14); k++) s.drift.push([rp() * W, rp() * H, 0.4 + rp() * 0.8, rp() * 6.28, Math.floor(rp() * 5)])
  buildNeighborhood(s)
  s.season = null // seasonal tree is built on first paint
  return s
}

// The yard tree, rebuilt when the season changes
const TREE = {
  spring: [[247, 232, 237], [242, 211, 220], [255, 255, 255], [233, 194, 207], [221, 232, 200]],
  summer: [[72, 128, 66], [92, 148, 74], [60, 110, 58], [108, 160, 84], [80, 136, 70]],
  fall: [[208, 84, 38], [230, 140, 44], [186, 52, 38], [236, 184, 64], [168, 116, 48]],
}
function buildSeason(s, season) {
  const r = mulberry(53), u = s.u, R = 34 * u
  s.season = season
  s.blobs = []
  if (season !== 'winter') for (let k = 0; k < 110; k++) {
    const a = r() * 6.283, d = Math.sqrt(r())
    s.blobs.push([Math.cos(a) * d * R * 1.1, -70 * u + Math.sin(a) * d * R * 0.8, R * (0.12 + r() * 0.13), Math.floor(r() * 5)])
  }
  s.limbs = []
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.4, len = R * (0.7 + r() * 0.45)
    s.limbs.push([Math.cos(a) * len, -52 * u + Math.sin(a) * len * 0.9, (r() - 0.5) * 0.9])
  }
}

// ── Weather from the forecast's words ───────────────────────────────────
// high: today's high (°F), for frost on the windows on a freezing day
export function readWeather(condition, high) {
  const f = String(condition || '').toLowerCase()
  const slight = /slight chance/.test(f), chance = /chance|isolated|scattered/.test(f)
  const amt = slight ? 0 : chance ? 0.4 : /heavy|blizzard/.test(f) ? 1 : 0.7
  let cover = 0.08
  if (/sunny|clear/.test(f)) cover = /mostly sunny|partly sunny|mostly clear/.test(f) ? 0.3 : 0.06
  if (/partly cloudy/.test(f)) cover = 0.45
  if (/mostly cloudy/.test(f)) cover = 0.72
  if (/^cloudy|overcast| cloudy/.test(f) && !/partly|mostly/.test(f)) cover = 0.95
  const snow = /snow|flurr|blizzard/.test(f) ? amt : 0
  const rain = /rain|shower|drizzle|thunder|sleet|freezing/.test(f) && !/snow shower/.test(f) ? amt : 0
  if (snow || rain) cover = Math.max(cover, slight ? 0.6 : 0.9)
  const wind = /windy|gust|blustery/.test(f) ? 1 : /breezy/.test(f) ? 0.55 : 0
  const thunder = /thunder|t-storm/.test(f) && !slight
  const frost = high != null && high !== '' && Number(high) <= 34
  return { cover, snow, rain, fog: /fog|haze|smoke/.test(f) ? 0.6 : 0, wind, thunder, frost }
}

// ── One frame ───────────────────────────────────────────────────────────
export function paintScene(g, s, st, time) {
  const { sky, mood, moments = {}, reduce } = st
  const t = reduce ? 0 : time
  const wx = st.weather || readWeather('')
  if (s.season !== sky.season) buildSeason(s, sky.season)
  const { W, H, u, gy, hz, hx } = s
  const sun = sky.sun, season = sky.season, month = sky.date.getMonth()
  const nf = clamp01((0.15 - sun.e) / 0.4)          // how dark it is
  const glow = clamp01((0.2 - sun.e) / 0.3)          // how much lights glow
  const gray = clamp01(wx.cover - 0.35) * (1 - nf * 0.6)
  const p = { ...sky.pal }
  for (const k of ['top', 'bot', 'far', 'mid']) p[k] = mix(p[k], mix([150, 158, 170], p[k], nf), gray * 0.6)
  // A bright moon lifts the night a little: the yard is easier to see under a full moon
  const moon = sky.moon
  const moonlight = moon.up && wx.cover < 0.85 ? moon.illum * moon.alt : 0
  const dim = 0.72 * nf - 0.12 * nf * moonlight
  const D = (c, a) => rgb(mix(c, NIGHT, dim), a)
  const snowGround = (season === 'winter' && month !== 10) || wx.snow > 0.3
  const show = new Set(mood?.show || [])
  if (moments.bbq) show.add('cook') // a barbecue on the calendar fires up the grill
  const X = v => hx + v * u

  // Sky
  const skyG = g.createLinearGradient(0, 0, 0, hz)
  skyG.addColorStop(0, rgb(p.top)); skyG.addColorStop(1, rgb(p.bot))
  g.fillStyle = skyG; g.fillRect(0, 0, W, H)
  if (sun.e < 0.02 && wx.cover < 0.9) {
    const a = Math.min(1, (-sun.e + 0.02) / 0.2) * (1 - wx.cover) * (1 - 0.45 * moonlight)
    g.fillStyle = '#FFFFFF'
    for (const [x, y, r, ph] of s.stars) { g.globalAlpha = a * (0.55 + 0.45 * Math.sin(t / 900 + ph)); g.fillRect(x, y, r, r) }
    g.globalAlpha = 1
    if (a > 0.3) shootingStar(g, s, t, a)
  }
  // Sun or moon
  if (sun.e > -0.06) {
    // Height as a share of a summer noon, so a winter noon still clears the ridges
    const f = clamp01((sun.e + 0.04) / 0.62)
    const sx = W * (0.08 + 0.84 * sun.t), sy = hz - (hz - H * (s.full ? 0.1 : 0.12)) * (0.12 + 0.88 * f)
    const hidden = clamp01((wx.cover - 0.55) / 0.35)
    const warm = sun.e < 0.25 ? [255, 170, 90] : [255, 236, 190]
    const gl = g.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * 0.4)
    gl.addColorStop(0, rgb(warm, 0.5 * (1 - hidden * 0.7))); gl.addColorStop(0.25, rgb(warm, 0.15 * (1 - hidden * 0.7))); gl.addColorStop(1, rgb(warm, 0))
    g.fillStyle = gl; g.fillRect(0, 0, W, H)
    g.globalAlpha = 1 - hidden
    g.fillStyle = sun.e < 0.12 ? '#FFD08A' : '#FFF6DE'
    g.beginPath(); g.arc(sx, sy, Math.max(s.full ? 16 : 7, Math.min(W, H * 3) * 0.018), 0, 6.283); g.fill()
    g.globalAlpha = 1
  }
  // The moon, in its real phase and place: bright at night, pale by day.
  // On the screensaver it keeps to the right of the clock and cards.
  if (moon.up && moon.illum > 0.03 && wx.cover < 0.85) {
    const night = clamp01((0.12 - sun.e) / 0.2)
    const mx = W * (s.full ? 0.36 + 0.58 * moon.t : 0.08 + 0.84 * moon.t)
    const my = hz - (hz - H * (s.full ? 0.1 : 0.14)) * (0.15 + 0.85 * moon.alt)
    const mr = Math.max(s.full ? 14 : 6, H * (s.full ? 0.03 : 0.08))
    drawMoon(g, mx, my, mr, moon, (0.35 + 0.65 * night) * (1 - clamp01((wx.cover - 0.6) / 0.25)), night)
  }

  // Mountains: snowy peaks most of the year, then foothills in the season's color
  fillRidge(g, s.far, hz + 4); g.fillStyle = rgb(p.far); g.fill()
  if (month >= 9 || month <= 5) {
    g.save(); fillRidge(g, s.far, hz + 4); g.clip()
    const top = Math.min(...s.far.map(q => q[1])), depth = (hz - top) * (month >= 11 || month <= 2 ? 0.55 : 0.3)
    const sg = g.createLinearGradient(0, top, 0, top + depth)
    sg.addColorStop(0, rgb(p.snow, 0.85)); sg.addColorStop(1, rgb(p.snow, 0)); g.fillStyle = sg; g.fillRect(0, top, W, depth); g.restore()
  }
  const hz2 = g.createLinearGradient(0, hz - (hz - H * 0.06) * 0.5, 0, hz)
  hz2.addColorStop(0, rgb(p.bot, 0)); hz2.addColorStop(1, rgb(p.bot, 0.35)); g.fillStyle = hz2; g.fillRect(0, 0, W, hz)
  const hillTint = { winter: [206, 214, 228], spring: [118, 150, 92], summer: [196, 168, 108], fall: [176, 132, 80] }[season]
  fillRidge(g, s.mid, hz + 4); g.fillStyle = rgb(mix(p.mid, mix(hillTint, NIGHT, dim), snowGround ? 0.55 : 0.45)); g.fill()
  // Sagebrush and scattered pines on the foothills above town
  const brush = mix(mix(snowGround ? [176, 184, 196] : { winter: [118, 112, 92], spring: [92, 120, 72], summer: [128, 118, 80], fall: [126, 104, 70] }[season], NIGHT, dim), p.mid, 0.3)
  g.fillStyle = rgb(brush)
  for (const [x, y, r] of s.sage) { g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 6.283); g.fill() }
  g.fillStyle = rgb(mix(mix([40, 62, 50], NIGHT, dim), p.mid, 0.25))
  for (const [x, y, h] of s.hillPines) { g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.3, y); g.lineTo(x - h * 0.3, y); g.closePath(); g.fill() }

  // Clouds
  const nClouds = Math.round(wx.cover * s.clouds.length)
  if (nClouds) {
    const cc = mix(mix([250, 250, 252], [150, 156, 168], clamp01((wx.cover - 0.6) * 2)), p.top, 0.25 + nf * 0.55)
    g.fillStyle = rgb(cc, 0.9)
    for (let i = 0; i < nClouds; i++) {
      const c = s.clouds[i], x = ((c.x + t * c.speed * (1 + (wx.wind || 0) * 4)) % (W + 400) + W + 400) % (W + 400) - 200
      g.beginPath()
      for (const [dx, dy, r] of c.puffs) { g.moveTo(x + dx + r, c.y + dy); g.arc(x + dx, c.y + dy, r, 0, 6.283) }
      g.fill()
    }
  }
  // Geese going over in a V now and then, by day
  if (sun.e > 0.02 && !wx.thunder && (wx.fog || 0) < 0.5) drawGeese(g, D, s, t)
  // Now-and-then surprises in the sky: a rainbow, hot air balloons, meteors, Santa
  const sp = { sky, sun, wx, glow, season, snowGround, reduce, now: wall() }
  if (!reduce) drawSkySurprises(g, D, s, sp)

  // Near hill with pines, then the lawn
  const nearC = mix(p.near, mix(snowGround ? [180, 192, 210] : hillTint, NIGHT, dim), 0.35)
  fillRidge(g, s.near, hz + 6); g.fillStyle = rgb(nearC); g.fill()
  const pine = mix([34, 62, 48], NIGHT, dim)
  for (const [x, y, h, w] of s.pines) {
    g.fillStyle = rgb(pine); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x - w, y); g.closePath(); g.fill()
    if (snowGround) { g.fillStyle = D([236, 240, 248], 0.8); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w * 0.4, y - h * 0.55); g.lineTo(x - w * 0.4, y - h * 0.55); g.closePath(); g.fill() }
  }
  const lawn = snowGround ? [[232, 238, 246], [204, 214, 230]] : { winter: [[148, 146, 118], [112, 110, 90]], spring: [[132, 176, 96], [92, 136, 72]], summer: [[142, 170, 86], [104, 136, 64]], fall: [[150, 148, 92], [114, 108, 70]] }[season]
  const lg = g.createLinearGradient(0, hz, 0, H)
  lg.addColorStop(0, D(lawn[0])); lg.addColorStop(1, D(lawn[1])); g.fillStyle = lg
  g.beginPath(); g.moveTo(0, H); for (const q of s.near) g.lineTo(q[0], Math.max(q[1] + 6, hz + 2)); g.lineTo(W, H); g.closePath(); g.fill()
  if (season === 'fall' && !snowGround) {
    const rl = mulberry(3)
    for (let k = 0; k < W / 6; k++) { g.fillStyle = D(TREE.fall[Math.floor(rl() * 5)], 0.75); const x = rl() * W, y = hz + 4 + rl() * (H - hz); g.beginPath(); g.ellipse(x, y, 1.6 * Math.max(0.7, u), 0.9 * Math.max(0.7, u), 0, 0, 6.283); g.fill() }
  }

  // A fresh-mowed lawn: light and dark stripes across our yard
  if (moments.mowed && !snowGround && season !== 'winter') {
    for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)'; g.fillRect(X(-215 + k * 46), gy, 46 * u, s.curb - gy) }
  }
  drawStreet(g, D, s, snowGround)

  // Background pines beside the house
  for (const [dx, hgt] of [[-150, 84], [-86, 70], [150, 78], [178, 96]]) drawPine(g, D, X(dx), gy - 2 * u, hgt * u, snowGround)

  // The neighbors, and the school down the way
  const busTime = moments.bus || schoolBusTime(sky.date)
  for (const lot of s.lots) drawLot(g, D, s, lot, { snowGround, season, glow, t, moments, wind: wx.wind || 0, bus: busTime, rain: wx.rain || 0, date: sky.date })

  // Driveway and front walk, out to the sidewalk
  const cb = s.curb
  g.fillStyle = D(snowGround ? [214, 220, 230] : [150, 146, 140])
  g.beginPath(); g.moveTo(X(66), gy); g.lineTo(X(116), gy); g.lineTo(X(126), s.road); g.lineTo(X(60), s.road); g.closePath(); g.fill()
  g.fillStyle = D(snowGround ? [206, 212, 224] : [176, 166, 150])
  g.beginPath(); g.moveTo(X(-8), gy); g.lineTo(X(8), gy); g.lineTo(X(10), cb); g.lineTo(X(-10), cb); g.closePath(); g.fill()

  // Shoveled: the driveway and walk cleared, snow piled at the sides
  if (moments.cleared && snowGround) {
    g.fillStyle = D([120, 122, 128])
    g.beginPath(); g.moveTo(X(70), gy); g.lineTo(X(112), gy); g.lineTo(X(121), s.road); g.lineTo(X(65), s.road); g.closePath(); g.fill()
    g.fillStyle = D([150, 146, 140]); g.beginPath(); g.moveTo(X(-6), gy); g.lineTo(X(6), gy); g.lineTo(X(8), cb); g.lineTo(X(-8), cb); g.closePath(); g.fill()
    g.fillStyle = D([248, 250, 255])
    for (const [px, py, r] of [[64, 6, 6], [124, 9, 7], [-12, 5, 4], [12, 6, 4]]) { g.beginPath(); g.ellipse(X(px), gy + py * u, r * u, r * 0.55 * u, 0, Math.PI, 0); g.fill() }
  }
  // Fence
  drawFence(g, D, X(-212), X(-74), gy - 1 * u, u, snowGround)
  // The squirrel, by day: on the fence it's behind everything in the yard;
  // going up the tree it's in front of the trunk
  const sq = glow < 0.5 && squirrelAt(t)
  const drawSq = () => squirrel(g, D, X(sq.x), gy + sq.y * u, u * 1.1, sq, t)
  if (sq && sq.pose !== 'climb') drawSq()
  // Yard tree
  drawTree(g, D, s, X(-112), gy, u, season, snowGround, t, wx.wind || 0)
  if (sq && sq.pose === 'climb') drawSq()
  // The house
  drawHouse(g, D, s, { u, X, gy, glow, snowGround, season, moments, show, t, nf, frost: wx.frost })

  // ── Around the house: seasons, the family's lately, today's moments ──
  const fy = s.front
  if (season === 'spring' && !snowGround) for (let x = -54; x <= 52; x += 7) if (Math.abs(x) > 15) tulip(g, D, X(x), gy, (8 + (Math.abs(x * 7) % 5)) * u, TREE.spring[Math.abs(x) % 5].map((v, i) => [240, 128, 164][i] * 0.6 + v * 0.4), u)
  if (season === 'summer') for (const x of [-68, -63]) sunflower(g, D, X(x), gy, 30 * u + (x + 68) * u, u, t)
  if (moments.pumpkins && !moments.halloween) { pumpkin(g, D, X(-15), gy - 2 * u, 5 * u, [226, 118, 40]); pumpkin(g, D, X(16), gy - 2 * u, 4 * u, [236, 176, 60]) }
  if (moments.halloween) for (const x of [-15, 16]) jackOLantern(g, D, X(x), gy - 2 * u, 5 * u, glow, t)
  if (snowGround && month !== 10) snowman(g, D, X(-172), gy + 2 * u, u, moments.december)
  if (season === 'fall' && !snowGround) leafPile(g, D, X(-150), fy, u)

  if (show.has('outings')) {
    if (snowGround) sled(g, D, X(-146), fy + 4 * u, u)
    else bike(g, D, X(-188), gy - 1 * u, u)
  }
  if (show.has('play')) {
    if (snowGround) snowFort(g, D, X(-206), fy + 2 * u, u)
    else hoop(g, D, X(128), gy, u)
  }
  if (show.has('cook') && !snowGround) grill(g, D, X(160), gy + 2 * u, u, glow, t)

  // Truck in the driveway (loaded up on a tournament morning)
  const truckY = gy + Math.min((s.curb - gy) * 0.3, 12 * u)
  // Away on a trip: no truck (and nobody in the yard)
  const away = moments.trip?.state === 'active'
  if (!away) drawTruck(g, D, X(92), truckY, u, { hardware: moments.hardware, loaded: moments.tournament, kayak: show.has('outings') && season === 'summer' && !moments.paddle, paddle: moments.paddle, glow, t, snowGround })
  if (moments.trip?.state === 'upcoming') tripGear(g, D, X, truckY, u, moments.trip.camping)
  if (moments.gearAway) gearBin(g, D, X(124), gy + 1 * u, u)
  // From the And Stuff tab: projects, errands and tonight's plans
  homeProps(g, D, { u, X, gy, fy, glow, t, snowGround, season, moments, curb: s.curb })
  // Paddleboards back from the water, leaning on the garage to dry
  if (moments.paddleDone) for (const [dx, col] of [[121, [70, 170, 200]], [126, [240, 200, 80]]]) {
    g.save(); g.translate(X(dx), gy); g.rotate(-0.18)
    g.fillStyle = D(col); g.beginPath(); g.ellipse(0, -21 * u, 2.2 * u, 22 * u, 0, 0, 6.283); g.fill(); g.restore()
  }
  if (show.has('play') && !snowGround) ball(g, D, X(104), fy + 6 * u, 3.4 * u)

  // At the curb: the mailbox, with balloons for a birthday
  mailbox(g, D, X(-46), fy + 6 * u, u, snowGround)
  if (moments.birthday) balloons(g, D, X(-46), fy + 6 * u, u, moments.birthday, t)

  // The family: outside by day, in the lit windows after dark
  if (glow < 0.55 && !away) drawFamily(g, D, { u, X, gy, fy, season, snowGround, show, t, alpha: 1 - clamp01((glow - 0.3) / 0.25) })
  // The dogs and the cat
  drawPets(g, D, { u, X, gy, fy, glow, season, snowGround, t, truckY, full: s.full })
  // Surprises on the ground: deer, an owl in the tree, a delivery, fireflies
  if (!reduce) drawGroundSurprises(g, D, s, { ...sp, X, fy })
  // Power poles along the sidewalk, and the traffic
  drawPoles(g, D, s, snowGround)
  // Now and then someone goes by on the sidewalk
  drawWalkers(g, D, s, t, { glow, rain: wx.rain || 0, winter: snowGround || season === 'winter', reduce, force: moments.walk })
  drawTraffic(g, D, s, t, glow, reduce, snowGround)
  // On the road: a snowplow after a snowfall, autumn leaves blowing across
  if (!reduce) drawRoadSurprises(g, D, s, { ...sp, X })

  // Weather in front of everything
  if (wx.fog) { g.fillStyle = D([214, 220, 228], 0.32 * wx.fog); g.fillRect(0, 0, W, H) }
  if (wx.rain) {
    g.strokeStyle = rgb(mix([200, 214, 232], NIGHT, nf * 0.4), 0.55); g.lineWidth = 1
    g.beginPath()
    const n = Math.round(s.drops.length * wx.rain)
    for (let i = 0; i < n; i++) {
      const [x0, y0, len, sp] = s.drops[i], y = (y0 + t * sp) % (H + 20) - 10, x = (x0 - t * sp * 0.18 % W + W) % W
      g.moveTo(x, y); g.lineTo(x - len * 0.18, y + len)
    }
    g.stroke()
  }
  if (wx.snow) {
    g.fillStyle = 'rgba(255,255,255,.88)'
    const n = Math.round(s.flakes.length * wx.snow)
    for (let i = 0; i < n; i++) {
      const [x0, y0, r, sp, ph] = s.flakes[i], y = (y0 + t * sp) % (H + 10) - 5, x = (x0 + Math.sin(t / 1300 + ph) * 8 + W) % W
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill()
    }
  }
  // Thunderstorms: a lightning flash every several seconds
  if (wx.thunder && !reduce) {
    const ph = t % 7300
    if (ph < 260) {
      const f = ph < 90 ? 1 : ph < 160 ? 0.3 : ph < 230 ? 0.8 : 0
      g.fillStyle = `rgba(235,240,255,${0.3 * f})`; g.fillRect(0, 0, W, H)
      if (f > 0.5) {
        const r = mulberry(Math.floor(t / 7300) + 3), bx = W * (0.15 + r() * 0.7)
        g.strokeStyle = 'rgba(255,255,240,.9)'; g.lineWidth = Math.max(1.2, u * 1.4); g.beginPath(); g.moveTo(bx, 0)
        let y = 0, x = bx
        while (y < hz - 6) { y += (hz / 7) * (0.6 + r() * 0.6); x += (r() - 0.5) * hz * 0.25; g.lineTo(x, Math.min(y, hz - 6)) }
        g.stroke()
      }
    }
  }
  if (!wx.rain && !wx.snow && (season === 'spring' || season === 'fall')) {
    for (const [x0, y0, sp, ph, ci] of s.drift) {
      const y = (y0 + t * 0.02 * sp) % (H + 20) - 10, x = (x0 + t * (0.012 + (wx.wind || 0) * 0.05) * sp + Math.sin(t / 900 + ph) * 14) % (W + 20) - 10
      g.fillStyle = D(season === 'spring' ? [250, 222, 232] : TREE.fall[ci], 0.85)
      g.save(); g.translate(x, y); g.rotate(t / 700 + ph)
      g.beginPath(); g.ellipse(0, 0, 2.6 * Math.max(0.8, u), 1.4 * Math.max(0.8, u), 0, 0, 6.283); g.fill(); g.restore()
    }
  }
}

// A V of geese crosses the sky every minute and a half or so, high or low,
// one way then the other, wings beating out of step
const GEESE_EVERY = 83000, GEESE_CROSS = 30000
function drawGeese(g, D, s, t) {
  const k = t + 41000, m = k % GEESE_EVERY
  if (m > GEESE_CROSS) return
  const n = Math.floor(k / GEESE_EVERY), r = mulberry(n * 7 + 5), dir = n % 2 ? -1 : 1
  const { W, hz, u } = s
  const sz = Math.max(2.6, u * 3.2), f = m / GEESE_CROSS, run = W + 60 * sz
  const lead = dir > 0 ? -30 * sz + f * run : W + 30 * sz - f * run
  const y0 = hz * (0.14 + r() * 0.32) + Math.sin(f * 5) * sz
  const count = 5 + (n % 3)
  g.strokeStyle = D([48, 50, 58]); g.fillStyle = D([48, 50, 58]); g.lineWidth = Math.max(1, sz * 0.32); g.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1
    const x = lead - dir * rank * sz * 2.8 + Math.sin(t / 1100 + i) * sz * 0.3
    const y = y0 + side * rank * sz * 1.4 + Math.sin(t / 900 + i * 2) * sz * 0.25
    const tip = Math.sin(t / 170 + i * 0.9) * sz * 0.8
    g.beginPath(); g.moveTo(x - sz, y - tip); g.quadraticCurveTo(x - sz * 0.45, y - sz * 0.35, x, y)
    g.quadraticCurveTo(x + sz * 0.45, y - sz * 0.35, x + sz, y - tip); g.stroke()
    g.beginPath(); g.ellipse(x + dir * sz * 0.15, y + sz * 0.05, sz * 0.4, sz * 0.18, 0, 0, 6.283); g.fill()
  }
  g.lineCap = 'butt'
}

// On a clear night, a shooting star every forty seconds or so
const STAR_EVERY = 37000, STAR_MS = 1100
function shootingStar(g, s, t, a) {
  const k = t + 9000, m = k % STAR_EVERY
  if (m > STAR_MS) return
  const r = mulberry(Math.floor(k / STAR_EVERY) + 17), { W, H, hz } = s
  const dir = r() > 0.5 ? 1 : -1, L = Math.min(W, H * 4) * 0.16
  const x0 = W * (0.12 + r() * 0.76), y0 = hz * (0.06 + r() * 0.3), f = m / STAR_MS
  const hx = x0 + dir * L * f, hy = y0 + L * 0.4 * f
  const tx = hx - dir * L * 0.45, ty = hy - L * 0.18
  const fade = a * Math.sin(Math.PI * f)
  const gr = g.createLinearGradient(tx, ty, hx, hy)
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,255,255,${0.95 * fade})`)
  g.strokeStyle = gr; g.lineWidth = Math.max(1, H * (s.full ? 0.0025 : 0.012)); g.lineCap = 'round'
  g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke(); g.lineCap = 'butt'
}

// ── The neighborhood ────────────────────────────────────────────────────
// Lots go out from the family's yard in both directions until they run
// off the screen: the neighbors (a Tudor with half-timbering, a sage-green
// bungalow with red porch rails, a tan flat-roofed place with a window AC
// unit, a red-roofed house), big shade trees, tall spruces and arborvitae
// hedges — and down the way to the left, Vale Elementary. Widths in u.
const LOTS = { hedge: 48, tudor: 134, bigtree: 70, bungalow: 106, spruce: 44, redroof: 114, flat: 122, school: 430 }
const LEFT_SEQ = ['spruce', 'bungalow', 'bigtree', 'flat', 'hedge', 'school', 'bigtree', 'redroof', 'spruce', 'tudor', 'bigtree', 'bungalow']
const RIGHT_SEQ = ['hedge', 'tudor', 'bigtree', 'redroof', 'spruce', 'bungalow', 'bigtree', 'flat', 'hedge', 'tudor', 'spruce', 'redroof']
const CAR_COLORS = [[176, 52, 48], [70, 110, 150], [232, 232, 226], [60, 64, 72], [130, 140, 120], [190, 150, 90]]

function buildNeighborhood(s) {
  const { W, u, hx, hz } = s
  s.lots = []
  let x = hx - 230 * u
  for (let i = 0; x > -20 * u; i++) { const k = LEFT_SEQ[i % LEFT_SEQ.length], w = LOTS[k] * u; s.lots.push({ k, x: x - w / 2, i }); x -= w }
  x = hx + 200 * u
  for (let i = 0; x < W + 20 * u; i++) { const k = RIGHT_SEQ[i % RIGHT_SEQ.length], w = LOTS[k] * u; s.lots.push({ k, x: x + w / 2, i: i + 40 }); x += w }
  for (const lot of s.lots) {
    const r = mulberry(lot.i * 13 + 7)
    lot.blobs = []
    if (lot.k === 'bigtree') for (let k = 0; k < 70; k++) {
      const a = r() * 6.283, d = Math.sqrt(r())
      lot.blobs.push([Math.cos(a) * d * 32 * u, -74 * u + Math.sin(a) * d * 26 * u, (4 + r() * 4.5) * u, Math.floor(r() * 5)])
    }
    lot.lit = [r() < 0.6, r() < 0.5, r() < 0.4]
    lot.lights = r() < 0.6
  }
  // Power poles every so often along the sidewalk, never right in front of the door
  s.poles = []
  const step = 300 * u
  for (let px = hx - 150 * u - Math.ceil((hx + 200 * u) / step) * step; px < W + step; px += step) if (Math.abs(px - hx) > 40 * u) s.poles.push(px)
  // Sagebrush and pines on the foothills
  const rs = mulberry(23)
  s.sage = []; s.hillPines = []
  for (let k = 0; k < W / 3; k++) {
    const sx = rs() * W, top = interp(s.mid, sx)
    if (top > hz - 2) continue
    const sy = top + 2 + rs() * (hz - top) * 0.9
    if (rs() < 0.12) s.hillPines.push([sx, sy, (3 + rs() * 4) * Math.max(0.5, u)])
    else s.sage.push([sx, sy, (0.8 + rs() * 1.2) * Math.max(0.5, u)])
  }
  // Each car comes by, then is gone a while (gap, in ms) before it's back;
  // with three of them, about one passes every half minute
  // The sidewalk regulars: a neighbor walking their dog and a family with
  // a stroller, each going by every couple of minutes, in opposite directions
  s.walkers = [
    { kind: 'dog', dir: 1, gap: 95000, off: 20000 },
    { kind: 'stroller', dir: -1, gap: 140000, off: 90000 },
  ]
  s.cars = [0, 1, 2].map(k => ({ color: CAR_COLORS[(k * 2 + 1) % CAR_COLORS.length], dir: k % 2 ? -1 : 1, speed: 0.05 + k * 0.012, gap: [52000, 77000, 101000][k], off: [6000, 31000, 63000][k] }))
}

// The school bus out front on school-day mornings and afternoons
function schoolBusTime(d) {
  const day = d.getDay(), m = d.getMonth(), h = d.getHours() + d.getMinutes() / 60
  return day >= 1 && day <= 5 && m !== 6 && m !== 7 && ((h >= 7.4 && h <= 8.6) || (h >= 14.7 && h <= 15.6))
}

// Sidewalk, curb, and the road with its double yellow line. When the lanes
// end above the bottom (the screensaver), the near curb and sidewalk follow
// and the lawn shows below them.
function drawStreet(g, D, s, snow) {
  const { W, curb, road, lanes } = s
  const walk = D(snow ? [214, 220, 230] : [190, 186, 178]), edge = D(snow ? [180, 188, 200] : [150, 146, 140])
  g.fillStyle = walk; g.fillRect(0, curb, W, road - curb)
  const lip = Math.max(1, (road - curb) * 0.18)
  g.fillStyle = edge; g.fillRect(0, road - lip, W, lip)
  g.fillStyle = D(snow ? [118, 122, 130] : [78, 80, 86]); g.fillRect(0, road, W, lanes - road)
  if (snow) { g.fillStyle = D([236, 240, 248], 0.8); g.fillRect(0, road, W, Math.max(1, (lanes - road) * 0.12)) }
  const mid = road + (lanes - road) * 0.5, lw = Math.max(0.8, (lanes - road) * 0.035)
  g.fillStyle = D([232, 190, 60]); g.fillRect(0, mid - lw * 1.6, W, lw); g.fillRect(0, mid + lw * 0.6, W, lw)
  if (lanes < s.H) {
    const w = (road - curb) * 1.4
    g.fillStyle = edge; g.fillRect(0, lanes, W, lip)
    g.fillStyle = walk; g.fillRect(0, lanes + lip, W, w)
  }
}

function drawPoles(g, D, s, snow) {
  const { u, curb } = s, h = 108 * u, top = curb - h
  g.strokeStyle = D([40, 40, 44], 0.75); g.lineWidth = Math.max(0.6, 0.5 * u)
  for (const [dx, dy] of [[-8, 0], [8, 0], [0, 5]]) {
    g.beginPath()
    s.poles.forEach((px, i) => {
      const x = px + dx * u, y = top + dy * u
      if (i === 0) g.moveTo(x, y)
      else { const prev = s.poles[i - 1] + dx * u; g.quadraticCurveTo((prev + x) / 2, y + 9 * u, x, y) }
    })
    g.stroke()
  }
  for (const px of s.poles) {
    g.fillStyle = D([110, 84, 62]); g.fillRect(px - 1.6 * u, top - 2 * u, 3.2 * u, h + 2 * u)
    g.fillRect(px - 11 * u, top - 1 * u, 22 * u, 2.2 * u)
    g.fillStyle = D([200, 210, 220]); for (const dx of [-8, 8]) g.fillRect(px + dx * u - 0.7 * u, top - 3 * u, 1.4 * u, 2.2 * u)
    if (snow) { g.fillStyle = D([248, 250, 255]); g.fillRect(px - 11 * u, top - 2 * u, 22 * u, 1 * u) }
  }
}

// Cars going by now and then in both lanes; slower on snow
function drawTraffic(g, D, s, t, glow, reduce, snow) {
  if (reduce) return
  const { W, u, road, lanes } = s
  for (const c of s.cars) {
    const speed = c.speed * (snow ? 0.7 : 1), cross = (W + 400) / speed
    const since = (t + c.off) % (cross + c.gap)
    if (since > cross) continue
    const p = since * speed - 200
    const x = c.dir > 0 ? p : W - p
    const y = road + (lanes - road) * (c.dir > 0 ? 0.86 : 0.42)
    car(g, D, x, y, u * 1.15, c.color, c.dir, glow)
  }
}
function car(g, D, x, y, u, col, dir, glow) {
  g.save(); g.translate(x, y); g.scale(dir, 1)
  shadow(g, 0, 0.5 * u, 15 * u, 1.4 * u)
  g.fillStyle = D(col); RR(g, -15 * u, -9 * u, 30 * u, 7 * u, 2.4 * u); g.fill()
  poly(g, [[-9 * u, -9 * u], [-5 * u, -14.5 * u], [6 * u, -14.5 * u], [10 * u, -9 * u]]); g.fill()
  g.fillStyle = D(mix([150, 182, 204], [60, 70, 90], glow * 0.6))
  poly(g, [[-7.4 * u, -9.4 * u], [-4.4 * u, -13.6 * u], [0, -13.6 * u], [0, -9.4 * u]]); g.fill()
  poly(g, [[1 * u, -9.4 * u], [1 * u, -13.6 * u], [5.6 * u, -13.6 * u], [8.4 * u, -9.4 * u]]); g.fill()
  for (const wx of [-9, 9]) { g.fillStyle = D([26, 26, 30]); g.beginPath(); g.arc(wx * u, -2 * u, 2.8 * u, 0, 6.283); g.fill() }
  if (glow > 0.2) {
    lightGlow(g, 17 * u, -6 * u, 14 * u, '255,236,180', 0.5 * glow)
    g.fillStyle = `rgba(255,70,60,${0.6 * glow})`; g.fillRect(-15.4 * u, -8 * u, 1.4 * u, 2 * u)
  }
  g.fillStyle = `rgba(255,240,190,${0.5 + 0.5 * glow})`; g.fillRect(13.8 * u, -8 * u, 1.4 * u, 2 * u)
  g.restore()
}

// A roof with snow on its upper edges in winter
function roof(g, D, pts, col, u, snow) {
  if (snow) { g.fillStyle = D([248, 250, 255]); poly(g, pts); g.fill() }
  g.fillStyle = D(col); poly(g, snow ? pts.map(([x, y]) => [x, y + 2.6 * u]) : pts); g.fill()
}
function holidayLights(g, pts, u, glow, t, seed) {
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (6 * u)))
    for (let i = 0; i < n; i++) {
      const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f + 1.2 * u, c = LIGHTS[(i + k + seed) % 4]
      const a = (0.5 + 0.5 * glow) * (0.7 + 0.3 * Math.sin(t / 450 + i * 1.7 + seed))
      lightGlow(g, x, y, 3.5 * u, c, a * glow)
      g.fillStyle = `rgba(${c},${0.6 + 0.4 * a})`; g.beginPath(); g.arc(x, y, 0.8 * u, 0, 6.283); g.fill()
    }
  }
}
// A neighbor's window: glass by day, some lit in the evening
function nWindow(g, D, x, y, w, h, u, glow, lit) {
  g.fillStyle = D([240, 236, 226]); g.fillRect(x - 1 * u, y - 1 * u, w + 2 * u, h + 2 * u)
  const on = lit && glow > 0.3
  g.fillStyle = on ? `rgba(255,208,124,${0.4 + 0.6 * glow})` : D([118, 146, 170])
  g.fillRect(x, y, w, h)
  if (on) lightGlow(g, x + w / 2, y + h / 2, w * 1.3, '255,200,115', 0.22 * glow)
  g.fillStyle = D([240, 236, 226]); g.fillRect(x + w / 2 - 0.5 * u, y, 1 * u, h)
}

function drawLot(g, D, s, lot, o) {
  const { u, gy } = s, P = v => lot.x + v * u, Q = v => gy + v * u
  const { snowGround: snow, glow, t, moments, season } = o
  const lit = lot.lit, xmas = moments.december && lot.lights
  if (lot.k === 'spruce') { drawPine(g, D, P(0), Q(0), 96 * u, snow); return }
  if (lot.k === 'hedge') {
    for (const dx of [-17, -6, 5, 16]) {
      g.fillStyle = D([40, 80, 54]); g.beginPath(); g.ellipse(P(dx), Q(-18), 5.6 * u, 19 * u, 0, 0, 6.283); g.fill()
      if (snow) { g.fillStyle = D([246, 248, 252]); g.beginPath(); g.ellipse(P(dx), Q(-34), 3.4 * u, 3 * u, 0, 0, 6.283); g.fill() }
    }
    return
  }
  if (lot.k === 'bigtree') {
    g.strokeStyle = D([88, 64, 46]); g.lineCap = 'round'; g.lineWidth = 6 * u
    g.beginPath(); g.moveTo(P(0), Q(0)); g.lineTo(P(0), Q(-56)); g.stroke()
    g.lineWidth = 2.4 * u
    for (const [ax, ay] of [[-22, -84], [20, -88], [-30, -66], [28, -70], [2, -98]]) { g.beginPath(); g.moveTo(P(0), Q(-50)); g.quadraticCurveTo(P(ax * 0.3), Q(ay * 0.75), P(ax), Q(ay)); g.stroke() }
    g.lineCap = 'butt'
    if (season === 'winter') {
      if (snow) { g.fillStyle = D([246, 248, 252]); for (const [ax, ay] of [[-22, -84], [20, -88], [2, -98]]) { g.beginPath(); g.ellipse(P(ax), Q(ay), 3 * u, 1.2 * u, 0, 0, 6.283); g.fill() } }
      return
    }
    const sway = Math.sin(t / (1800 - o.wind * 1300)) * (0.6 + o.wind * 2.4) * u
    for (const [bx, by, br, ci] of lot.blobs) { g.fillStyle = D(TREE[season][ci], 0.93); g.beginPath(); g.arc(lot.x + bx + sway, gy + by, br, 0, 6.283); g.fill() }
    return
  }
  if (lot.k === 'tudor') {
    g.fillStyle = D([234, 224, 198]); g.fillRect(P(-55), Q(-46), 110 * u, 46 * u)
    roof(g, D, [[P(-62), Q(-44)], [P(62), Q(-44)], [P(46), Q(-74)], [P(-46), Q(-74)]], [72, 68, 80], u, snow)
    // Front gable, cream with brown half-timbering
    g.fillStyle = D([236, 226, 200]); poly(g, [[P(6), Q(-44)], [P(36), Q(-94)], [P(66), Q(-44)]]); g.fill(); g.fillRect(P(10), Q(-46), 52 * u, 46 * u)
    g.strokeStyle = D([110, 76, 50]); g.lineWidth = 1.6 * u
    g.beginPath(); g.moveTo(P(10), Q(-52)); g.lineTo(P(62), Q(-52)); g.moveTo(P(36), Q(-92)); g.lineTo(P(36), Q(-52))
    g.moveTo(P(22), Q(-52)); g.lineTo(P(30), Q(-80)); g.moveTo(P(50), Q(-52)); g.lineTo(P(42), Q(-80))
    g.moveTo(P(10), Q(-46)); g.lineTo(P(10), Q(0)); g.moveTo(P(62), Q(-46)); g.lineTo(P(62), Q(0)); g.stroke()
    g.strokeStyle = D(snow ? [246, 248, 252] : [64, 60, 70]); g.lineWidth = 3 * u
    g.beginPath(); g.moveTo(P(4), Q(-42)); g.lineTo(P(36), Q(-96)); g.lineTo(P(68), Q(-42)); g.stroke()
    nWindow(g, D, P(-46), Q(-34), 14 * u, 14 * u, u, glow, lit[0]); nWindow(g, D, P(-24), Q(-34), 14 * u, 14 * u, u, glow, lit[1])
    nWindow(g, D, P(30), Q(-74), 12 * u, 12 * u, u, glow, lit[2]); nWindow(g, D, P(42), Q(-34), 14 * u, 14 * u, u, glow, lit[0])
    g.fillStyle = D([96, 62, 44]); g.fillRect(P(18), Q(-26), 12 * u, 26 * u)
    if (xmas) holidayLights(g, [[P(-62), Q(-44)], [P(6), Q(-44)], [P(36), Q(-94)], [P(66), Q(-44)]], u, glow, t, lot.i)
    return
  }
  if (lot.k === 'redroof') {
    g.fillStyle = D([236, 232, 222]); g.fillRect(P(-50), Q(-40), 100 * u, 40 * u)
    const pts = [[P(-56), Q(-38)], [P(0), Q(-70)], [P(56), Q(-38)]]
    roof(g, D, pts, [170, 60, 50], u, snow)
    nWindow(g, D, P(-40), Q(-30), 16 * u, 14 * u, u, glow, lit[0]); nWindow(g, D, P(24), Q(-30), 16 * u, 14 * u, u, glow, lit[1])
    nWindow(g, D, P(-6), Q(-58), 12 * u, 9 * u, u, glow, lit[2])
    g.fillStyle = D([60, 92, 76]); g.fillRect(P(-6), Q(-26), 12 * u, 26 * u)
    if (xmas) holidayLights(g, pts, u, glow, t, lot.i)
    return
  }
  if (lot.k === 'bungalow') {
    g.fillStyle = D([146, 166, 118]); g.fillRect(P(-46), Q(-34), 92 * u, 34 * u)
    roof(g, D, [[P(-52), Q(-32)], [P(0), Q(-56)], [P(52), Q(-32)]], [92, 92, 98], u, snow)
    nWindow(g, D, P(-32), Q(-24), 14 * u, 12 * u, u, glow, lit[0]); nWindow(g, D, P(18), Q(-24), 14 * u, 12 * u, u, glow, lit[1])
    g.fillStyle = D([110, 74, 52]); g.fillRect(P(-5), Q(-24), 10 * u, 24 * u)
    // Front porch with red posts and railing
    g.fillStyle = D(snow ? [244, 246, 250] : [104, 104, 110]); g.fillRect(P(-42), Q(-28), 84 * u, 3.4 * u)
    g.fillStyle = D([198, 66, 56])
    for (const dx of [-40, -14, 14, 40]) g.fillRect(P(dx) - 1.1 * u, Q(-25), 2.2 * u, 25 * u)
    g.fillRect(P(-40), Q(-10), 80 * u, 1.6 * u)
    for (let dx = -38; dx <= 38; dx += 4) if (Math.abs(dx) > 6) g.fillRect(P(dx) - 0.4 * u, Q(-10), 0.8 * u, 10 * u)
    if (xmas) holidayLights(g, [[P(-42), Q(-28)], [P(42), Q(-28)]], u, glow, t, lot.i)
    return
  }
  if (lot.k === 'flat') {
    g.fillStyle = D([206, 176, 130]); g.fillRect(P(-54), Q(-40), 108 * u, 40 * u)
    g.fillStyle = D(snow ? [246, 248, 252] : [184, 154, 110]); g.fillRect(P(-55), Q(-42), 110 * u, 3.4 * u)
    for (const [dx, i] of [[-46, 0], [-28, 1], [26, 2], [40, 0]]) nWindow(g, D, P(dx), Q(-30), 11 * u, 12 * u, u, glow, lit[i])
    g.fillStyle = D([214, 214, 210]); g.fillRect(P(-28), Q(-22), 11 * u, 4.4 * u)
    g.fillStyle = D([176, 166, 146]); g.fillRect(P(-8), Q(-31), 22 * u, 3 * u)
    g.fillStyle = D([246, 244, 238]); g.fillRect(P(-2), Q(-27), 10 * u, 27 * u)
    return
  }
  if (lot.k === 'school') drawSchool(g, D, s, P, Q, o)
}

// Vale Elementary: long, low and beige under brown roofs, with a parking
// lot, flagpole, playground, a stop sign and a school-zone sign
function drawSchool(g, D, s, P, Q, o) {
  const { u, curb } = s, { snowGround: snow, glow, t, wind } = o
  // Parking lot and parked cars
  // (the right side, in front of the gym, is a grass field the kids play on)
  g.fillStyle = D(snow ? [206, 212, 222] : [128, 128, 132]); g.fillRect(P(-200), Q(1), 236 * u, curb - Q(1))
  g.fillStyle = D([236, 236, 230], 0.8); for (let dx = -190; dx <= 30; dx += 18) g.fillRect(P(dx), Q(2), 0.8 * u, Math.max(1, (curb - Q(2)) * 0.5))
  car(g, D, P(-150), Q(12), u * 0.85, CAR_COLORS[2], 1, 0)
  car(g, D, P(-112), Q(12), u * 0.85, CAR_COLORS[1], 1, 0)
  car(g, D, P(-60), Q(12), u * 0.85, CAR_COLORS[4], -1, 0)
  const wall = [224, 212, 184], brown = [122, 94, 72]
  // Wings and the gym
  g.fillStyle = D(wall); g.fillRect(P(-170), Q(-24), 130 * u, 24 * u); g.fillRect(P(70), Q(-22), 100 * u, 22 * u)
  roof(g, D, [[P(-176), Q(-22)], [P(-34), Q(-22)], [P(-44), Q(-34)], [P(-166), Q(-34)]], brown, u, snow)
  roof(g, D, [[P(64), Q(-20)], [P(176), Q(-20)], [P(166), Q(-30)], [P(74), Q(-30)]], brown, u, snow)
  g.fillStyle = D(mix(wall, [0, 0, 0], 0.04)); g.fillRect(P(-40), Q(-38), 110 * u, 38 * u)
  roof(g, D, [[P(-46), Q(-36)], [P(76), Q(-36)], [P(60), Q(-50)], [P(-30), Q(-50)]], brown, u, snow)
  // Window rows (one room still lit after dark)
  for (let dx = -164; dx < -46; dx += 14) nWindow(g, D, P(dx), Q(-17), 9 * u, 8 * u, u, glow, dx === -122)
  for (let dx = 76; dx < 166; dx += 14) nWindow(g, D, P(dx), Q(-16), 9 * u, 8 * u, u, glow, false)
  g.fillStyle = D([118, 146, 170]); g.fillRect(P(-34), Q(-32), 98 * u, 4 * u)
  // Entrance canopy and doors
  g.fillStyle = D([96, 72, 56]); g.fillRect(P(-6), Q(-22), 42 * u, 3 * u)
  g.fillStyle = D([150, 176, 196]); g.fillRect(P(4), Q(-19), 22 * u, 19 * u)
  g.fillStyle = D([96, 72, 56]); g.fillRect(P(14.6), Q(-19), 0.8 * u, 19 * u)
  // Flagpole
  g.fillStyle = D([190, 192, 196]); g.fillRect(P(-190) - 0.8 * u, Q(-78), 1.6 * u, 78 * u)
  for (let k = 0; k < 6; k++) {
    const yy = Q(-77) + k * 1.8 * u, wv = Math.sin(t / (500 - wind * 250) + k * 0.5) * (1 + wind) * u
    g.fillStyle = D(k % 2 ? [250, 250, 250] : [196, 44, 50])
    poly(g, [[P(-189), yy], [P(-171), yy + wv], [P(-171), yy + wv + 1.8 * u], [P(-189), yy + 1.8 * u]]); g.fill()
  }
  g.fillStyle = D([40, 60, 130]); g.fillRect(P(-189), Q(-77), 7 * u, 5.4 * u)
  // Playground: a little tower with a slide, and swings
  const px = P(186)
  g.fillStyle = D([60, 120, 170]); g.fillRect(px - 8 * u, Q(-16), 1.6 * u, 16 * u); g.fillRect(px + 2 * u, Q(-16), 1.6 * u, 16 * u)
  g.fillStyle = D([230, 90, 60]); poly(g, [[px - 10 * u, Q(-16)], [px - 2.4 * u, Q(-26)], [px + 5.6 * u, Q(-16)]]); g.fill()
  g.fillStyle = D([60, 120, 170]); g.fillRect(px - 9 * u, Q(-10), 13 * u, 1.6 * u)
  g.strokeStyle = D([240, 190, 50]); g.lineWidth = 2.4 * u; g.beginPath(); g.moveTo(px + 3 * u, Q(-9)); g.lineTo(px + 14 * u, Q(0)); g.stroke()
  g.strokeStyle = D([90, 90, 96]); g.lineWidth = 1 * u
  g.beginPath(); g.moveTo(P(150), Q(0)); g.lineTo(P(155), Q(-18)); g.lineTo(P(160), Q(0)); g.moveTo(P(158), Q(0)); g.lineTo(P(163), Q(-18)); g.lineTo(P(168), Q(0)); g.moveTo(P(155), Q(-18)); g.lineTo(P(163), Q(-18)); g.stroke()
  drawSchoolKids(g, D, s, P, Q, o)
  // Stop sign and school-zone sign at the curb
  const sy = curb
  g.fillStyle = D([150, 150, 154]); g.fillRect(P(-206) - 0.5 * u, sy - 20 * u, 1 * u, 20 * u); g.fillRect(P(206) - 0.5 * u, sy - 20 * u, 1 * u, 20 * u)
  g.fillStyle = D([200, 40, 40]); g.beginPath()
  for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(P(-206) + Math.cos(a) * 4 * u, sy - 22 * u + Math.sin(a) * 4 * u) }
  g.closePath(); g.fill()
  g.fillStyle = D([240, 210, 40]); poly(g, [[P(206), sy - 27 * u], [P(210), sy - 23 * u], [P(210), sy - 18 * u], [P(202), sy - 18 * u], [P(202), sy - 23 * u]]); g.fill()
  // Parking-lot lamp
  g.fillStyle = D([80, 80, 86]); g.fillRect(P(-60) - 0.6 * u, Q(-30), 1.2 * u, 30 * u)
  g.fillStyle = `rgba(255,226,170,${0.3 + 0.7 * glow})`; g.fillRect(P(-62), Q(-31), 4 * u, 1.4 * u)
  lightGlow(g, P(-60), Q(-26), 34 * u, '255,220,160', 0.35 * glow)
  // The school bus at the curb on school-day mornings and afternoons
  if (o.bus) {
    g.save(); g.translate(P(30), s.road + (s.lanes - s.road) * 0.42)
    shadow(g, 0, 0.5 * u, 36 * u, 1.6 * u)
    g.fillStyle = D([244, 190, 40]); RR(g, -36 * u, -24 * u, 64 * u, 20 * u, 3 * u); g.fill()
    poly(g, [[28 * u, -14 * u], [36 * u, -13 * u], [36 * u, -4 * u], [28 * u, -4 * u]]); g.fill()
    g.fillStyle = D([30, 30, 34]); g.fillRect(-36 * u, -11 * u, 72 * u, 1.4 * u)
    g.fillStyle = D([150, 182, 204]); for (let k = 0; k < 7; k++) g.fillRect(-32 * u + k * 8.4 * u, -21 * u, 6.4 * u, 6 * u)
    g.fillStyle = D([200, 40, 40]); g.fillRect(-38 * u, -16 * u, 2 * u, 5 * u)
    for (const wx of [-24, 20]) { g.fillStyle = D([26, 26, 30]); g.beginPath(); g.arc(wx * u, -3 * u, 3.6 * u, 0, 6.283); g.fill() }
    g.restore()
  }
}

// ── Kids at Vale Elementary ─────────────────────────────────────────────
// By day there's always someone on the swings and someone going down the
// slide; during the school day (weekdays outside July and August) the
// whole recess is out: a game of tag and two kids kicking a ball on the
// field. Nobody's out after dark or in a real downpour.
const KID_SHIRTS = [[236, 110, 90], [90, 160, 220], [250, 200, 70], [140, 200, 120], [200, 140, 220], [250, 150, 60]]
const KID_HAIR = [[96, 62, 40], [176, 120, 64], [40, 30, 26], [210, 170, 110], [70, 52, 40], [150, 90, 50]]
function schoolHours(d) {
  const day = d.getDay(), m = d.getMonth(), h = d.getHours() + d.getMinutes() / 60
  return day >= 1 && day <= 5 && m !== 6 && m !== 7 && h >= 8.6 && h <= 15.4
}
function drawSchoolKids(g, D, s, P, Q, o) {
  const { u } = s, { glow, t, rain, snowGround } = o
  if (glow > 0.45 || rain > 0.5) return
  const winter = snowGround || o.season === 'winter'
  const kh = 13 * u
  const kid = (x, y, i, extra) => person(g, D, x, y, kh, { shirt: KID_SHIRTS[i], hair: KID_HAIR[i], style: ['pony', 'short', 'buns', 'short', 'long', 'short'][i], kid: true, winter, t, phase: i, ...extra })
  // On the swing, pumping back and forth
  const a = Math.sin(t / 650) * 0.7, len = 12.5 * u
  const sx = P(159) + Math.sin(a) * len, sy = Q(-18) + Math.cos(a) * len
  g.strokeStyle = D([90, 90, 96]); g.lineWidth = Math.max(0.5, 0.4 * u)
  g.beginPath(); g.moveTo(P(159), Q(-18)); g.lineTo(sx, sy); g.stroke()
  kid(sx, sy + kh * 0.42, 0, { arms: 'up' })
  // Up the ladder, down the slide, and run around to go again
  const px = P(186), f = (t % 5200) / 5200
  let kx, ky, extra = {}
  if (f < 0.18) { const k = f / 0.18; kx = px + (2 + 13 * k) * u; ky = Q(-10 + 10 * k); extra = { arms: 'up' } }
  else if (f < 0.7) { const k = (f - 0.18) / 0.52; kx = px + (16 - 28 * k) * u; ky = Q(0); extra = { walk: t / 70, run: true } }
  else if (f < 0.88) { const k = (f - 0.7) / 0.18; kx = px - (12 - 6 * k) * u; ky = Q(-10 * k); extra = { walk: t / 120 } }
  else { kx = px - 3 * u; ky = Q(-10); extra = { wave: true } }
  kid(kx, ky, 1, extra)
  if (!schoolHours(o.date) && !o.moments.recess) return
  // Tag on the field: one chasing, one just ahead, one waiting to be "it"
  const tx = k => P(112 + Math.sin(t / 1100 - k * 0.55) * 22)
  const tdir = k => Math.cos(t / 1100 - k * 0.55)
  for (const k of [0, 1]) kid(tx(k), Q(9 + k * 5), 2 + k, { walk: t / 75 + k, run: true, wave: k === 0 && tdir(k) > 0 })
  kid(P(140), Q(6), 4, { wave: true })
  // Two kids kicking a ball back and forth in front of the entrance
  const kf = (t % 1500) / 1500, back = Math.floor(t / 1500) % 2
  const b0 = P(52), b1 = P(86), bx = back ? b1 + (b0 - b1) * kf : b0 + (b1 - b0) * kf
  kid(b0, Q(10), 5, { walk: kf < 0.12 && !back ? kf * 30 : null })
  kid(b1, Q(10), 3, { walk: kf < 0.12 && back ? kf * 30 : null, shirt: KID_SHIRTS[(3 + 2) % 6] })
  ball(g, D, bx, Q(9) - Math.sin(Math.PI * kf) * 7 * u, 1.6 * u)
}

// ── Walkers on the sidewalk ─────────────────────────────────────────────
// Each comes along every couple of minutes by day, takes its time crossing
// (a stroll, not a commute), then is gone a while. ?moment=walk keeps them out.
const WALK_DOG = { coat: [236, 232, 222], ear: [196, 150, 110], chest: [250, 248, 244] }
function drawWalkers(g, D, s, t, o) {
  if (o.reduce || o.glow > 0.6 || o.rain > 0.5) return
  const { W, u, curb, road } = s
  const y = curb + (road - curb) * 0.6
  const speed = 0.034 * u, margin = 70 * u, cross = (W + 2 * margin) / speed
  s.walkers.forEach((w, k) => {
    let since = (t + w.off) % (cross + w.gap)
    if (o.force) since = ((W * (k ? 0.72 : 0.3) + margin) / speed + t) % cross
    if (since > cross) return
    const p = since * speed - margin, d = w.dir
    const x = d > 0 ? p : W - p
    const stride = p / (5.5 * u)
    if (w.kind === 'dog') {
      // A neighbor with their dog trotting out front on the leash
      const ph = 38 * u, px = x - d * 20 * u
      dog(g, D, x, y, u * 0.95, { ...WALK_DOG, dir: d, phase: p / (3.2 * u), t })
      const hand = [px + d * ph * 0.24, y - ph * 0.45]
      person(g, D, px, y, ph, { shirt: [86, 132, 108], hair: [150, 110, 70], style: 'short', winter: o.winter, walk: stride, reach: hand, t, phase: 5 })
      g.strokeStyle = D([200, 60, 60]); g.lineWidth = Math.max(0.5, 0.45 * u)
      g.beginPath(); g.moveTo(hand[0], hand[1]); g.quadraticCurveTo((hand[0] + x + d * 6 * u) / 2, y - 6 * u, x + d * 6 * u, y - 10 * u); g.stroke()
    } else {
      // A family out for a stroll: one pushing the stroller, one alongside, a kid hopping ahead
      const ph = 39 * u, pushX = x - d * 18 * u
      stroller(g, D, x, y, u, d, o.winter)
      person(g, D, pushX, y, ph, { shirt: [214, 120, 96], hair: [60, 44, 36], style: 'long', winter: o.winter, walk: stride, reach: [x - d * 10 * u, y - 15 * u], both: true, t, phase: 6 })
      person(g, D, pushX - d * 15 * u, y, ph * 1.05, { shirt: [84, 104, 150], hair: [44, 34, 30], style: 'short', winter: o.winter, walk: stride + 1.4, t, phase: 7 })
      const hop = Math.abs(Math.sin(t / 260)) * 3 * u
      person(g, D, x + d * 16 * u, y - hop, 24 * u, { shirt: [246, 196, 80], hair: [176, 120, 64], style: 'pony', kid: true, winter: o.winter, walk: stride * 1.4, t, phase: 8 })
    }
  })
}
// A stroller facing dir: basket on two wheels, a canopy at the back, the handle behind
function stroller(g, D, x, y, u, dir, winter) {
  g.save(); g.translate(x, y); g.scale(dir, 1)
  shadow(g, 0, 0, 9 * u, 1.2 * u)
  g.strokeStyle = D([50, 50, 56]); g.lineWidth = 0.9 * u
  g.beginPath(); g.moveTo(-5 * u, -3 * u); g.lineTo(-8 * u, -9 * u); g.lineTo(-11 * u, -15 * u); g.moveTo(5 * u, -3 * u); g.lineTo(3 * u, -7 * u); g.stroke()
  for (const wx of [-5, 5]) { g.fillStyle = D([30, 30, 34]); g.beginPath(); g.arc(wx * u, -2.2 * u, 2.2 * u, 0, 6.283); g.fill() }
  const col = winter ? [120, 60, 70] : [70, 92, 128]
  g.fillStyle = D(col); RR(g, -8 * u, -12 * u, 15 * u, 6 * u, 2.5 * u); g.fill()
  g.beginPath(); g.moveTo(-8 * u, -11 * u); g.arc(-4 * u, -11 * u, 4.6 * u, Math.PI, Math.PI * 1.75); g.closePath(); g.fill()
  g.fillStyle = D(mix(col, [255, 255, 255], 0.35)); g.fillRect(-7 * u, -9.6 * u, 13 * u, 0.9 * u)
  g.restore()
}


// ── Trip gear by the truck the day before; gear put away after the season ──
function tripGear(g, D, X, y, u, camping) {
  if (camping) {
    // Tent bag, cooler and two folded camp chairs beside the truck
    g.fillStyle = D([70, 110, 80]); RR(g, X(122), y - 6 * u, 13 * u, 6 * u, 2.6 * u); g.fill()
    g.fillStyle = D([200, 60, 50]); g.fillRect(X(137), y - 8 * u, 10 * u, 8 * u)
    g.fillStyle = D([240, 240, 240]); g.fillRect(X(137), y - 9 * u, 10 * u, 1.6 * u)
    g.strokeStyle = D([60, 90, 130]); g.lineWidth = 1.2 * u
    for (const cx of [151, 155]) { g.beginPath(); g.moveTo(X(cx), y); g.lineTo(X(cx + 2), y - 11 * u); g.stroke() }
  } else {
    // Two suitcases and a duffel
    for (const [cx, w, h, col] of [[122, 9, 12, [60, 90, 140]], [133, 8, 10, [190, 80, 70]]]) {
      g.fillStyle = D(col); RR(g, X(cx), y - h * u, w * u, h * u, 1.2 * u); g.fill()
      g.fillStyle = D([40, 40, 44]); g.fillRect(X(cx + w / 2 - 1.5), y - (h + 1.6) * u, 3 * u, 1.6 * u)
    }
    duffel(g, D, X(147), y, u, [120, 150, 110])
  }
}
function gearBin(g, D, x, y, u) {
  g.fillStyle = D([150, 156, 166]); RR(g, x - 8 * u, y - 9 * u, 16 * u, 9 * u, 1.4 * u); g.fill()
  g.fillStyle = D([44, 84, 160]); g.fillRect(x - 8.6 * u, y - 10.4 * u, 17.2 * u, 1.8 * u)
  // Headgear on top
  g.strokeStyle = D([40, 40, 46]); g.lineWidth = 1.2 * u; g.beginPath(); g.arc(x, y - 11 * u, 3 * u, Math.PI, 0); g.stroke()
}

// ── Neighborhood surprises ──────────────────────────────────────────────
// Some common, some rare, each only when it fits: deer at dawn and dusk,
// an owl in the yard tree at night, fireflies on summer evenings, a
// delivery on a weekday, a snowplow after a snowfall, leaves blowing
// across in autumn, a rainbow after rain, hot air balloons on a calm
// summer morning, a meteor shower on its real nights, Santa on Christmas
// Eve. When one happens is worked out from the wall clock (each window of
// time either has one or doesn't), so resizing the screen or switching
// tabs never makes a surprise pop in or out.
// Preview: ?surprise=deer,owl,fireflies,delivery,plow,leaves,rainbow,balloons,meteors,santa
const wall = () => Date.now()
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0 }
const forced = kind => (preview('surprise') || '').split(',').map(x => x.trim()).includes(kind)
// Progress 0..1 through this window's event, or null if there isn't one now
function surprise(kind, now, period, duration, chance) {
  if (forced(kind)) return (now % duration) / duration
  const slot = Math.floor(now / period)
  const r = mulberry(hash(kind) ^ slot)
  if (r() >= chance) return null
  const start = slot * period + r() * Math.max(0, period - duration)
  const f = (now - start) / duration
  return f >= 0 && f <= 1 ? f : null
}
const envelope = f => clamp01(Math.min(f, 1 - f) * 6)
const METEOR_NIGHTS = [[0, 3], [0, 4], [3, 22], [7, 11], [7, 12], [7, 13], [9, 21], [10, 17], [11, 13], [11, 14]]

function drawSkySurprises(g, D, s, o) {
  const { W, H, hz, u } = s, { sky, sun, wx, glow, now } = o
  const d = sky.date, hour = d.getHours() + d.getMinutes() / 60, m = d.getMonth()
  // Rainbow: after (or with) rain, while the sun's out
  const rb = (wx.rain > 0 || forced('rainbow')) && (sun.e > 0.06 || forced('rainbow')) && wx.cover < 0.98 ? surprise('rainbow', now, 40 * 60e3, 10 * 60e3, 0.6) : null
  if (rb != null) {
    const a = 0.32 * envelope(rb)
    const cx = W * 0.28, cy = hz + H * 0.2, R = Math.min(W * 0.3, (cy - H * 0.04))
    const bands = [[230, 70, 70], [240, 150, 60], [240, 220, 80], [90, 190, 110], [80, 140, 230], [130, 90, 200]]
    const bw = Math.max(1.5, R * 0.035)
    bands.forEach((c, i) => { g.strokeStyle = rgb(c, a); g.lineWidth = bw; g.beginPath(); g.arc(cx, cy, R - i * bw, Math.PI, 0); g.stroke() })
  }
  // Hot air balloons: a calm, clear morning, May to October, about one day in four
  if ((m >= 4 && m <= 9 && hour >= 6.5 && hour <= 10.5 && wx.cover < 0.5 && !wx.rain && (wx.wind || 0) < 0.5 && mulberry(hash('balloons') ^ Math.floor(now / 864e5))() < 0.25) || forced('balloons')) {
    const drift = (now / 1000) % 3600 / 3600
    const cols = [[220, 80, 70], [80, 150, 210], [240, 190, 70]]
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 0.31 + drift * 0.4) % 1.2 - 0.1) * W, by = hz - (0.25 + i * 0.12) * (hz * 0.6) + Math.sin(now / 3000 + i) * 2 * u
      const r = (5 + i) * Math.max(0.8, u) * (s.full ? 1.6 : 1)
      g.fillStyle = D(cols[i]); g.beginPath(); g.ellipse(bx, by, r, r * 1.15, 0, 0, 6.283); g.fill()
      g.fillStyle = D(mix(cols[i], [255, 255, 255], 0.4)); g.fillRect(bx - r * 0.15, by - r * 1.1, r * 0.3, r * 2.1)
      g.strokeStyle = D([90, 70, 50]); g.lineWidth = 0.6; g.beginPath(); g.moveTo(bx - r * 0.5, by + r * 0.9); g.lineTo(bx - r * 0.25, by + r * 1.6); g.moveTo(bx + r * 0.5, by + r * 0.9); g.lineTo(bx + r * 0.25, by + r * 1.6); g.stroke()
      g.fillStyle = D([130, 90, 50]); g.fillRect(bx - r * 0.28, by + r * 1.6, r * 0.56, r * 0.4)
    }
  }
  // Meteor shower: on the real shower nights, a streak every few seconds
  if (glow > 0.7 && wx.cover < 0.6 && (METEOR_NIGHTS.some(([mm, dd]) => mm === m && dd === d.getDate()) || forced('meteors'))) {
    for (let lane = 0; lane < 3; lane++) {
      const f = surprise(`meteor${lane}`, now + lane * 1700, 5200, 900, 0.8)
      if (f == null) continue
      const r = mulberry(hash('m' + lane) ^ Math.floor((now + lane * 1700) / 5200))
      const x0 = W * (0.2 + r() * 0.7), y0 = hz * (0.05 + r() * 0.3), len = Math.min(W, H) * (s.full ? 0.18 : 0.6)
      const x = x0 - f * len, y = y0 + f * len * 0.45
      const grad = g.createLinearGradient(x, y, x + len * 0.25, y - len * 0.11)
      grad.addColorStop(0, `rgba(255,255,240,${0.9 * (1 - f)})`); grad.addColorStop(1, 'rgba(255,255,240,0)')
      g.strokeStyle = grad; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.25, y - len * 0.11); g.stroke()
    }
  }
  // Santa: Christmas Eve after dark, across the sky every few minutes
  if (((m === 11 && d.getDate() === 24 && hour >= 19) || (m === 11 && d.getDate() === 25 && hour < 5) || forced('santa')) && glow > 0.6) {
    const f = surprise('santa', now, 3 * 60e3, 16e3, forced('santa') ? 1 : 1)
    if (f != null) {
      const k = (s.full ? 2.2 : 1) * Math.max(0.8, u)
      const x = W * (1.1 - f * 1.3), y = hz * 0.22 + Math.sin(f * 9) * 4 * k
      g.fillStyle = 'rgba(20,20,30,0.9)'
      for (let i = 0; i < 4; i++) { const rx = x - (14 + i * 9) * k; g.beginPath(); g.ellipse(rx, y + Math.sin(now / 120 + i) * k, 3.4 * k, 1.6 * k, 0, 0, 6.283); g.fill(); g.fillRect(rx - 2 * k, y - 3 * k, 0.8 * k, 2.4 * k) }
      g.fillRect(x - 1 * k, y - 2 * k, 9 * k, 3.4 * k); g.beginPath(); g.arc(x + 6 * k, y - 4 * k, 2 * k, 0, 6.283); g.fill()
      g.fillStyle = 'rgba(255,80,70,0.95)'; g.beginPath(); g.arc(x - 14 * k, y - 0.4 * k, 0.8 * k, 0, 6.283); g.fill()
    }
  }
}

function drawGroundSurprises(g, D, s, o) {
  const { W, u, gy, road, lanes } = s, { X, fy, sky, sun, wx, glow, season, snowGround, now } = o
  const d = sky.date, hour = d.getHours() + d.getMinutes() / 60, m = d.getMonth()
  // Deer: two of them wander across the yard at dawn or dusk, stopping to graze
  if ((sun.e > -0.08 && sun.e < 0.22 && (wx.rain || 0) < 0.6) || forced('deer')) {
    const f = surprise('deer', now, 25 * 60e3, 60e3, 0.55)
    if (f != null) {
      const walk = f < 0.4 ? f / 0.4 * 0.45 : f < 0.62 ? 0.45 : 0.45 + (f - 0.62) / 0.38 * 0.55
      const x = -30 * u + walk * (W + 60 * u), grazing = f >= 0.4 && f < 0.62
      deer(g, D, x, fy + 2 * u, u, grazing, now, 1)
      deer(g, D, x - 18 * u, fy + 5 * u, u * 0.75, grazing, now + 400, 1)
    }
  }
  // An owl in the yard tree at night, blinking and turning its head
  if (glow > 0.75 || forced('owl')) {
    const f = surprise('owl', now, 12 * 60e3, 5 * 60e3, 0.7)
    if (f != null) {
      const ox = X(-104), oy = gy - 56 * u, k = u * 1.1
      g.fillStyle = D([110, 86, 64]); g.beginPath(); g.ellipse(ox, oy, 3.2 * k, 4.4 * k, 0, 0, 6.283); g.fill()
      g.beginPath(); g.arc(ox, oy - 4.4 * k, 2.8 * k, 0, 6.283); g.fill()
      poly(g, [[ox - 2.6 * k, oy - 6 * k], [ox - 1.6 * k, oy - 8 * k], [ox - 1 * k, oy - 6.2 * k]]); g.fill()
      poly(g, [[ox + 2.6 * k, oy - 6 * k], [ox + 1.6 * k, oy - 8 * k], [ox + 1 * k, oy - 6.2 * k]]); g.fill()
      const blink = (now % 4200) < 180, turn = Math.sin(now / 2600) * 0.5 * k
      g.fillStyle = blink ? D([110, 86, 64]) : 'rgba(255,214,90,0.95)'
      for (const sx of [-1, 1]) { g.beginPath(); g.arc(ox + sx * 1.1 * k + turn, oy - 4.6 * k, 0.8 * k, 0, 6.283); g.fill() }
    }
  }
  // A delivery van stops out front on a weekday; the driver runs a box up to the porch
  if ((d.getDay() >= 1 && d.getDay() <= 5 && hour >= 10 && hour <= 17 && (wx.snow || 0) < 0.6) || forced('delivery')) {
    const f = surprise('delivery', now, 50 * 60e3, 70e3, 0.55)
    if (f != null) {
      const stopX = X(-20), startX = W + 60 * u
      const vx = f < 0.25 ? startX + (stopX - startX) * (f / 0.25) : f < 0.8 ? stopX : stopX - (f - 0.8) / 0.2 * (stopX + 80 * u)
      const vy = road + (lanes - road) * 0.42
      van(g, D, vx, vy, u * 1.1, glow)
      if (f > 0.3 && f < 0.75) {
        const p = f < 0.52 ? (f - 0.3) / 0.22 : 1 - (f - 0.52) / 0.23
        const px = stopX + (X(0) - stopX) * p, py = s.curb + (gy - s.curb) * p
        g.fillStyle = D([110, 84, 60]); g.fillRect(px - 2 * u, py - 18 * u, 4 * u, 10 * u)
        g.fillStyle = D(SKIN); g.beginPath(); g.arc(px, py - 20 * u, 2 * u, 0, 6.283); g.fill()
        g.strokeStyle = D([60, 60, 70]); g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(px - 1 * u, py - 8 * u); g.lineTo(px - 1.4 * u, py); g.moveTo(px + 1 * u, py - 8 * u); g.lineTo(px + 1.4 * u, py); g.stroke()
        if (f < 0.52) { g.fillStyle = D([196, 150, 96]); g.fillRect(px + 1.5 * u, py - 15 * u, 5 * u, 4 * u) }
      }
      if (f >= 0.52) { g.fillStyle = D([196, 150, 96]); g.fillRect(X(8), gy - 4 * u, 5 * u, 4 * u) }
    }
  }
  // Fireflies on summer evenings
  if ((m >= 5 && m <= 7 && glow > 0.35 && hour >= 20 && hour <= 23.5 && !wx.rain && !snowGround) || forced('fireflies')) {
    const r = mulberry(77)
    for (let i = 0; i < 26; i++) {
      const bx = r() * W, by = gy - r() * 24 * u + (fy - gy) * r(), ph = r() * 6.28
      const x = bx + Math.sin(now / 1900 + ph) * 8 * u, y = by + Math.cos(now / 2300 + ph) * 4 * u
      const a = Math.max(0, Math.sin(now / 700 + ph * 3)) ** 3
      if (a < 0.05) continue
      lightGlow(g, x, y, 4 * u, '220,255,140', 0.6 * a)
      g.fillStyle = `rgba(230,255,160,${a})`; g.beginPath(); g.arc(x, y, 0.7 * Math.max(0.8, u), 0, 6.283); g.fill()
    }
  }
  void season
}

function drawRoadSurprises(g, D, s, o) {
  const { W, u, road, lanes } = s, { sky, wx, season, snowGround, now } = o
  const hour = sky.date.getHours()
  // Snowplow after a snowfall (or while it's snowing), now and then
  if ((snowGround && ((wx.snow || 0) > 0 || (hour >= 5 && hour <= 10))) || forced('plow')) {
    const f = surprise('plow', now, 6 * 60e3, 22e3, 0.8)
    if (f != null) {
      const x = -60 * u + f * (W + 120 * u), y = road + (lanes - road) * 0.86, k = u * 1.2
      g.fillStyle = D([240, 150, 40]); g.fillRect(x - 16 * k, y - 13 * k, 22 * k, 9 * k); g.fillRect(x + 6 * k, y - 18 * k, 9 * k, 14 * k)
      g.fillStyle = D([150, 182, 204]); g.fillRect(x + 8 * k, y - 16 * k, 6 * k, 5 * k)
      g.fillStyle = D([90, 96, 110]); poly(g, [[x + 16 * k, y - 10 * k], [x + 23 * k, y - 13 * k], [x + 23 * k, y], [x + 16 * k, y - 2 * k]]); g.fill()
      for (const wx2 of [-10, 9]) { g.fillStyle = D([26, 26, 30]); g.beginPath(); g.arc(x + wx2 * k, y - 3 * k, 3 * k, 0, 6.283); g.fill() }
      const blink = (now % 800) < 400
      lightGlow(g, x + 10 * k, y - 19 * k, 8 * k, '255,180,60', blink ? 0.8 : 0.2)
      g.fillStyle = 'rgba(248,250,255,0.85)'
      for (let i = 0; i < 7; i++) { const sx = x + (24 + i * 2.4) * k, sy = y - (4 + Math.sin(now / 90 + i) * 3 + i * 0.8) * k; g.beginPath(); g.arc(sx, sy, 1.3 * k, 0, 6.283); g.fill() }
    }
  }
  // Leaves blowing across the street in autumn (more often when it's windy)
  if ((season === 'fall' && !snowGround) || forced('leaves')) {
    const f = surprise('leaves', now, 70e3, 9e3, (wx.wind || 0) > 0 ? 0.9 : 0.45)
    if (f != null) {
      const r = mulberry(31)
      for (let i = 0; i < 12; i++) {
        const off = r(), y0 = s.curb + r() * (lanes - s.curb), col = TREE.fall[i % 5]
        const x = (f * 1.25 - off * 0.3) * (W + 40) - 20, y = y0 + Math.sin(now / 150 + i) * 3 * u - Math.abs(Math.sin(now / 300 + i)) * 4 * u
        g.save(); g.translate(x, y); g.rotate(now / 160 + i)
        g.fillStyle = D(col); g.beginPath(); g.ellipse(0, 0, 1.8 * Math.max(0.8, u), 1 * Math.max(0.8, u), 0, 0, 6.283); g.fill(); g.restore()
      }
    }
  }
}

function deer(g, D, x, y, u, grazing, now, dir) {
  const k = u * 1.15, coat = [150, 104, 66], bob = Math.sin(now / 160) * 0.4 * k
  g.save(); g.translate(x, y); g.scale(dir, 1)
  shadow(g, 0, 0, 9 * k, 1.2 * k)
  g.strokeStyle = D([110, 76, 48]); g.lineWidth = 1.3 * k; g.lineCap = 'round'
  const step = grazing ? 0 : Math.sin(now / 160) * 2 * k
  g.beginPath(); for (const [lx, sw] of [[-6, step], [-4, -step], [5, -step], [7, step]]) { g.moveTo(lx * k, -8 * k); g.lineTo(lx * k + sw, 0) } g.stroke()
  g.fillStyle = D(coat); g.beginPath(); g.ellipse(0, -10 * k + bob, 8.5 * k, 3.6 * k, 0, 0, 6.283); g.fill()
  g.fillStyle = D([236, 226, 210]); g.beginPath(); g.ellipse(-8.2 * k, -11 * k + bob, 1.4 * k, 1.8 * k, 0, 0, 6.283); g.fill()
  // Neck and head: up and watchful, or down grazing
  const hx = grazing ? 10 * k : 9 * k, hy = grazing ? -3 * k : -19 * k
  g.strokeStyle = D(coat); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(6 * k, -11 * k + bob); g.lineTo(hx, hy + 2 * k); g.stroke()
  g.fillStyle = D(coat); g.beginPath(); g.ellipse(hx + 1.5 * k, hy, 2.6 * k, 1.6 * k, grazing ? 0.6 : 0.2, 0, 6.283); g.fill()
  g.beginPath(); g.ellipse(hx - 0.6 * k, hy - 2 * k, 0.8 * k, 1.6 * k, -0.5, 0, 6.283); g.fill()
  g.lineCap = 'butt'; g.restore()
}

function van(g, D, x, y, u, glow) {
  g.save(); g.translate(x, y); g.scale(-1, 1)
  shadow(g, 0, 0.5 * u, 17 * u, 1.4 * u)
  g.fillStyle = D([236, 236, 232]); RR(g, -17 * u, -17 * u, 30 * u, 15 * u, 2 * u); g.fill()
  poly(g, [[13 * u, -12 * u], [18 * u, -10 * u], [18 * u, -2 * u], [13 * u, -2 * u]]); g.fill()
  g.fillStyle = D([150, 182, 204]); poly(g, [[13 * u, -11.5 * u], [17 * u, -10 * u], [17 * u, -7 * u], [13 * u, -7 * u]]); g.fill()
  g.fillStyle = D([60, 110, 170]); g.fillRect(-15 * u, -9 * u, 26 * u, 2 * u)
  for (const wx of [-10, 11]) { g.fillStyle = D([26, 26, 30]); g.beginPath(); g.arc(wx * u, -2 * u, 2.6 * u, 0, 6.283); g.fill() }
  if (glow > 0.2) lightGlow(g, 19 * u, -5 * u, 12 * u, '255,236,180', 0.5 * glow)
  g.restore()
}

// ── Tap targets in the header scene ─────────────────────────────────────
// Where the truck, the windows, the mailbox, the bags and the house are on
// screen, so a tap can go somewhere useful (see SceneCanvas). In CSS
// pixels, most specific first. No labels are drawn for them.
export function sceneHotspots(s, moments = {}) {
  if (!s) return []
  const { u, gy, hx } = s
  const X = v => hx + v * u, Y = v => gy + v * u
  const truckY = gy + Math.min((s.curb - gy) * 0.3, 12 * u)
  const fy = s.front
  const spots = []
  if (moments.bags) spots.push({ id: 'bags', x: X(-34), y: Y(-10), w: 14 * u, h: 11 * u }, { id: 'bags', x: X(15), y: Y(-10), w: 14 * u, h: 11 * u })
  spots.push({ id: 'mailbox', x: X(-52), y: fy + 6 * u - 18 * u, w: 12 * u, h: 20 * u })
  if (moments.trip?.state !== 'active') spots.push({ id: 'truck', x: X(62), y: truckY - 33 * u, w: 60 * u, h: 34 * u })
  spots.push({ id: 'kitchen', x: X(24), y: Y(-48), w: 26 * u, h: 30 * u })
  spots.push({ id: moments.december ? 'tree' : 'tv', x: X(-50), y: Y(-48), w: 26 * u, h: 30 * u })
  spots.push({ id: 'house', x: X(-70), y: Y(-118), w: 196 * u, h: 118 * u })
  return spots
}


// ── Props in the windows: tonight's movie, a game, a puzzle, treats ──
function windowProps(g, D, o) {
  const { X, Y, u, t, glow, moments } = o
  const w = moments.watchNight
  // Living room (left window): blankets on the couch and a bowl of popcorn
  // set out for tonight's movie; after, the empty bowl and a folded blanket
  if (w === 'ready' || w === 'recent') {
    g.fillStyle = D([110, 84, 120]); g.fillRect(X(-47), Y(-27), 20 * u, 5 * u)
    g.fillStyle = D(w === 'ready' ? [214, 120, 110] : [170, 150, 190]); g.fillRect(X(-45), Y(-29), w === 'ready' ? 12 * u : 6 * u, 3 * u)
    g.fillStyle = D([220, 60, 60]); poly(g, [[X(-33), Y(-21)], [X(-28), Y(-21)], [X(-29), Y(-24)], [X(-32), Y(-24)]]); g.fill()
    if (w === 'ready') { g.fillStyle = D([250, 244, 220]); for (const k of [0, 1, 2]) { g.beginPath(); g.arc(X(-32 + k * 1.4), Y(-24.4 - (k % 2) * 0.6), 0.9 * u, 0, 6.283); g.fill() } }
  }
  const a = moments.act
  if (!a) return
  const sillY = Y(-20.4)
  // Kitchen (right window) things
  if (a.key === 'soda') for (const [k, col] of [[0, [230, 80, 110]], [1, [90, 190, 230]], [2, [150, 220, 110]]]) {
    g.fillStyle = D(col, 0.9); g.fillRect(X(29 + k * 6), sillY - 5 * u, 3 * u, 5 * u); g.fillStyle = D([250, 250, 250]); g.fillRect(X(29 + k * 6), sillY - 5.6 * u, 3 * u, 0.8 * u)
  }
  if (a.key === 'cocoa' || a.key === 'sundae') for (const k of [0, 1, 2]) {
    g.fillStyle = D(a.key === 'cocoa' ? [200, 80, 70] : [240, 236, 228]); g.fillRect(X(29 + k * 6), sillY - 3.4 * u, 3.6 * u, 3.4 * u)
    if (a.key === 'sundae') { g.fillStyle = D([[240, 180, 200], [250, 240, 210], [120, 80, 60]][k]); g.beginPath(); g.arc(X(30.8 + k * 6), sillY - 3.8 * u, 1.6 * u, 0, 6.283); g.fill() }
    else if (a.state !== 'recent') { const f = ((t / 1800) + k / 3) % 1; g.fillStyle = `rgba(255,255,255,${0.4 * (1 - f)})`; g.beginPath(); g.arc(X(30.8 + k * 6), sillY - (5 + f * 7) * u, (0.8 + f * 1.4) * u, 0, 6.283); g.fill() }
  }
  if (a.key === 'snacks') for (const k of [0, 1, 2, 3]) { g.fillStyle = D([[214, 160, 90], [240, 200, 80], [200, 90, 70], [160, 200, 110]][k]); g.beginPath(); g.ellipse(X(29 + k * 5), sillY - 1.2 * u, 2 * u, 1.3 * u, 0, 0, 6.283); g.fill() }
  if (a.key === 'puzzle' || a.key === 'games') {
    g.fillStyle = D([120, 80, 52]); g.fillRect(X(27), Y(-27), 20 * u, 2 * u)
    const cols = [[200, 80, 80], [80, 140, 200], [230, 200, 80], [110, 180, 110]]
    for (let k = 0; k < (a.key === 'puzzle' ? 8 : 4); k++) { g.fillStyle = D(cols[k % 4]); g.fillRect(X(29 + (k % 4) * 4), Y(-28.6 - (k >= 4 ? 1.2 : 0)), (a.key === 'puzzle' ? 3.6 : 2) * u, 1.2 * u) }
  }
  // Upstairs (the gable window): the game monitor's glow, or a guitar out
  if (a.key === 'gaming' && glow > 0.1) {
    const fl = 0.5 + 0.3 * Math.sin(t / 140) + 0.2 * Math.sin(t / 47)
    g.fillStyle = `rgba(120,230,200,${0.35 * fl})`; g.fillRect(X(-8), Y(-90), 16 * u, 14 * u)
    g.fillStyle = D([40, 44, 56]); g.fillRect(X(-4), Y(-86), 8 * u, 5 * u)
  }
  if (a.key === 'music') {
    g.fillStyle = D([170, 110, 60]); g.beginPath(); g.ellipse(X(-2), Y(-79), 2.4 * u, 3 * u, 0.3, 0, 6.283); g.fill()
    g.strokeStyle = D([90, 60, 40]); g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(X(-1), Y(-81)); g.lineTo(X(3), Y(-89)); g.stroke()
  }
}

// ── Props in the yard: projects, errands, tonight's fire ──
function homeProps(g, D, o) {
  const { u, X, gy, fy, glow, t, snowGround, moments } = o
  const m = moments
  // Paint cans on a drop cloth by the house
  if (m.paintCans) {
    g.fillStyle = D([214, 210, 200]); g.beginPath(); g.ellipse(X(-62), gy + 2 * u, 9 * u, 2 * u, 0, 0, 6.283); g.fill()
    for (const [px, col] of [[-66, [90, 130, 170]], [-59, [200, 180, 140]]]) { g.fillStyle = D([180, 182, 188]); g.fillRect(X(px), gy - 4 * u, 5 * u, 5 * u); g.fillStyle = D(col); g.fillRect(X(px), gy - 4 * u, 5 * u, 1.2 * u) }
  }
  // A ladder against the house and a toolbox (a repair job)
  if (m.ladder) {
    g.strokeStyle = D([170, 170, 176]); g.lineWidth = 1 * u; g.beginPath()
    g.moveTo(X(46), gy); g.lineTo(X(52), gy - 44 * u); g.moveTo(X(52), gy); g.lineTo(X(58), gy - 44 * u); g.stroke()
    g.lineWidth = 0.7 * u; g.beginPath(); for (let k = 1; k < 8; k++) { g.moveTo(X(46 + k * 0.75), gy - k * 5.5 * u); g.lineTo(X(52 + k * 0.75), gy - k * 5.5 * u) } g.stroke()
    g.fillStyle = D([200, 50, 50]); g.fillRect(X(60), gy - 4 * u, 8 * u, 4 * u); g.fillStyle = D([60, 60, 64]); g.fillRect(X(62.5), gy - 5.2 * u, 3 * u, 1.2 * u)
  }
  if (m.wateringCan && !snowGround) {
    g.fillStyle = D([100, 160, 140]); g.fillRect(X(-70), gy - 4 * u, 5 * u, 4 * u)
    g.strokeStyle = D([100, 160, 140]); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(X(-65), gy - 3 * u); g.lineTo(X(-61), gy - 6 * u); g.stroke()
  }
  // Bins at the curb on garbage day
  if (m.binsOut) for (const [px, col] of [[-62, [56, 96, 70]], [-55, [50, 90, 150]]]) {
    g.fillStyle = D(col); g.fillRect(X(px), fy + 6 * u - 10 * u, 6 * u, 10 * u); g.fillStyle = D(mix(col, [0, 0, 0], 0.25)); g.fillRect(X(px - 0.4), fy + 6 * u - 11 * u, 6.8 * u, 1.4 * u)
  }
  // Just home with the shopping: bags on the porch step
  if (m.groceryBags) for (const px of [8, 13]) {
    g.fillStyle = D([196, 160, 110]); g.fillRect(X(px), gy - 6.4 * u, 4.4 * u, 5 * u)
    g.fillStyle = D([120, 170, 90]); g.beginPath(); g.ellipse(X(px + 2.2), gy - 6.6 * u, 1.6 * u, 1 * u, 0, 0, 6.283); g.fill()
  }
  if (m.gifts) for (const [px, col] of [[-20, [200, 50, 60]], [-16, [60, 120, 190]]]) { g.fillStyle = D(col); g.fillRect(X(px), gy - 4.4 * u, 3.6 * u, 3.6 * u); g.fillStyle = D([250, 240, 210]); g.fillRect(X(px + 1.5), gy - 4.4 * u, 0.6 * u, 3.6 * u) }
  // A new toy for the dogs
  if (m.petToy) { g.fillStyle = D([230, 90, 70]); g.beginPath(); g.arc(X(-38), fy, 1.5 * u, 0, 6.283); g.fill(); g.strokeStyle = D([90, 140, 200]); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(X(-36.5), fy); g.lineTo(X(-33), fy - 1 * u); g.stroke() }
  // Patio furniture: out for the season, or covered for the winter
  if (m.patio) {
    const px = X(-196)
    if (m.patio === 'covered') { g.fillStyle = D([110, 120, 132]); RR(g, px - 9 * u, gy - 8 * u, 22 * u, 8 * u, 3 * u); g.fill() }
    else {
      g.fillStyle = D([150, 110, 70]); g.fillRect(px - 5 * u, gy - 7 * u, 14 * u, 1.4 * u); g.fillRect(px + 1 * u, gy - 7 * u, 1.2 * u, 7 * u)
      for (const cx of [-10, 12]) { g.fillRect(px + cx * u, gy - 4 * u, 4 * u, 1 * u); g.fillRect(px + cx * u, gy - 8 * u, 1 * u, 8 * u) }
      g.fillStyle = D([230, 110, 90]); poly(g, [[px - 6 * u, gy - 15 * u], [px + 2 * u, gy - 19 * u], [px + 10 * u, gy - 15 * u]]); g.fill()
      g.fillRect(px + 1.6 * u, gy - 15 * u, 0.6 * u, 8 * u)
    }
  }
  // The RV and boat under their winter covers, beside the garage
  if (m.covers) {
    const bx = X(134)
    g.fillStyle = D([70, 100, 140]); RR(g, bx, gy - 9 * u, 22 * u, 8 * u, 4 * u); g.fill()
    g.fillStyle = D([40, 40, 44]); g.beginPath(); g.arc(bx + 6 * u, gy - 1 * u, 1.6 * u, 0, 6.283); g.arc(bx + 16 * u, gy - 1 * u, 1.6 * u, 0, 6.283); g.fill()
    if (snowGround) { g.fillStyle = D([248, 250, 255]); RR(g, bx + 1 * u, gy - 9.6 * u, 20 * u, 2 * u, 1 * u); g.fill() }
  }
  // The fire pit: chairs set round it (tonight's plan), lit (tonight),
  // or the embers after
  const a = m.act
  if (a?.key === 'fire') {
    const fx = X(-176), fyy = gy + 3 * u
    g.fillStyle = D([120, 116, 112]); g.beginPath(); g.ellipse(fx, fyy, 7 * u, 2.4 * u, 0, 0, 6.283); g.fill()
    g.fillStyle = D([60, 50, 44]); g.beginPath(); g.ellipse(fx, fyy - 0.6 * u, 5 * u, 1.5 * u, 0, 0, 6.283); g.fill()
    g.fillStyle = D([190, 90, 60])
    for (const cx of [-13, 11]) { g.fillRect(fx + cx * u, fyy - 6 * u, 4 * u, 1.2 * u); g.fillRect(fx + (cx + (cx < 0 ? 0 : 3)) * u, fyy - 11 * u, 1.2 * u, 11 * u) }
    if (a.state === 'now') {
      for (let k = 0; k < 4; k++) {
        const fl = Math.sin(t / (90 + k * 23) + k) * 0.8
        g.fillStyle = `rgba(${k % 2 ? '255,200,80' : '255,120,40'},0.9)`
        poly(g, [[fx - 3 * u + k * 1.8 * u, fyy - 1 * u], [fx - 2 * u + k * 1.8 * u + fl * u, fyy - (6 + k % 3) * u], [fx - 1 * u + k * 1.8 * u, fyy - 1 * u]]); g.fill()
      }
      lightGlow(g, fx, fyy - 4 * u, 34 * u, '255,170,90', 0.55 * Math.max(glow, 0.4))
    } else if (a.state === 'recent') {
      g.fillStyle = `rgba(255,90,40,${0.4 + 0.2 * Math.sin(t / 600)})`; g.beginPath(); g.ellipse(fx, fyy - 0.8 * u, 3 * u, 0.9 * u, 0, 0, 6.283); g.fill()
      for (let i = 0; i < 3; i++) { const f = ((t / 3000) + i / 3) % 1; g.fillStyle = `rgba(200,200,210,${0.25 * (1 - f)})`; g.beginPath(); g.arc(fx + Math.sin(f * 5 + i) * 2 * u, fyy - 3 * u - f * 16 * u, (1 + f * 3) * u, 0, 6.283); g.fill() }
    }
  }
}

// ── The moon in its phase ───────────────────────────────────────────────
// The lit part is a half disc on the sunward side plus (gibbous) or minus
// (crescent) a half ellipse whose width follows the phase. Waxing moons
// are lit on the right, waning on the left (as seen from up north). The
// dark part shows faintly, the way earthshine does.
const CRATERS = [[-0.3, -0.25, 0.18], [0.25, 0.3, 0.14], [0.35, -0.35, 0.1], [-0.1, 0.45, 0.12], [-0.45, 0.15, 0.09]]
function drawMoon(g, x, y, r, m, alpha, night) {
  g.save(); g.globalAlpha = alpha
  if (night > 0) {
    const gl = g.createRadialGradient(x, y, 0, x, y, r * 7)
    gl.addColorStop(0, `rgba(220,228,255,${0.28 * m.illum * night})`); gl.addColorStop(1, 'rgba(220,228,255,0)')
    g.fillStyle = gl; g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14)
  }
  g.fillStyle = `rgba(150,160,190,${0.18 + 0.12 * night})`; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill()
  g.translate(x, y); if (!m.waxing) g.scale(-1, 1)
  const k = Math.cos(2 * Math.PI * m.phase), rx = r * Math.abs(k)
  g.beginPath(); g.moveTo(0, -r); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false)
  if (k > 0) g.ellipse(0, 0, Math.max(rx, 0.01), r, 0, Math.PI / 2, -Math.PI / 2, true)
  else g.ellipse(0, 0, Math.max(rx, 0.01), r, 0, Math.PI / 2, Math.PI * 1.5, false)
  g.closePath(); g.fillStyle = '#F0ECDC'; g.fill()
  g.clip(); g.fillStyle = 'rgba(176,170,150,.45)'
  for (const [cx, cy, cr] of CRATERS) { g.beginPath(); g.arc(cx * r, cy * r, cr * r, 0, 6.283); g.fill() }
  g.restore()
}

// ── Pieces ──────────────────────────────────────────────────────────────
const RR = (g, x, y, w, h, r) => {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath()
}
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }
function shadow(g, x, y, rx, ry) { g.fillStyle = 'rgba(10,12,20,.18)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill() }
function lightGlow(g, x, y, r, color, a) {
  if (a <= 0) return
  const gr = g.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, `rgba(${color},${a})`); gr.addColorStop(1, `rgba(${color},0)`)
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2)
}

function drawPine(g, D, x, y, h, snow) {
  for (let i = 0; i < 4; i++) {
    const ty = y - h * (i / 4) - h * 0.05, w = h * 0.3 * (1 - i / 4 * 0.7)
    g.fillStyle = D(i % 2 ? [40, 74, 56] : [46, 82, 60]); poly(g, [[x - w, ty], [x, ty - h * 0.36], [x + w, ty]]); g.fill()
    if (snow) { g.fillStyle = D([236, 240, 248], 0.85); poly(g, [[x - w * 0.5, ty - h * 0.12], [x, ty - h * 0.35], [x + w * 0.5, ty - h * 0.12], [x, ty - h * 0.2]]); g.fill() }
  }
  g.fillStyle = D([90, 62, 42]); g.fillRect(x - h * 0.03, y - h * 0.06, h * 0.06, h * 0.08)
}

function drawFence(g, D, x0, x1, y, u, snow) {
  const h = 13 * u
  g.fillStyle = D([238, 234, 224])
  g.fillRect(x0, y - h * 0.75, x1 - x0, 1.6 * u); g.fillRect(x0, y - h * 0.3, x1 - x0, 1.6 * u)
  for (let x = x0; x <= x1; x += 5 * u) { poly(g, [[x - 1.3 * u, y], [x - 1.3 * u, y - h + 1.5 * u], [x, y - h], [x + 1.3 * u, y - h + 1.5 * u], [x + 1.3 * u, y]]); g.fill() }
  if (snow) { g.fillStyle = D([250, 252, 255]); g.fillRect(x0, y - h * 0.75 - 1.2 * u, x1 - x0, 1.4 * u) }
}

function drawTree(g, D, s, x, y, u, season, snow, t, wind = 0) {
  g.strokeStyle = D([92, 66, 48]); g.lineCap = 'round'
  g.lineWidth = 6 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 50 * u); g.stroke()
  g.lineWidth = 2.4 * u
  for (const [lx, ly, bend] of s.limbs) {
    g.beginPath(); g.moveTo(x, y - 46 * u); g.quadraticCurveTo(x + lx * 0.4 + bend * 10 * u, y + ly * 0.7 - 10 * u, x + lx, y + ly - 18 * u); g.stroke()
    if (season === 'winter') {
      g.lineWidth = 1.2 * u
      g.beginPath(); g.moveTo(x + lx * 0.7, y + ly * 0.85 - 14 * u); g.lineTo(x + lx * 0.95 + 6 * u * Math.sign(lx || 1), y + ly - 26 * u); g.stroke()
      g.lineWidth = 2.4 * u
      if (snow) { g.fillStyle = D([246, 248, 252]); g.beginPath(); g.ellipse(x + lx * 0.85, y + ly - 19 * u, 3 * u, 1.2 * u, 0, 0, 6.283); g.fill() }
    }
  }
  g.lineCap = 'butt'
  if (season === 'winter') return
  // A slow sway on a calm day; a quicker, bigger one when it's breezy or windy
  const pal = TREE[season], sway = (Math.sin(t / (1800 - wind * 1300)) * (0.8 + wind * 3.2) + wind * 2) * u
  for (const [bx, by, br, ci] of s.blobs) { g.fillStyle = D(pal[ci], 0.92); g.beginPath(); g.arc(x + bx + sway * (-by / (70 * u)), y + by, br, 0, 6.283); g.fill() }
}

function drawHouse(g, D, s, o) {
  const { u, X, gy, glow, snowGround, moments, show, t, season, frost } = o
  const Y = v => gy + v * u
  const siding = [204, 182, 150], trim = [242, 238, 228], roof = [76, 80, 96]
  // Chimney and its smoke
  g.fillStyle = D([150, 80, 62]); g.fillRect(X(24), Y(-108), 12 * u, 30 * u)
  g.fillStyle = D([120, 64, 50]); g.fillRect(X(22.5), Y(-110), 15 * u, 3 * u)
  const smoky = season === 'winter' || ((season === 'fall' || season === 'spring') && glow > 0.2)
  if (smoky) for (let i = 0; i < 5; i++) {
    const f = ((t / 2600) + i / 5) % 1
    g.fillStyle = `rgba(236,236,242,${0.32 * (1 - f)})`; g.beginPath()
    g.arc(X(30) + Math.sin(f * 6 + i) * 4 * u + f * 14 * u, Y(-114) - f * 46 * u, (3 + f * 8) * u, 0, 6.283); g.fill()
  }
  // Garage
  g.fillStyle = D(mix(siding, [0, 0, 0], 0.06)); g.fillRect(X(56), Y(-44), 70 * u, 44 * u)
  g.fillStyle = D(roof); poly(g, [[X(54), Y(-42)], [X(130), Y(-42)], [X(120), Y(-58)], [X(56), Y(-58)]]); g.fill()
  if (snowGround) { g.fillStyle = D([246, 248, 252]); poly(g, [[X(56), Y(-58)], [X(120), Y(-58)], [X(123), Y(-54)], [X(56), Y(-54)]]); g.fill() }
  g.fillStyle = D([236, 230, 218]); g.fillRect(X(68), Y(-34), 46 * u, 34 * u)
  g.fillStyle = D([200, 194, 182]); for (let k = 1; k < 4; k++) g.fillRect(X(68), Y(-34 + k * 8.5), 46 * u, 0.8 * u)
  // Garage just cleaned out: door up, shelves tidy
  if (moments.garageOpen) {
    g.fillStyle = D([70, 66, 64]); g.fillRect(X(68), Y(-28), 46 * u, 28 * u)
    g.fillStyle = D([236, 230, 218]); g.fillRect(X(68), Y(-34), 46 * u, 6 * u)
    g.fillStyle = D([150, 120, 90]); for (const sy of [-22, -13]) g.fillRect(X(72), Y(sy), 38 * u, 1.2 * u)
    const box = [[200, 170, 120], [90, 130, 170], [180, 90, 80]]
    for (let k = 0; k < 6; k++) { g.fillStyle = D(box[k % 3]); g.fillRect(X(73 + k * 6), Y(k < 3 ? -27 : -18), 5 * u, 5 * u) }
  }
  // Main house
  g.fillStyle = D(siding); g.fillRect(X(-58), Y(-62), 116 * u, 62 * u)
  g.fillStyle = D(mix(siding, [60, 40, 20], 0.18))
  for (let y = -58; y < 0; y += 5) g.fillRect(X(-58), Y(y), 116 * u, 0.5 * u)
  // Roof
  g.fillStyle = D(roof); poly(g, [[X(-70), Y(-58)], [X(0), Y(-118)], [X(70), Y(-58)]]); g.fill()
  g.strokeStyle = D(trim); g.lineWidth = 2.2 * u; g.beginPath(); g.moveTo(X(-70), Y(-58)); g.lineTo(X(0), Y(-118)); g.lineTo(X(70), Y(-58)); g.stroke()
  if (snowGround) {
    g.fillStyle = D([248, 250, 255])
    poly(g, [[X(-70), Y(-58)], [X(0), Y(-118)], [X(70), Y(-58)], [X(64), Y(-58)], [X(0), Y(-112)], [X(-64), Y(-58)]]); g.fill()
  }
  // Gable window
  windowGlass(g, D, X(-8), Y(-90), 16 * u, 14 * u, u, glow, 0.6, t, 0, frost)
  // Lower windows with shutters
  for (const [x0, i] of [[-48, 1], [26, 2]]) {
    g.fillStyle = D([62, 96, 84]); g.fillRect(X(x0 - 5), Y(-46), 4 * u, 26 * u); g.fillRect(X(x0 + 23), Y(-46), 4 * u, 26 * u)
    windowGlass(g, D, X(x0), Y(-46), 22 * u, 26 * u, u, glow, 1, t, i, frost)
    g.fillStyle = D(trim); g.fillRect(X(x0 - 2), Y(-20), 26 * u, 2.4 * u)
    if (snowGround) { g.fillStyle = D([250, 252, 255]); g.fillRect(X(x0 - 2), Y(-21.4), 26 * u, 1.6 * u) }
  }
  // A Christmas tree in the left window
  if (moments.december) {
    const cx = X(-37), cy = Y(-21)
    g.fillStyle = D([46, 96, 60]); poly(g, [[cx - 7 * u, cy], [cx, cy - 20 * u], [cx + 7 * u, cy]]); g.fill()
    // Each bulb twinkles on its own slow beat, so they're never in step
    for (let i = 0; i < 7; i++) {
      const tw = Math.pow(0.5 + 0.5 * Math.sin(t / (700 + i * 130) + i * 2.3), 2)
      const bx = cx + ((i * 37) % 9 - 4.5) * u * (1 - (i / 8)), by = cy - (i + 1) * 2.4 * u
      lightGlow(g, bx, by, 3.4 * u, LIGHTS[i % 4], 0.15 + 0.6 * tw)
      g.fillStyle = `rgba(${LIGHTS[i % 4]},${0.3 + 0.7 * tw})`; g.beginPath(); g.arc(bx, by, 0.95 * u, 0, 6.283); g.fill()
    }
  }
  // Movie night: the TV's flicker in the living-room window, popcorn on the sill
  if (moments.movie && glow > 0.15) {
    const fl = 0.45 + 0.25 * Math.sin(t / 170) + 0.15 * Math.sin(t / 53)
    g.fillStyle = `rgba(150,190,255,${0.32 * fl * glow})`; g.fillRect(X(-48), Y(-46), 22 * u, 26 * u)
    g.fillStyle = D([60, 64, 80]); g.fillRect(X(-45), Y(-40), 10 * u, 7 * u)
    g.fillStyle = `rgba(190,220,255,${0.7 * fl})`; g.fillRect(X(-44.2), Y(-39.2), 8.4 * u, 5.4 * u)
    g.fillStyle = D([220, 60, 60]); poly(g, [[X(-33), Y(-21)], [X(-27), Y(-21)], [X(-28), Y(-25)], [X(-32), Y(-25)]]); g.fill()
    g.fillStyle = D([250, 244, 220]); for (const k of [0, 1, 2, 3]) { g.beginPath(); g.arc(X(-32 + k * 1.4), Y(-25.6 - (k % 2) * 0.6), 1 * u, 0, 6.283); g.fill() }
  }
  // Game night: the family round the table in the kitchen window
  if (moments.gamenight && glow > 0.15) {
    g.fillStyle = D([120, 80, 52]); g.fillRect(X(27), Y(-27), 20 * u, 2 * u)
    g.fillStyle = D([200, 60, 60]); g.fillRect(X(33), Y(-28), 6 * u, 1 * u)
    for (const [hx2, col] of [[30, PERSON.Tori], [37, PERSON.Mom], [44, PERSON.Nova]]) {
      g.fillStyle = D(col); g.fillRect(X(hx2 - 2), Y(-32), 4 * u, 5 * u)
      g.fillStyle = D(SKIN); g.beginPath(); g.arc(X(hx2), Y(-34.5), 1.8 * u, 0, 6.283); g.fill()
    }
  }
  // Presents piling up under the tree through December
  if (moments.december && moments.presents) {
    const cols = [[200, 50, 60], [60, 120, 190], [236, 190, 70], [90, 160, 100]]
    for (let i = 0; i < Math.min(8, moments.presents); i++) {
      const px = X(-46 + (i % 4) * 5.2 + (i >= 4 ? 2.4 : 0)), py = Y(-21 - (i >= 4 ? 3.2 : 0)), w = 4 * u, h = (2.6 + (i % 3) * 0.6) * u
      g.fillStyle = D(cols[i % 4]); g.fillRect(px, py - h, w, h)
      g.fillStyle = D([250, 244, 230]); g.fillRect(px + w / 2 - 0.3 * u, py - h, 0.6 * u, h)
    }
  }
  windowProps(g, D, { X, Y, u, t, glow, moments })
  // Flower boxes when the family's been tending the house
  if (show.has('nest')) for (const x0 of [-48, 26]) {
    g.fillStyle = D([138, 98, 64]); g.fillRect(X(x0 - 1), Y(-18), 24 * u, 5 * u)
    for (let k = 0; k < 6; k++) {
      const fx = X(x0 + 1.5 + k * 4)
      if (season === 'winter') { g.fillStyle = D([46, 92, 62]); g.beginPath(); g.ellipse(fx, Y(-19), 2.4 * u, 2 * u, 0, 0, 6.283); g.fill(); g.fillStyle = D([200, 40, 46]); g.beginPath(); g.arc(fx + 0.8 * u, Y(-20), 0.8 * u, 0, 6.283); g.fill() }
      else { g.fillStyle = D([86, 140, 70]); g.beginPath(); g.ellipse(fx, Y(-19), 2 * u, 1.6 * u, 0, 0, 6.283); g.fill()
        g.fillStyle = D(season === 'fall' ? [214, 120, 40] : season === 'summer' ? [214, 56, 60] : [240, 128, 164]); g.beginPath(); g.arc(fx, Y(-21), 1.5 * u, 0, 6.283); g.fill() }
    }
  }
  // Door, porch roof, steps, porch light
  g.fillStyle = D([168, 60, 52]); g.fillRect(X(-9), Y(-36), 18 * u, 36 * u)
  g.fillStyle = D(mix([168, 60, 52], [0, 0, 0], 0.2)); g.fillRect(X(-6), Y(-32), 12 * u, 11 * u); g.fillRect(X(-6), Y(-18), 12 * u, 13 * u)
  g.fillStyle = D([230, 190, 90]); g.beginPath(); g.arc(X(6), Y(-17), 1 * u, 0, 6.283); g.fill()
  g.fillStyle = D(trim); g.fillRect(X(-14.5), Y(-38), 1.6 * u, 38 * u); g.fillRect(X(12.9), Y(-38), 1.6 * u, 38 * u)
  g.fillStyle = D(roof); poly(g, [[X(-18), Y(-37)], [X(0), Y(-50)], [X(18), Y(-37)]]); g.fill()
  g.strokeStyle = D(trim); g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(X(-18), Y(-37)); g.lineTo(X(0), Y(-50)); g.lineTo(X(18), Y(-37)); g.stroke()
  g.fillStyle = D([168, 164, 158]); g.fillRect(X(-13), Y(-3), 26 * u, 3 * u)
  if (moments.december) { // wreath on the door
    g.strokeStyle = D([46, 100, 62]); g.lineWidth = 2.4 * u; g.beginPath(); g.arc(X(0), Y(-26), 4 * u, 0, 6.283); g.stroke()
    g.fillStyle = D([200, 40, 46]); poly(g, [[X(-2), Y(-22)], [X(2), Y(-22)], [X(0), Y(-20.5)]]); g.fill()
  }
  // Porch lamp
  g.fillStyle = D([60, 56, 54]); g.fillRect(X(-17), Y(-30), 3 * u, 4 * u)
  g.fillStyle = `rgba(255,214,140,${0.35 + 0.65 * glow})`; g.fillRect(X(-16.6), Y(-29.4), 2.2 * u, 2.8 * u)
  lightGlow(g, X(-15.5), Y(-28), 26 * u, '255,200,115', 0.45 * glow)
  // Broom by the door when the house is being looked after
  if (show.has('nest')) {
    g.strokeStyle = D([160, 120, 72]); g.lineWidth = 1 * u; g.beginPath(); g.moveTo(X(-23), Y(-30)); g.lineTo(X(-20), Y(-4)); g.stroke()
    g.fillStyle = D([214, 176, 96]); poly(g, [[X(-22.5), Y(-6)], [X(-17.5), Y(-6)], [X(-16.5), Y(0)], [X(-23.5), Y(0)]]); g.fill()
  }
  // Wrestling: a team pennant off the porch post
  if (show.has('wrestling')) {
    g.strokeStyle = D([90, 90, 96]); g.lineWidth = 1 * u; g.beginPath(); g.moveTo(X(14), Y(-28)); g.lineTo(X(30), Y(-44)); g.stroke()
    const wave = Math.sin(t / 500) * 1.2 * u
    g.fillStyle = D([44, 84, 160]); poly(g, [[X(30), Y(-44)], [X(46), Y(-38) + wave], [X(26), Y(-34)]]); g.fill()
    g.fillStyle = D([236, 190, 70]); poly(g, [[X(29), Y(-41)], [X(38), Y(-38.5) + wave * 0.6], [X(28), Y(-37)]]); g.fill()
  }
  // July 4th: a flag by the door
  if (moments.july4) {
    g.strokeStyle = D([200, 200, 200]); g.lineWidth = 1 * u; g.beginPath(); g.moveTo(X(-14), Y(-26)); g.lineTo(X(-26), Y(-40)); g.stroke()
    for (let k = 0; k < 5; k++) { g.fillStyle = D(k % 2 ? [250, 250, 250] : [200, 44, 50]); g.fillRect(X(-40), Y(-40 + k * 1.8), 14 * u, 1.8 * u) }
    g.fillStyle = D([40, 60, 130]); g.fillRect(X(-40), Y(-40), 6 * u, 5.4 * u)
  }
  // Home from a tournament: bags dropped by the door, a medal on the door
  if (moments.tourneyDone) {
    duffel(g, D, X(-24), Y(0), u, PERSON.Tori); duffel(g, D, X(-17), Y(0), u, PERSON.Nova)
    g.strokeStyle = D([44, 84, 160]); g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(X(-2), Y(-33)); g.lineTo(X(0), Y(-28)); g.lineTo(X(2), Y(-33)); g.stroke()
    g.fillStyle = D([236, 190, 70]); g.beginPath(); g.arc(X(0), Y(-26.6), 1.6 * u, 0, 6.283); g.fill()
  }
  // Bags packed by the door the night before a tournament
  if (moments.bags) {
    duffel(g, D, X(-26), Y(0), u, PERSON.Tori)
    duffel(g, D, X(23), Y(0), u, PERSON.Nova)
  }
  // Holiday lights along the roof and garage
  if (moments.december) {
    const pts = []
    for (let f = 0; f <= 1.0001; f += 0.06) pts.push([X(-70 + 70 * f), Y(-58 - 60 * f)])
    for (let f = 0.06; f <= 1.0001; f += 0.06) pts.push([X(70 * f), Y(-118 + 60 * f)])
    for (let x = 58; x <= 128; x += 5) pts.push([X(x), Y(-42)])
    pts.forEach(([x, y], i) => {
      const a = (0.5 + 0.5 * glow) * (0.7 + 0.3 * Math.sin(t / 450 + i * 1.7))
      lightGlow(g, x, y + 1.5 * u, 4 * u, LIGHTS[i % 4], a * glow)
      g.fillStyle = `rgba(${LIGHTS[i % 4]},${0.65 + 0.35 * a})`; g.beginPath(); g.arc(x, y + 1.5 * u, 0.9 * u, 0, 6.283); g.fill()
    })
  }
  // Celebration (a birthday or a party today): bunting across the front
  if (moments.bunting) {
    const cols = [[230, 80, 90], [240, 200, 70], [80, 170, 210], [120, 200, 120], [200, 130, 220]]
    g.strokeStyle = D([240, 240, 240]); g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(X(-58), Y(-60)); g.quadraticCurveTo(X(0), Y(-50), X(58), Y(-60)); g.stroke()
    for (let i = 0; i < 13; i++) {
      const f = (i + 0.5) / 13, bx = X(-58 + 116 * f), by = Y(-60) + (1 - Math.pow(2 * f - 1, 2)) * 5 * u
      g.fillStyle = D(cols[i % 5]); poly(g, [[bx - 3 * u, by], [bx + 3 * u, by], [bx, by + 5 * u + Math.sin(t / 400 + i) * 0.4 * u]]); g.fill()
    }
  }
  // New plants out front (a landscaping job done this year), and extra
  // decorations (wreaths on the windows) when the decorating's been done
  if (moments.newPlants && !snowGround) {
    for (const [px, r, col] of [[-54, 6, [64, 120, 70]], [-20, 4.5, [80, 136, 74]], [22, 4.5, [80, 136, 74]], [52, 6, [64, 120, 70]]]) {
      g.fillStyle = D(col); g.beginPath(); g.ellipse(X(px), Y(-r * 0.8), r * u, r * 0.85 * u, 0, 0, 6.283); g.fill()
      g.fillStyle = D(season === 'fall' ? [222, 130, 50] : [236, 120, 160]); for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(X(px - 2 + k * 2), Y(-r * 1.2 + (k % 2)), 0.9 * u, 0, 6.283); g.fill() }
    }
  }
  if (moments.extraDecor) for (const cx of [-37, 37]) {
    g.strokeStyle = D([46, 100, 62]); g.lineWidth = 2 * u; g.beginPath(); g.arc(X(cx), Y(-40), 3.4 * u, 0, 6.283); g.stroke()
    g.fillStyle = D([200, 40, 46]); g.beginPath(); g.arc(X(cx), Y(-36.6), 1 * u, 0, 6.283); g.fill()
  }
  // Cook in winter: a pie cooling on the kitchen sill, steaming
  if (show.has('cook') && snowGround) {
    const px = X(37), py = Y(-20)
    g.fillStyle = D([214, 160, 90]); poly(g, [[px - 6 * u, py], [px + 6 * u, py], [px + 5 * u, py - 3 * u], [px - 5 * u, py - 3 * u]]); g.fill()
    for (let i = 0; i < 3; i++) { const f = ((t / 2000) + i / 3) % 1; g.fillStyle = `rgba(255,255,255,${0.4 * (1 - f)})`; g.beginPath(); g.arc(px - 3 * u + i * 3 * u, py - 5 * u - f * 12 * u, (1 + f * 2.5) * u, 0, 6.283); g.fill() }
  }
}

// A window: sky-blue glass by day, warm and lit at dusk, and after dark a
// family member or two moving about inside
function windowGlass(g, D, x, y, w, h, u, glow, scale, t, who, frost) {
  g.fillStyle = D([244, 240, 232]); g.fillRect(x - 1.4 * u, y - 1.4 * u, w + 2.8 * u, h + 2.8 * u)
  const day = mix([150, 182, 204], [255, 208, 124], glow)
  const gr = g.createLinearGradient(x, y, x + w, y + h)
  gr.addColorStop(0, rgb(mix(day, [255, 255, 255], 0.25 * (1 - glow)))); gr.addColorStop(1, rgb(mix(day, [40, 40, 60], 0.25 * (1 - glow))))
  g.fillStyle = gr; g.fillRect(x, y, w, h)
  if (glow > 0.4 && who) {
    const sx = x + w * (0.35 + 0.25 * Math.sin(t / 7000 + who * 2)), a = 0.55 * glow
    g.fillStyle = `rgba(70,44,30,${a})`
    g.beginPath(); g.arc(sx, y + h * 0.42, w * 0.13, 0, 6.283); g.fill()
    RR(g, sx - w * 0.2, y + h * 0.56, w * 0.4, h * 0.5, w * 0.12); g.fill()
  }
  // Frosted corners on a freezing day
  if (frost) for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    const fr = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.45)
    fr.addColorStop(0, 'rgba(240,246,255,.75)'); fr.addColorStop(1, 'rgba(240,246,255,0)')
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = fr; g.fillRect(cx - w * 0.45, cy - w * 0.45, w * 0.9, w * 0.9); g.restore()
  }
  g.fillStyle = D([244, 240, 232]); g.fillRect(x + w / 2 - 0.7 * u * scale, y, 1.4 * u * scale, h); g.fillRect(x, y + h / 2 - 0.7 * u * scale, w, 1.4 * u * scale)
  lightGlow(g, x + w / 2, y + h / 2, w * 1.4, '255,200,115', 0.25 * glow)
}

function tulip(g, D, x, y, h, col, u) {
  g.strokeStyle = D([92, 140, 70]); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke()
  g.fillStyle = D(col.map(Math.round)); g.beginPath(); g.ellipse(x, y - h - 1.4 * u, 1.8 * u, 2.4 * u, 0, 0, 6.283); g.fill()
}
function sunflower(g, D, x, y, h, u, t) {
  const sw = Math.sin(t / 1500 + x) * 1.2 * u
  g.strokeStyle = D([86, 130, 64]); g.lineWidth = 1.3 * u; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - h * 0.5, x + sw, y - h); g.stroke()
  g.fillStyle = D([236, 190, 50]); for (let i = 0; i < 10; i++) { const a = i * 0.628; g.beginPath(); g.ellipse(x + sw + Math.cos(a) * 3.4 * u, y - h + Math.sin(a) * 3.4 * u, 2 * u, 1 * u, a, 0, 6.283); g.fill() }
  g.fillStyle = D([110, 70, 40]); g.beginPath(); g.arc(x + sw, y - h, 2.4 * u, 0, 6.283); g.fill()
}
function pumpkin(g, D, x, y, r, col) {
  g.fillStyle = D(col); for (const dx of [-0.55, 0.55, 0]) { g.beginPath(); g.ellipse(x + dx * r, y - r * 0.8, r * (dx ? 0.62 : 0.7), r * 0.8, 0, 0, 6.283); g.fill() }
  g.fillStyle = D([96, 110, 52]); g.fillRect(x - r * 0.08, y - r * 1.75, r * 0.18, r * 0.3)
}
function jackOLantern(g, D, x, y, r, glow, t) {
  lightGlow(g, x, y - r, r * 5, '255,160,60', 0.5 * glow)
  pumpkin(g, D, x, y, r, [226, 118, 40])
  g.fillStyle = glow > 0.05 ? `rgba(255,${200 + Math.round(30 * Math.sin(t / 120))},90,${0.55 + 0.45 * glow})` : D([70, 36, 16])
  for (const dx of [-0.35, 0.35]) { poly(g, [[x + dx * r - r * 0.2, y - r * 1.05], [x + dx * r + r * 0.2, y - r * 1.05], [x + dx * r, y - r * 1.35]]); g.fill() }
  g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.62); g.quadraticCurveTo(x, y - r * 0.2, x + r * 0.5, y - r * 0.62); g.closePath(); g.fill()
}
function snowman(g, D, x, y, u, festive) {
  shadow(g, x, y + 1 * u, 10 * u, 2 * u)
  g.fillStyle = D([248, 250, 255])
  for (const [dy, r] of [[-8, 9], [-22, 6.5], [-32, 4.8]]) { g.beginPath(); g.arc(x, y + dy * u, r * u, 0, 6.283); g.fill() }
  g.fillStyle = D([30, 30, 34]); for (const dx of [-1.6, 1.6]) { g.beginPath(); g.arc(x + dx * u, y - 33 * u, 0.6 * u, 0, 6.283); g.fill() }
  for (const dy of [-24, -20]) { g.beginPath(); g.arc(x, y + dy * u, 0.6 * u, 0, 6.283); g.fill() }
  g.fillStyle = D([236, 130, 40]); poly(g, [[x, y - 32 * u], [x + 5 * u, y - 31.4 * u], [x, y - 30.8 * u]]); g.fill()
  g.fillStyle = D(festive ? [200, 44, 50] : [60, 110, 150]); g.fillRect(x - 5 * u, y - 28 * u, 10 * u, 2 * u); g.fillRect(x + 2 * u, y - 28 * u, 2 * u, 6 * u)
  g.strokeStyle = D([110, 76, 50]); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(x - 6 * u, y - 23 * u); g.lineTo(x - 13 * u, y - 29 * u); g.moveTo(x + 6 * u, y - 23 * u); g.lineTo(x + 13 * u, y - 28 * u); g.stroke()
}
function leafPile(g, D, x, y, u) {
  const r = mulberry(17)
  for (let k = 0; k < 60; k++) { const a = r() * Math.PI, d = Math.sqrt(r()); g.fillStyle = D(TREE.fall[Math.floor(r() * 5)]); g.beginPath(); g.ellipse(x + Math.cos(a) * d * 14 * u, y - Math.sin(a) * d * 7 * u, 2.4 * u, 1.3 * u, r() * 3, 0, 6.283); g.fill() }
  g.strokeStyle = D([150, 110, 70]); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(x + 16 * u, y); g.lineTo(x + 22 * u, y - 24 * u); g.stroke()
  for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + 22 * u, y - 24 * u); g.lineTo(x + 22 * u + k * 1.4 * u, y - 28 * u); g.stroke() }
}
function sled(g, D, x, y, u) {
  g.fillStyle = D([200, 52, 46]); RR(g, x - 9 * u, y - 4 * u, 18 * u, 3 * u, 1.2 * u); g.fill()
  g.strokeStyle = D([90, 70, 60]); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(x - 10 * u, y); g.lineTo(x + 8 * u, y); g.quadraticCurveTo(x + 12 * u, y, x + 11 * u, y - 4 * u); g.stroke()
  g.beginPath(); g.moveTo(x + 9 * u, y - 3 * u); g.quadraticCurveTo(x + 14 * u, y - 2 * u, x + 18 * u, y - 13 * u); g.stroke()
}
function bike(g, D, x, y, u) {
  const r = 5.5 * u, wy = y - r, rx = x - 8 * u, fx = x + 8 * u
  g.strokeStyle = D([56, 52, 58]); g.lineWidth = 1.1 * u
  for (const cx of [rx, fx]) { g.beginPath(); g.arc(cx, wy, r, 0, 6.283); g.stroke() }
  g.strokeStyle = D([110, 192, 176]); g.lineWidth = 1.4 * u; g.lineJoin = 'round'
  g.beginPath(); g.moveTo(rx, wy); g.lineTo(x - 3 * u, y - 15 * u); g.lineTo(x, wy); g.lineTo(rx, wy); g.moveTo(x - 3 * u, y - 15 * u); g.lineTo(x + 5 * u, y - 15.5 * u); g.lineTo(x, wy); g.moveTo(x + 5 * u, y - 15.5 * u); g.lineTo(fx, wy); g.stroke()
  g.lineJoin = 'miter'
  g.fillStyle = D([120, 78, 52]); g.beginPath(); g.ellipse(x - 3.6 * u, y - 16.4 * u, 2.6 * u, 0.9 * u, 0, 0, 6.283); g.fill()
}
function snowFort(g, D, x, y, u) {
  g.fillStyle = D([236, 242, 250]); g.strokeStyle = D([196, 206, 222]); g.lineWidth = 0.6 * u
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const bx = x - 12 * u + i * 7 * u + row * 3.5 * u, by = y - (row + 1) * 4.5 * u
    RR(g, bx, by, 6.6 * u, 4.4 * u, 1 * u); g.fill(); g.stroke()
  }
  g.fillStyle = D([250, 252, 255]); for (const [dx, dy] of [[16, -1.6], [19, -1.6], [17.5, -4]]) { g.beginPath(); g.arc(x + dx * u, y + dy * u, 1.8 * u, 0, 6.283); g.fill() }
}
function hoop(g, D, x, y, u) {
  g.fillStyle = D([70, 72, 80]); g.fillRect(x - 1 * u, y - 60 * u, 2 * u, 60 * u)
  g.fillStyle = D([248, 248, 248]); g.fillRect(x - 10 * u, y - 66 * u, 12 * u, 9 * u)
  g.strokeStyle = D([220, 80, 60]); g.lineWidth = 0.8 * u; g.strokeRect(x - 7 * u, y - 63 * u, 6 * u, 4 * u)
  g.fillStyle = D([220, 80, 60]); g.fillRect(x - 17 * u, y - 59 * u, 8 * u, 1 * u)
  g.strokeStyle = D([240, 240, 240], 0.8); g.lineWidth = 0.5 * u; g.beginPath()
  for (let i = 0; i <= 4; i++) { g.moveTo(x - 17 * u + i * 2 * u, y - 58 * u); g.lineTo(x - 15.5 * u + i * 1.2 * u, y - 53 * u) }
  g.stroke()
}
function ball(g, D, x, y, r) {
  g.fillStyle = D([226, 116, 48]); g.beginPath(); g.arc(x, y - r, r, 0, 6.283); g.fill()
  g.strokeStyle = D([90, 44, 20]); g.lineWidth = r * 0.14; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y - r); g.moveTo(x, y - 2 * r); g.lineTo(x, y); g.stroke()
}
function grill(g, D, x, y, u, glow, t) {
  for (let i = 0; i < 4; i++) { const f = ((t / 2200) + i / 4) % 1; g.fillStyle = `rgba(232,232,236,${0.32 * (1 - f)})`; g.beginPath(); g.arc(x + Math.sin(f * 5 + i) * 3 * u + f * 5 * u, y - 18 * u - f * 26 * u, (1.8 + f * 4.5) * u, 0, 6.283); g.fill() }
  g.strokeStyle = D([46, 46, 50]); g.lineWidth = 1 * u; g.beginPath(); g.moveTo(x - 4 * u, y - 9 * u); g.lineTo(x - 6 * u, y); g.moveTo(x + 4 * u, y - 9 * u); g.lineTo(x + 6 * u, y); g.stroke()
  g.fillStyle = D([48, 48, 54]); g.beginPath(); g.ellipse(x, y - 12 * u, 7 * u, 5 * u, 0, 0, Math.PI); g.closePath(); g.fill()
  g.fillStyle = D([58, 58, 66]); g.beginPath(); g.ellipse(x - 1 * u, y - 13 * u, 7 * u, 5 * u, -0.2, Math.PI, 0); g.closePath(); g.fill()
  if (glow > 0.1) { g.fillStyle = `rgba(255,140,60,${0.5 + 0.4 * glow * (0.7 + 0.3 * Math.sin(t / 160))})`; g.fillRect(x - 6 * u, y - 12.8 * u, 12 * u, 1.2 * u); lightGlow(g, x, y - 12 * u, 16 * u, '255,160,70', 0.35 * glow) }
}
function duffel(g, D, x, y, u, col) {
  g.fillStyle = D(col); RR(g, x - 6 * u, y - 6 * u, 12 * u, 6 * u, 2.6 * u); g.fill()
  g.strokeStyle = D(mix(col, [0, 0, 0], 0.4)); g.lineWidth = 0.8 * u; g.beginPath(); g.arc(x, y - 6 * u, 3 * u, Math.PI, 0); g.stroke()
  g.beginPath(); g.moveTo(x - 6 * u, y - 3.4 * u); g.lineTo(x + 6 * u, y - 3.4 * u); g.stroke()
}
function mailbox(g, D, x, y, u, snow) {
  g.fillStyle = D([110, 80, 56]); g.fillRect(x - 0.9 * u, y - 13 * u, 1.8 * u, 13 * u)
  g.fillStyle = D([60, 64, 76]); RR(g, x - 5 * u, y - 18 * u, 10 * u, 5.4 * u, 2.4 * u); g.fill()
  g.fillStyle = D([214, 60, 52]); g.fillRect(x + 3.4 * u, y - 21 * u, 1 * u, 4 * u)
  if (snow) { g.fillStyle = D([250, 252, 255]); g.beginPath(); g.ellipse(x, y - 18 * u, 5 * u, 1.2 * u, 0, 0, 6.283); g.fill() }
}
function balloons(g, D, x, y, u, people, t) {
  const cols = [...people.map(p => PERSON[p]).filter(Boolean), [240, 200, 80], [236, 104, 132], [120, 200, 220]].slice(0, 3)
  cols.forEach((c, i) => {
    const bx = x + (i - 1) * 5 * u + Math.sin(t / 1100 + i) * 1.2 * u, by = y - 34 * u - (i % 2) * 5 * u + Math.sin(t / 900 + i * 2) * 1 * u
    g.strokeStyle = D([200, 200, 200], 0.8); g.lineWidth = 0.4 * u; g.beginPath(); g.moveTo(x, y - 16 * u); g.quadraticCurveTo(bx - 2 * u, (by + y - 16 * u) / 2, bx, by + 4.4 * u); g.stroke()
    g.fillStyle = D(c); g.beginPath(); g.ellipse(bx, by, 3.4 * u, 4.2 * u, 0, 0, 6.283); g.fill()
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(bx - 1.2 * u, by - 1.6 * u, 0.9 * u, 1.4 * u, -0.4, 0, 6.283); g.fill()
  })
}

function drawTruck(g, D, x, y, u, o) {
  const body = [64, 92, 122]
  shadow(g, x, y + 0.5 * u, 30 * u, 2 * u)
  // Bed contents first so the bed walls overlap them
  if (o.kayak) { g.fillStyle = D([236, 120, 52]); g.beginPath(); g.ellipse(x + 16 * u, y - 23 * u, 22 * u, 2.6 * u, -0.05, 0, 6.283); g.fill() }
  // Paddleboards strapped on the rack, over cab and bed
  if (o.paddle) for (const [dy, col] of [[0, [70, 170, 200]], [-2.6, [240, 200, 80]]]) {
    g.fillStyle = D(col); g.beginPath(); g.ellipse(x + 2 * u, y - 34 * u + dy * u, 31 * u, 1.5 * u, -0.02, 0, 6.283); g.fill()
  }
  // Just back from the hardware store: lumber and a box in the bed
  if (o.hardware && !o.loaded) {
    g.fillStyle = D([206, 170, 120]); g.fillRect(x + 1 * u, y - 24 * u, 34 * u, 1.6 * u); g.fillRect(x + 2 * u, y - 22.2 * u, 32 * u, 1.6 * u)
    g.fillStyle = D([190, 150, 100]); g.fillRect(x + 16 * u, y - 27 * u, 7 * u, 6 * u)
  }
  if (o.loaded) {
    duffel(g, D, x + 9 * u, y - 19 * u, u * 0.9, PERSON.Tori)
    duffel(g, D, x + 20 * u, y - 19 * u, u * 0.9, PERSON.Nova)
  }
  g.fillStyle = D(body)
  poly(g, [[x - 28 * u, y - 7 * u], [x - 28 * u, y - 18 * u], [x - 15 * u, y - 20 * u], [x - 10 * u, y - 31 * u], [x + 2 * u, y - 31 * u], [x + 2 * u, y - 21 * u], [x + 28 * u, y - 21 * u], [x + 28 * u, y - 7 * u]]); g.fill()
  g.fillStyle = D(mix([150, 182, 204], [255, 208, 124], o.glow * 0.3)); poly(g, [[x - 13 * u, y - 21 * u], [x - 9 * u, y - 29 * u], [x, y - 29 * u], [x, y - 21 * u]]); g.fill()
  g.fillStyle = D(mix(body, [0, 0, 0], 0.25)); g.fillRect(x + 2 * u, y - 21 * u, 26 * u, 1.4 * u); g.fillRect(x - 28 * u, y - 9 * u, 56 * u, 2 * u)
  if (o.snowGround) { g.fillStyle = D([248, 250, 255]); g.fillRect(x - 9.5 * u, y - 32.4 * u, 11 * u, 1.6 * u); g.fillRect(x - 28 * u, y - 19.4 * u, 12 * u, 1.2 * u) }
  // Headlight
  g.fillStyle = `rgba(255,236,180,${0.5 + 0.5 * o.glow})`; g.fillRect(x - 28.4 * u, y - 16 * u, 2 * u, 2.6 * u)
  // Wheels
  for (const wx of [-17, 17]) { g.fillStyle = D([28, 28, 32]); g.beginPath(); g.arc(x + wx * u, y - 5.5 * u, 5.5 * u, 0, 6.283); g.fill(); g.fillStyle = D([150, 150, 156]); g.beginPath(); g.arc(x + wx * u, y - 5.5 * u, 2.2 * u, 0, 6.283); g.fill() }
  // Team pennant on the antenna on a tournament morning
  if (o.loaded) {
    g.strokeStyle = D([60, 60, 64]); g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(x - 24 * u, y - 19 * u); g.lineTo(x - 26 * u, y - 40 * u); g.stroke()
    const wv = Math.sin(o.t / 400) * 1 * u
    g.fillStyle = D([44, 84, 160]); poly(g, [[x - 26 * u, y - 40 * u], [x - 14 * u, y - 37 * u + wv], [x - 25.4 * u, y - 34 * u]]); g.fill()
  }
}

// ── The pets ────────────────────────────────────────────────────────────
// Two dogs play in the front yard, day and night, in the top bar and on
// the screensaver alike. The cat finds a lounging spot for the season — the
// fence in spring, the warm truck hood in summer, the porch steps in fall —
// and on winter days and every night it's up in the lit attic window. Now
// and then it gets up for a stretch and a turn before settling again.
const DOGS = [
  { coat: [214, 160, 84], ear: [176, 118, 56], chest: [244, 222, 180] },   // golden
  { coat: [44, 40, 44], ear: [30, 28, 30], chest: [240, 238, 232] },       // black and white
]
const CAT = { coat: [222, 140, 64], stripe: [176, 96, 40] }
// The dogs' romp: one 4-minute loop, long enough that it doesn't read as
// a loop. Back-and-forth (x) and toward-and-away (y, -1..1) are a few sine
// waves whose periods divide the loop, run through a time warp that has
// them sprint, slow, and pull up short.
const ROMP_MS = 240000
function romp(ms) {
  const T = ms / ROMP_MS * 6.2832
  const w = T + 0.6 * Math.sin(T * 7) / 7 + 0.35 * Math.sin(T * 11 + 2) / 11
  return [
    0.5 * Math.sin(w * 19) + 0.3 * Math.sin(w * 31 + 1.7) + 0.2 * Math.sin(w * 47 + 0.4),
    0.6 * Math.sin(w * 13 + 2.2) + 0.4 * Math.sin(w * 29 + 0.9),
  ]
}
function drawPets(g, D, o) {
  const { u, X, gy, fy, glow, season, snowGround, t, truckY } = o
  {
    // Both run the same romp, a beat apart; the lags trade places every so
    // often, so the chaser becomes the chased
    const T = t / ROMP_MS * 6.2832
    const swap = 0.5 + 0.5 * Math.tanh(3 * Math.sin(T * 5 + 1))
    const lags = [250 + 900 * swap, 250 + 900 * (1 - swap)]
    const at = (i, ms) => {
      const [rx, ry] = romp(ms - lags[i])
      return [X(-96 + 66 * rx), fy - 1 * u + (ry * 3 + i * 2.5) * u]
    }
    const pos = [0, 1].map(i => at(i, t))
    for (const i of [0, 1]) {
      const [x, y] = pos[i], [x0] = at(i, t - 220), [x1] = at(i, t + 220)
      // Face the way it's going; nearly still, it squares up to the other dog
      const dx = x1 - x0, dir = Math.abs(dx) > 0.6 * u ? Math.sign(dx) : (pos[1 - i][0] >= x ? 1 : -1)
      // Legs move with the ground covered, so a dog that stops, stands
      dog(g, D, x, y, u, { ...DOGS[i], dir, run: true, phase: (x + y * 1.5) / (2.4 * u * 1.05), t })
    }
  }
  // The cat
  const inside = glow >= 0.55 || season === 'winter' || snowGround
  if (inside) cat(g, D, X(1), gy - 76.5 * u, u * 0.62, { t, dir: 1 })
  else if (season === 'spring') cat(g, D, X(-92), gy - 14.5 * u, u * 0.8, { t, dir: -1 })
  else if (season === 'summer') cat(g, D, X(92) - 21 * u, truckY - 20.5 * u, u * 0.8, { t, dir: 1 })
  else cat(g, D, X(7), gy - 3 * u, u * 0.8, { t, dir: -1 })
}

function dog(g, D, x, y, u, o) {
  const s = u * 1.05
  shadow(g, x, y, 9 * s, 1.5 * s)
  g.save(); g.translate(x, y); g.scale(o.dir, 1)
  g.lineCap = 'round'
  const bob = Math.abs(Math.sin(o.phase)) * 1.6 * s, by = -8 * s - bob
  // Legs, in a gallop
  const leg = (lx, sw) => { g.beginPath(); g.moveTo(lx, by + 2 * s); g.lineTo(lx + Math.sin(sw) * 3.4 * s, -0.6 * s); g.stroke() }
  g.strokeStyle = D(mix(o.coat, [0, 0, 0], 0.2)); g.lineWidth = 1.6 * s
  leg(5 * s, o.phase + 0.6); leg(-5 * s, o.phase + 2.2)
  g.strokeStyle = D(o.coat)
  leg(4 * s, o.phase); leg(-6 * s, o.phase + 1.6)
  // Tail, wagging
  g.lineWidth = 1.6 * s
  g.beginPath(); g.moveTo(-7.4 * s, by - 1 * s); g.quadraticCurveTo(-10 * s, by - 3 * s, -11.5 * s, by - 5.5 * s + Math.sin(o.t / 80) * 1.8 * s); g.stroke()
  // Body, chest, head
  g.fillStyle = D(o.coat); g.beginPath(); g.ellipse(0, by, 8 * s, 3.8 * s, 0, 0, 6.283); g.fill()
  g.fillStyle = D(o.chest); g.beginPath(); g.ellipse(7 * s, by + 0.2 * s, 1.5 * s, 2.6 * s, -0.5, 0, 6.283); g.fill()
  const hx = 8.6 * s, hy = by - 4.4 * s
  g.fillStyle = D(o.coat); g.beginPath(); g.arc(hx, hy, 3.3 * s, 0, 6.283); g.fill()
  g.beginPath(); g.ellipse(hx + 3 * s, hy + 1 * s, 2.3 * s, 1.6 * s, 0, 0, 6.283); g.fill()
  g.fillStyle = D([30, 24, 24]); g.beginPath(); g.arc(hx + 5.1 * s, hy + 0.6 * s, 0.75 * s, 0, 6.283); g.fill()
  g.beginPath(); g.arc(hx + 1.1 * s, hy - 0.9 * s, 0.5 * s, 0, 6.283); g.fill()
  g.fillStyle = D([232, 110, 120]); g.beginPath(); g.ellipse(hx + 3.4 * s, hy + 2.8 * s, 0.8 * s, 1.1 * s, 0, 0, 6.283); g.fill()
  // Floppy ear, flapping as it runs
  g.fillStyle = D(o.ear); g.save(); g.translate(hx - 1.2 * s, hy - 1.6 * s); g.rotate(0.5 + Math.sin(o.phase) * 0.35)
  g.beginPath(); g.ellipse(0, 1.8 * s, 1.3 * s, 2.6 * s, 0, 0, 6.283); g.fill(); g.restore()
  g.lineCap = 'butt'; g.restore()
}

// About once a minute by day a squirrel comes along the fence tops, stops
// to sit up and flick its tail, runs on to the yard tree and goes up the
// trunk into the branches. Every other trip it comes the other way, down
// the tree and off along the fence. x is in u from the house; y in u from
// the ground line.
const SQ_EVERY = 61000
const SQ_PATH = [ // [ms, x, y, pose]
  [0, -214, -12.6, 'run'], [900, -198, -12.6, 'sit'], [3400, -198, -12.6, 'run'],
  [6000, -112, -12.6, 'climb'], [8000, -112, -58, 'climb'], [8500, -112, -62, 'gone'],
]
function squirrelAt(t) {
  const k = t + 12000, n = Math.floor(k / SQ_EVERY)
  let m = k % SQ_EVERY
  const end = SQ_PATH[SQ_PATH.length - 1][0]
  if (m > end) return null
  const back = n % 2 === 1
  if (back) m = end - m
  let i = 0
  while (i < SQ_PATH.length - 2 && m >= SQ_PATH[i + 1][0]) i++
  const [m0, x0, y0, pose] = SQ_PATH[i], [m1, x1, y1] = SQ_PATH[i + 1]
  const f = clamp01((m - m0) / (m1 - m0))
  const alpha = 1 - clamp01((m - 7600) / 900)
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, pose, dir: back ? -1 : 1, up: !back, alpha, step: m / 70 }
}
function squirrel(g, D, x, y, s, q, t) {
  if (q.alpha <= 0) return
  const coat = [138, 108, 84], belly = [214, 196, 170], tailC = [156, 126, 100]
  g.save(); g.globalAlpha = q.alpha; g.translate(x, y); g.lineCap = 'round'
  if (q.pose === 'climb') {
    // Head up the trunk (or down it, coming back), hugging the bark
    g.rotate(q.up ? -Math.PI / 2 : Math.PI / 2); g.translate(0, -3 * s)
  } else g.scale(q.dir, 1)
  if (q.pose === 'sit') {
    // Up on its haunches, tail curled up behind and flicking
    const flick = Math.max(0, Math.sin(t / 140)) * 1.4 * s
    g.strokeStyle = D(tailC); g.lineWidth = 2.6 * s
    g.beginPath(); g.moveTo(-1.6 * s, -1 * s); g.quadraticCurveTo(-6 * s, -3 * s, -3.6 * s, -8.5 * s - flick); g.stroke()
    g.fillStyle = D(coat); g.beginPath(); g.ellipse(0, -3.4 * s, 1.9 * s, 3 * s, 0.15, 0, 6.283); g.fill()
    g.fillStyle = D(belly); g.beginPath(); g.ellipse(0.8 * s, -3 * s, 0.9 * s, 2 * s, 0.15, 0, 6.283); g.fill()
    g.fillStyle = D(coat); g.beginPath(); g.arc(0.9 * s, -7 * s, 1.4 * s, 0, 6.283); g.fill()
    poly(g, [[0.2 * s, -8 * s], [0.5 * s, -9.6 * s], [1.2 * s, -8.2 * s]]); g.fill()
    g.fillStyle = D([30, 24, 22]); g.beginPath(); g.arc(1.5 * s, -7.3 * s, 0.35 * s, 0, 6.283); g.fill()
  } else {
    // Bounding: body bobs, tail streams out behind
    const bob = Math.abs(Math.sin(q.step)) * 1.1 * s
    g.strokeStyle = D(tailC); g.lineWidth = 2.6 * s
    g.beginPath(); g.moveTo(-2.6 * s, -2.4 * s - bob); g.quadraticCurveTo(-6.5 * s, -2.5 * s - bob, -7 * s, -6 * s - bob + Math.sin(q.step * 0.5) * 1.2 * s); g.stroke()
    g.strokeStyle = D(coat); g.lineWidth = 0.8 * s
    for (const [lx, ph] of [[1.8, 0], [-1.8, 1.6]]) { g.beginPath(); g.moveTo(lx * s, -2 * s - bob); g.lineTo(lx * s + Math.sin(q.step + ph) * 1.2 * s, 0); g.stroke() }
    g.fillStyle = D(coat); g.beginPath(); g.ellipse(0, -2.6 * s - bob, 3.2 * s, 1.6 * s, -0.1, 0, 6.283); g.fill()
    g.beginPath(); g.arc(3.2 * s, -3.6 * s - bob, 1.3 * s, 0, 6.283); g.fill()
    poly(g, [[2.6 * s, -4.4 * s - bob], [2.8 * s, -6 * s - bob], [3.5 * s, -4.6 * s - bob]]); g.fill()
    g.fillStyle = D([30, 24, 22]); g.beginPath(); g.arc(3.8 * s, -3.9 * s - bob, 0.32 * s, 0, 6.283); g.fill()
  }
  g.lineCap = 'butt'; g.restore()
}

// Every so often the cat gets up, stretches (front down, back end up),
// walks a small circle and settles back down. CAT_EVERY is how often;
// the whole routine takes about nine seconds.
const CAT_EVERY = 75000
const ease = f => { f = clamp01(f); return f * f * (3 - 2 * f) }
function catPose(t) {
  const m = (t + 20000) % CAT_EVERY
  if (m >= 9000) return { up: 0, bow: 0, dx: 0, turn: 1, step: 0 }
  if (m < 1200) return { up: ease(m / 1200), bow: 0, dx: 0, turn: 1, step: 0 }
  if (m < 3400) {
    // Down into the stretch, hold it, and back out
    const bow = m < 2200 ? ease((m - 1200) / 700) : 1 - ease((m - 2700) / 700)
    return { up: 1, bow, dx: 0, turn: 1, step: 0 }
  }
  if (m < 7400) {
    // A small circle, seen side-on: out, turn, back, turn
    const a = (m - 3400) / 4000 * 6.2832
    return { up: 1, bow: 0, dx: Math.sin(a), turn: Math.cos(a) >= 0 ? 1 : -1, step: a * 5 }
  }
  return { up: 1 - ease((m - 7400) / 1200), bow: 0, dx: 0, turn: 1, step: 0 }
}

function cat(g, D, x, y, s, o) {
  const p = catPose(o.t)
  if (p.up <= 0) { catLoaf(g, D, x, y, s, o); return }
  g.save(); g.translate(x + p.dx * 4 * s * o.dir, y); g.scale(o.dir * p.turn, 1)
  g.lineCap = 'round'
  const rot = p.bow * 0.6, by = -3 * s - p.up * 4.2 * s
  const along = d => [d * Math.cos(rot), by + d * Math.sin(rot)]
  // Legs: from the body to the ground, stepping while it walks; in the
  // stretch the front paws reach forward
  const [fx, fy] = along(3.6 * s), [rx, ry] = along(-3.6 * s)
  const legs = [[rx, ry, p.step + 1.6], [fx, fy, p.step], [rx - 0.6 * s, ry, p.step + 3.1], [fx - 0.6 * s, fy, p.step + 4.7]]
  legs.forEach(([lx, ly, ph], i) => {
    g.strokeStyle = D(i < 2 ? mix(CAT.coat, [0, 0, 0], 0.15) : CAT.coat); g.lineWidth = 1.2 * s
    const reach = i % 2 ? p.bow * 4 * s : 0
    g.beginPath(); g.moveTo(lx, ly + 1.4 * s); g.lineTo(lx + reach + Math.sin(ph) * (p.step ? 1.3 * s : 0), 0); g.stroke()
  })
  // Tail up and curling at the tip
  const sw = Math.sin(o.t / 500) * 1.2 * s
  const [tx, ty] = along(-5.6 * s)
  g.strokeStyle = D(CAT.coat); g.lineWidth = 1.5 * s
  g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx - 3 * s, ty - 3 * s * p.up, tx - 1.6 * s + sw, ty - 8 * s * p.up); g.stroke()
  // Body and head, tipped forward in the stretch
  g.save(); g.translate(0, by); g.rotate(rot)
  g.fillStyle = D(CAT.coat); g.beginPath(); g.ellipse(0, 0, 6.4 * s, 2.9 * s, 0, 0, 6.283); g.fill()
  g.strokeStyle = D(CAT.stripe); g.lineWidth = 0.7 * s
  for (const dx of [-3, -1, 1]) { g.beginPath(); g.arc(dx * s, 2 * s, 3 * s, -2.2, -1.2); g.stroke() }
  catHead(g, D, 6.2 * s, -2.2 * s + p.bow * 2.4 * s, s, true)
  g.restore()
  g.lineCap = 'butt'; g.restore()
}

function catHead(g, D, hx, hy, s, awake) {
  g.fillStyle = D(CAT.coat); g.beginPath(); g.arc(hx, hy, 2.7 * s, 0, 6.283); g.fill()
  poly(g, [[hx - 2.4 * s, hy - 1 * s], [hx - 1.8 * s, hy - 4.2 * s], [hx - 0.2 * s, hy - 2.4 * s]]); g.fill()
  poly(g, [[hx + 0.4 * s, hy - 2.5 * s], [hx + 2 * s, hy - 4.2 * s], [hx + 2.5 * s, hy - 1 * s]]); g.fill()
  g.fillStyle = D([244, 226, 200]); g.beginPath(); g.ellipse(hx + 0.6 * s, hy + 1.2 * s, 1.4 * s, 1 * s, 0, 0, 6.283); g.fill()
  if (awake) {
    g.fillStyle = D([60, 36, 24])
    for (const ex of [-0.9, 1.4]) { g.beginPath(); g.arc(hx + ex * s, hy - 0.4 * s, 0.5 * s, 0, 6.283); g.fill() }
  } else {
    g.strokeStyle = D([60, 36, 24]); g.lineWidth = 0.45 * s
    for (const ex of [-0.9, 1.4]) { g.beginPath(); g.arc(hx + ex * s, hy - 0.3 * s, 0.6 * s, 0.3, 2.8); g.stroke() }
  }
}

function catLoaf(g, D, x, y, s, o) {
  g.save(); g.translate(x, y); g.scale(o.dir, 1)
  // Tail hanging over the edge, swishing slowly
  const sw = Math.sin(o.t / 1300) * 1.6 * s
  g.strokeStyle = D(CAT.coat); g.lineWidth = 1.5 * s; g.lineCap = 'round'
  g.beginPath(); g.moveTo(-5 * s, -1.5 * s); g.quadraticCurveTo(-8 * s, 1 * s, -7.5 * s + sw, 5.5 * s); g.stroke()
  // A loaf of cat, eyes closed in the sun (or the lamplight)
  g.fillStyle = D(CAT.coat); g.beginPath(); g.ellipse(0, -3 * s, 6.2 * s, 3.2 * s, 0, 0, 6.283); g.fill()
  g.strokeStyle = D(CAT.stripe); g.lineWidth = 0.7 * s
  for (const dx of [-3, -1, 1]) { g.beginPath(); g.arc(dx * s, -1 * s, 3 * s, -2.2, -1.2); g.stroke() }
  catHead(g, D, 5 * s, -5.6 * s, s, false)
  g.lineCap = 'butt'; g.restore()
}

// ── The family ──────────────────────────────────────────────────────────
// Tori and Nova in the yard, Mom by the front walk, Dad by the truck (or
// at the grill). Shirts in each person's own color. What they're doing
// follows what the family's been up to lately.
function drawFamily(g, D, o) {
  const { u, X, gy, fy, season, snowGround, show, t, alpha } = o
  g.save(); g.globalAlpha = alpha
  const winter = snowGround || season === 'winter'
  const medal = show.has('wrestling')
  const kidsY = gy + (fy - gy) * 0.6
  const playing = show.has('play') && !snowGround
  // Tori: pulling the sled in snow, jumping by the leaves in fall, otherwise waving
  person(g, D, X(-128), kidsY, 30 * u, { shirt: PERSON.Tori, hair: [176, 120, 64], style: 'pony', kid: true, winter, medal, wave: !winter, t, phase: 0 })
  if (show.has('outings') && snowGround) { g.strokeStyle = D([90, 70, 60]); g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(X(-128) - 5 * u, kidsY - 15 * u); g.lineTo(X(-128) - 13 * u, fy + 1 * u); g.stroke() }
  // Nova: shooting hoops when that's been the thing lately, otherwise by her sister
  const hop = season === 'fall' && !snowGround ? Math.max(0, Math.sin(t / 380)) * 6 * u : 0
  if (playing) {
    person(g, D, X(140), gy + 2 * u, 30 * u, { shirt: PERSON.Nova, hair: [96, 62, 40], style: 'buns', kid: true, winter, medal, arms: 'up', t, phase: 1 })
    ball(g, D, X(137) , gy + 2 * u - 33 * u - Math.abs(Math.sin(t / 700)) * 4 * u, 3 * u)
  } else {
    person(g, D, X(-102), kidsY - hop, 28 * u, { shirt: PERSON.Nova, hair: [96, 62, 40], style: 'buns', kid: true, winter, medal, wave: season === 'fall', t, phase: 1 })
  }
  // Mom on the front walk — with a watering can or a snow shovel when the house is being looked after
  person(g, D, X(-28), fy - 2 * u, 40 * u, { shirt: PERSON.Mom, hair: [96, 62, 40], style: 'long', winter, hold: show.has('nest') ? (snowGround ? 'shovel' : 'can') : null, t, phase: 2 })
  // Dad at the grill when there's cooking going on, otherwise by the truck
  const cooking = show.has('cook') && !snowGround
  person(g, D, X(cooking ? 172 : 128), gy + 3 * u, 42 * u, { shirt: PERSON.Dad, hair: [70, 52, 40], style: 'short', winter, hold: cooking ? 'spatula' : null, wave: !cooking, t, phase: 3 })
  g.restore()
}

// o.walk: a stride phase (walking, or running with o.run) that swings the
// legs and arms; o.reach: [x, y] a hand holds (a leash, a stroller handle —
// both hands with o.both)
function person(g, D, x, y, h, o) {
  const pants = o.pants || (o.winter ? [56, 66, 92] : o.kid ? SKIN : [64, 76, 104])
  const lw = h * 0.1
  shadow(g, x, y, h * 0.2, h * 0.04)
  const walking = o.walk != null
  const st = walking ? Math.sin(o.walk) * h * (o.run ? 0.15 : 0.09) : 0
  const feet = y
  if (walking) y -= Math.abs(Math.cos(o.walk)) * h * (o.run ? 0.05 : 0.02)
  g.lineCap = 'round'
  // legs
  g.strokeStyle = D(pants); g.lineWidth = lw
  g.beginPath(); g.moveTo(x - h * 0.06, y - h * 0.42); g.lineTo(x - h * 0.07 + st, feet - lw * 0.5); g.moveTo(x + h * 0.06, y - h * 0.42); g.lineTo(x + h * 0.07 - st, feet - lw * 0.5); g.stroke()
  if (!o.winter && o.kid) { g.fillStyle = D([64, 76, 104]); g.fillRect(x - h * 0.13, y - h * 0.46, h * 0.26, h * 0.14) }
  g.fillStyle = D(o.winter ? [60, 50, 44] : [240, 240, 240]); for (const dx of [-0.07, 0.07]) { g.beginPath(); g.ellipse(x + dx * h + dx * h * 0.3 + (dx < 0 ? st : -st), feet - lw * 0.3, h * 0.06, h * 0.03, 0, 0, 6.283); g.fill() }
  // body
  g.fillStyle = D(o.shirt); RR(g, x - h * 0.15, y - h * 0.76, h * 0.3, h * 0.36, h * (o.winter ? 0.1 : 0.06)); g.fill()
  // arms
  g.strokeStyle = D(o.shirt); g.lineWidth = lw * 0.85
  const sh = y - h * 0.7, wave = Math.sin(o.t / 260 + o.phase * 1.7)
  const arm = (side, up) => {
    g.beginPath(); g.moveTo(x + side * h * 0.14, sh)
    if (up) g.lineTo(x + side * h * (0.24 + 0.06 * wave), sh - h * 0.24)
    else g.lineTo(x + side * h * 0.2, y - h * 0.45)
    g.stroke()
  }
  if (o.arms === 'up') { arm(-1, true); arm(1, true) }
  else if (o.reach) {
    const rs = Math.sign(o.reach[0] - x) || 1
    g.beginPath(); g.moveTo(x + rs * h * 0.14, sh); g.lineTo(o.reach[0], o.reach[1])
    if (o.both) { g.moveTo(x - rs * h * 0.14, sh); g.lineTo(o.reach[0], o.reach[1] + h * 0.03) }
    g.stroke()
    if (!o.both) arm(-rs, false)
  } else if (walking) {
    g.beginPath()
    for (const sd of [-1, 1]) { g.moveTo(x + sd * h * 0.14, sh); g.lineTo(x + sd * h * 0.19 + (sd < 0 ? -st : st) * 0.7, y - h * 0.45) }
    g.stroke()
  }
  else { arm(-1, false); arm(1, !!o.wave && wave > -0.2) }
  // held things
  const hx = x + h * 0.2, hy = y - h * 0.45
  if (o.hold === 'can') { g.fillStyle = D([128, 178, 166]); RR(g, hx - h * 0.02, hy - h * 0.02, h * 0.14, h * 0.11, h * 0.02); g.fill(); g.strokeStyle = D([128, 178, 166]); g.lineWidth = h * 0.025; g.beginPath(); g.moveTo(hx + h * 0.12, hy + h * 0.02); g.lineTo(hx + h * 0.2, hy - h * 0.06); g.stroke() }
  if (o.hold === 'shovel') { g.strokeStyle = D([120, 90, 60]); g.lineWidth = h * 0.025; g.beginPath(); g.moveTo(hx, hy - h * 0.15); g.lineTo(hx + h * 0.12, y - h * 0.04); g.stroke(); g.fillStyle = D([60, 110, 170]); RR(g, hx + h * 0.06, y - h * 0.06, h * 0.14, h * 0.06, h * 0.02); g.fill() }
  if (o.hold === 'spatula') { g.strokeStyle = D([60, 60, 64]); g.lineWidth = h * 0.025; g.beginPath(); g.moveTo(x - h * 0.2, hy); g.lineTo(x - h * 0.34, hy - h * 0.1); g.stroke(); g.fillStyle = D([150, 150, 156]); g.fillRect(x - h * 0.4, hy - h * 0.14, h * 0.08, h * 0.05) }
  // medal
  if (o.medal) {
    g.strokeStyle = D([44, 84, 160]); g.lineWidth = h * 0.02; g.beginPath(); g.moveTo(x - h * 0.07, y - h * 0.75); g.lineTo(x, y - h * 0.62); g.lineTo(x + h * 0.07, y - h * 0.75); g.stroke()
    g.fillStyle = D([236, 190, 70]); g.beginPath(); g.arc(x, y - h * 0.6, h * 0.045, 0, 6.283); g.fill()
  }
  // head and hair
  const hy2 = y - h * 0.87, hr = h * 0.12
  // Long hair falls behind the shoulders on both sides (never under the chin)
  if (o.style === 'long' && !o.winter) { g.fillStyle = D(o.hair); for (const sd of [-1, 1]) { RR(g, x + sd * hr * 0.55 - hr * 0.45, hy2 - hr * 0.4, hr * 0.9, hr * 2, hr * 0.4); g.fill() } }
  g.fillStyle = D(SKIN); g.beginPath(); g.arc(x, hy2, hr, 0, 6.283); g.fill()
  if (o.winter) {
    g.fillStyle = D(mix(o.shirt, [0, 0, 0], 0.25)); g.beginPath(); g.arc(x, hy2 - hr * 0.15, hr * 1.02, Math.PI, 0); g.fill(); g.fillRect(x - hr * 1.05, hy2 - hr * 0.3, hr * 2.1, hr * 0.32)
    g.fillStyle = D([250, 250, 250]); g.beginPath(); g.arc(x, hy2 - hr * 1.2, hr * 0.3, 0, 6.283); g.fill()
    g.fillStyle = D(mix(o.shirt, [255, 255, 255], 0.3)); g.fillRect(x - h * 0.13, y - h * 0.77, h * 0.26, h * 0.05)
  } else {
    g.fillStyle = D(o.hair); g.beginPath(); g.arc(x, hy2 - hr * 0.2, hr * 1.04, Math.PI * 1.02, Math.PI * 1.98); g.fill()
    if (o.style === 'pony') { g.beginPath(); g.ellipse(x - hr * 1.15, hy2 + hr * 0.1 + Math.sin(o.t / 300) * hr * 0.1, hr * 0.35, hr * 0.7, 0.4, 0, 6.283); g.fill() }
    if (o.style === 'buns') for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * hr * 0.85, hy2 - hr * 0.75, hr * 0.38, 0, 6.283); g.fill() }
  }
  g.fillStyle = D([50, 36, 30]); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * hr * 0.38, hy2 + hr * 0.05, hr * 0.11, 0, 6.283); g.fill() }
  g.lineCap = 'butt'
}
