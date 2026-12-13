import { useMemo } from 'react'
import { useCam, Poly, Ln, fill } from './iso'
import { Tree } from './assets'
import { mulberry } from '../sky'

// ── Sky, mountains, hills, the orchard and the ground ─────────────────
// Everything behind and under the buildings. Sky and the landscape are flat
// screen-space shapes, layered for depth: a pale far ridge, the snowy
// Cascades with faceted, shaded sides, blue-green ridges, rolling green
// foothills dotted with conifers, then the ground. The ground (lawns,
// sidewalk, street, driveway) is on the same grid as the houses, drawn
// through the current camera, so the landscape and the neighborhood are
// one continuous place. Each view sets its own horizon and mountain size.

const LEFT = -600, RIGHT = 2200
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const line = pts => pts.map(p => `${Math.round(p[0])},${Math.round(p[1])}`).join(' ')

// Faceted peaks: [{ peak, valleyPrev, valleyNext, h }], deterministic from `seed`
function range(seed, baseY, hMin, hMax, spacing) {
  const r = mulberry(seed)
  const peaks = []
  for (let x = LEFT - 200; x < RIGHT + 300; x += spacing * (0.7 + r() * 0.65)) {
    const h = hMin + r() * (hMax - hMin)
    peaks.push({ x, y: baseY - h, h })
  }
  return peaks.map((p, i) => {
    const prev = peaks[i - 1] || { x: p.x - spacing, h: p.h * 0.6 }, next = peaks[i + 1] || { x: p.x + spacing, h: p.h * 0.6 }
    const vy = n => baseY - Math.min(p.h, n.h) * (0.2 + 0.22 * r())
    return { peak: [p.x, p.y], valleyPrev: [(prev.x + p.x) / 2, vy(prev)], valleyNext: [(p.x + next.x) / 2, vy(next)], h: p.h }
  })
}
const silhouette = (ms, base) => {
  const pts = [[LEFT - 300, base + 40]]
  for (const m of ms) pts.push(m.valleyPrev, m.peak)
  pts.push(ms[ms.length - 1].valleyNext, [RIGHT + 400, base + 40])
  return line(pts)
}

function Peak({ m, base }) {
  const { peak, valleyPrev, valleyNext, h } = m
  const t = h > 150 ? 0.36 : h > 105 ? 0.28 : 0
  const shade = <polygon points={line([peak, valleyNext, [valleyNext[0], base + 8], [peak[0] + (valleyNext[0] - peak[0]) * 0.1, base + 8]])} style={{ fill: 'rgba(24,40,86,.18)' }} />
  if (!t) return <g>{shade}</g>
  const a = lerp2(peak, valleyPrev, t), b = lerp2(peak, valleyNext, t)
  const zig = [a, [lerp2(a, b, 0.2)[0], a[1] + 16], [lerp2(a, b, 0.34)[0], a[1] + 4], [lerp2(a, b, 0.5)[0], a[1] + 20], [lerp2(a, b, 0.66)[0], b[1] + 8], [lerp2(a, b, 0.82)[0], b[1] + 18], b]
  return (
    <g>
      {shade}
      <polygon points={line([peak, ...zig])} style={fill('peak')} />
      <polygon points={line([peak, b, zig[5], zig[4], zig[3]])} style={{ fill: 'rgba(40,64,120,.17)' }} />
    </g>
  )
}

// A smooth rolling skyline: sums of a few sines
const rolling = (base, amp, k, ph) => {
  const pts = []
  for (let x = LEFT; x <= RIGHT; x += 40) pts.push([x, base - amp * (0.55 + 0.3 * Math.sin(x / k + ph) + 0.15 * Math.sin(x / (k * 0.37) + ph * 2))])
  return pts
}

// A line of small conifers along a ridge (static, cheap: triangles)
function Treeline({ pts, size, color, step = 26, seed = 3 }) {
  const r = mulberry(seed)
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    for (let x = pts[i][0]; x < pts[i + 1][0]; x += step * (0.7 + r() * 0.7)) {
      const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0])
      const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t
      const h = size * (0.7 + r() * 0.7)
      out.push(<polygon key={`${i}-${x}`} points={`${x},${y - h} ${x - h * 0.32},${y + 2} ${x + h * 0.32},${y + 2}`} style={fill(color)} />)
    }
  }
  return <g>{out}</g>
}

export function Backdrop({ uid, season, sun, moon, orchard }) {
  const cam = useCam()
  const H = cam.horizon, mt = cam.mt
  const far = useMemo(() => range(7, H + 4, 90 * mt, 250 * mt, 260 * mt), [H, mt])
  const farPoly = useMemo(() => silhouette(far, H + 4), [far, H])
  const pale = useMemo(() => range(19, H + 2, 40 * mt, 120 * mt, 200 * mt), [H, mt])
  const palePoly = useMemo(() => silhouette(pale, H + 2), [pale, H])
  const ridge2 = rolling(H - 6 * mt, 60 * mt, 230, 2.1)
  const ridge1 = rolling(H + 6, 40 * mt, 170, 0.6)
  const ridge2Poly = `${LEFT},${H + 40} ${line(ridge2)} ${RIGHT},${H + 40}`
  const ridge1Poly = `${LEFT},${H + 40} ${line(ridge1)} ${RIGHT},${H + 40}`

  const sunX = 140 + sun.t * 1320, sunY = Math.max(40, H - 20 - Math.sin(Math.PI * sun.t) * (H - 70))
  const moonX = 140 + moon.t * 1320, moonY = Math.max(40, H - 20 - Math.sin(Math.PI * moon.t) * (H - 80))

  // Orchard: rows of small trees on the ground behind the lots (neighborhood and property only)
  const rows = []
  if (orchard && cam.detail !== 'near') {
    for (let r = 0; r < 3; r++) for (let c = -14; c <= 44; c += 2.3) rows.push({ x: c + r * 1.15, y: 0.2 + r * 1.75, seed: Math.abs(Math.round((r * 100 + c) * 3)) + 1 })
  }

  return (
    <g>
      <defs>
        <linearGradient id={`w-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--w-sky-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--w-sky-bot)' }} />
        </linearGradient>
        <linearGradient id={`w-haze-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".34" />
        </linearGradient>
        <radialGradient id="w-glow"><stop offset="0" stopColor="#ffd98c" stopOpacity=".95" /><stop offset=".45" stopColor="#ffc46a" stopOpacity=".4" /><stop offset="1" stopColor="#ffc46a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x={LEFT} y="-1400" width={RIGHT - LEFT} height={H + 1400 + 80} fill={`url(#w-sky-${uid})`} />
      <g style={{ opacity: 'var(--w-star)' }}>
        {Array.from({ length: 46 }, (_, i) => (
          <circle key={i} cx={-100 + ((i * 331) % 1800)} cy={-80 + ((i * 97) % (H + 60))} r={i % 5 === 0 ? 1.8 : 1.1} fill="#fff" className="w-star" style={{ animationDelay: `${-(i % 7) * 0.9}s` }} />
        ))}
      </g>
      {sun.e > -0.05 && <g style={{ opacity: 'var(--w-sun-alpha)' }}><circle cx={sunX} cy={sunY} r="64" fill="#ffe9a8" opacity=".25" /><circle cx={sunX} cy={sunY} r="30" fill="#fff3c4" /></g>}
      {moon.up && <g style={{ opacity: 'var(--w-moon)' }}><circle cx={moonX} cy={moonY} r="22" fill="#f3f1e4" /><circle cx={moonX + 8 * (moon.waxing ? 1 : -1)} cy={moonY - 3} r="20" style={{ fill: 'var(--w-sky-top)' }} opacity={1 - moon.illum} /></g>}
      {/* a pale far ridge, then the snowy range with shaded, faceted sides */}
      <polygon points={palePoly} style={fill('ridge0')} />
      <polygon points={farPoly} style={fill('far')} />
      {far.map((m, i) => <Peak key={i} m={m} base={H + 4} />)}
      <rect x={LEFT} y={H - 90 * mt} width={RIGHT - LEFT} height={96 * mt + 6} fill={`url(#w-haze-${uid})`} />
      {/* blue-green ridges and the foothills, with a line of conifers on each */}
      <polygon points={ridge2Poly} style={fill('mid')} />
      <Treeline pts={ridge2} size={20 * mt} color="forest" step={30} seed={5} />
      <polygon points={ridge1Poly} style={fill('hill1')} />
      <polygon points={ridge1Poly} style={{ fill: 'rgba(255,255,255,.05)' }} />
      <Treeline pts={ridge1} size={26 * mt} color="forest2" step={44} seed={9} />
      <rect x={LEFT} y={H - 4} width={RIGHT - LEFT} height="1400" style={fill('grass2')} />
      <g>
        {rows.map((t, i) => {
          const [, sy] = cam.p(t.x, t.y)
          return sy > H - 20 ? <Tree key={i} x={t.x} y={t.y} kind="orchard" s={0.7} seed={t.seed} still={i % 5 !== 0} winter={season === 'winter'} /> : null
        })}
      </g>
    </g>
  )
}

// A strip of ground between two y values, across the whole width
const Strip = ({ y0, y1, f, op, x0 = -90, x1 = 130 }) => <Poly p={[[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]} f={f} opacity={op} />

// The lots and what runs between them: lawns, sidewalk with its joints,
// curb, the street with its markings, the driveway and the stepping stones
// to the porch
export function Ground({ prop, mowed = false, uid }) {
  const { horizon } = useCam()
  const { driveway: dv, walkway: wk, street: st, lots } = prop
  const walk0 = 16.2, walk1 = st.y0 - 0.3
  const joints = [], dashes = [], stripes = [], pavers = [], dvJoints = []
  for (let x = -30; x < 60; x += 1.6) joints.push(<Ln key={`a${x}`} a={[x, walk0, 0]} b={[x, walk1, 0]} color="rgba(12,24,44,.13)" />)
  for (let x = -30; x < 60; x += 1.6) joints.push(<Ln key={`b${x}`} a={[x, st.y1 + 0.3, 0]} b={[x, st.y1 + 1.1, 0]} color="rgba(12,24,44,.13)" />)
  const mid = (st.y0 + st.y1) / 2
  for (let x = -30; x < 60; x += 2.4) dashes.push(<Poly key={x} p={[[x, mid - 0.07, 0], [x + 1.2, mid - 0.07, 0], [x + 1.2, mid + 0.07, 0], [x, mid + 0.07, 0]]} f="line" />)
  // mowing stripes on our lawn
  for (let i = 0; i < 8; i++) stripes.push(<Poly key={i} p={[[7 + i * 1.7, 12.8, 0], [7.85 + i * 1.7, 12.8, 0], [7.85 + i * 1.7, walk0, 0], [7 + i * 1.7, walk0, 0]]} f="grass2" opacity={mowed ? 0.55 : 0.22} />)
  for (let i = 0; i < 4; i++) pavers.push(<Poly key={i} p={[[wk.x + 0.02 + (i % 2) * 0.1, 15.1 + i * 0.34, 0], [wk.x + wk.w - 0.02 + (i % 2) * 0.1, 15.1 + i * 0.34, 0], [wk.x + wk.w - 0.02 + (i % 2) * 0.1, 15.1 + i * 0.34 + 0.24, 0], [wk.x + 0.02 + (i % 2) * 0.1, 15.1 + i * 0.34 + 0.24, 0]]} f="path" />)
  for (let y = 13; y < walk0; y += 1.7) dvJoints.push(<Ln key={y} a={[dv.x, y, 0]} b={[dv.x + dv.w, y, 0]} color="rgba(12,24,44,.12)" />)
  return (
    <g clipPath={`url(#w-clip-${uid})`}>
      <defs><clipPath id={`w-clip-${uid}`}><rect x={-900} y={horizon - 4} width="4000" height="1600" /></clipPath></defs>
      {/* the field behind the lots, with its rows */}
      <Strip y0={-14} y1={5.4} f="meadow" />
      {[0, 1, 2].map(r => <Strip key={r} y0={-0.45 + r * 1.75} y1={0.85 + r * 1.75} f="grass2" op={0.35} />)}
      {/* lawns: each lot a little different, so the properties read apart */}
      <Strip y0={5.4} y1={walk0} f="grass2" />
      {lots.map((l, i) => <Poly key={i} p={[[l.x0, l.y0, 0], [l.x1, l.y0, 0], [l.x1, l.y1, 0], [l.x0, l.y1, 0]]} f={l.tone} />)}
      {stripes}
      {/* sidewalk, curb, street */}
      <Strip y0={walk0} y1={walk1} f="walk" />
      {joints}
      <Strip y0={walk1} y1={st.y0} f="curb" />
      <Strip y0={walk1} y1={walk1 + 0.07} f="curb2" />
      <Strip y0={st.y0} y1={st.y1} f="road" />
      <Strip y0={st.y0 + 0.16} y1={st.y0 + 0.24} f="edge" op={0.7} />
      <Strip y0={st.y1 - 0.24} y1={st.y1 - 0.16} f="edge" op={0.7} />
      {dashes}
      <Strip y0={st.y1} y1={st.y1 + 0.3} f="curb" />
      <Strip y0={st.y1 + 0.3} y1={st.y1 + 1.1} f="walk" />
      <Strip y0={st.y1 + 1.1} y1={60} f="grass" />
      {[[-12, 14], [14, 40]].map(([a, b], i) => <Poly key={i} p={[[a, st.y1 + 1.1, 0], [b, st.y1 + 1.1, 0], [b, 32, 0], [a, 32, 0]]} f={i ? 'grass' : 'grass2'} />)}
      {/* driveway: slab, joints, and a flared apron where it meets the street */}
      <Poly p={[[dv.x - 0.5, walk0 - 0.1, 0], [dv.x + dv.w + 0.5, walk0 - 0.1, 0], [dv.x + dv.w + 0.5, walk1, 0], [dv.x - 0.5, walk1, 0]]} f="drive" />
      <Poly p={[[dv.x, dv.y0 - 0.4, 0], [dv.x + dv.w, dv.y0 - 0.4, 0], [dv.x + dv.w, walk0, 0], [dv.x, walk0, 0]]} f="drive" />
      {dvJoints}
      <Ln a={[dv.x, dv.y0 - 0.4, 0]} b={[dv.x, walk0, 0]} color="rgba(12,24,44,.10)" />
      <Ln a={[dv.x + dv.w, dv.y0 - 0.4, 0]} b={[dv.x + dv.w, walk0, 0]} color="rgba(12,24,44,.10)" />
      {pavers}
    </g>
  )
}
