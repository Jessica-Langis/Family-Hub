import { iso, Poly, Ln, fill } from './iso'
import { Tree } from './assets'
import { mulberry } from '../sky'

// ── Sky, mountains, orchard and the ground ────────────────────────────
// Everything behind and under the buildings. Sky and mountains are flat
// screen-space shapes; the orchard rows, lawns, sidewalk and street are on
// the same grid as the houses, so the whole thing reads as one place.

export const HORIZON = 250 // where the flat ground begins (screen y)
const LEFT = -1700, RIGHT = 3300
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const line = pts => pts.map(p => `${Math.round(p[0])},${Math.round(p[1])}`).join(' ')

// A range of faceted peaks: [{ peak, valleyPrev, valleyNext, h }]. Each
// peak is a simple triangle-ish silhouette with a shaded right side and a
// snow cap, in flat shapes. Deterministic from `seed`.
function range(seed, baseY, hMin, hMax, spacing) {
  const r = mulberry(seed)
  const peaks = []
  for (let x = LEFT - 200; x < RIGHT + 300; x += spacing * (0.72 + r() * 0.62)) {
    const h = hMin + r() * (hMax - hMin)
    peaks.push({ x, y: baseY - h, h })
  }
  const out = peaks.map((p, i) => {
    const prev = peaks[i - 1] || { x: p.x - spacing, h: p.h * 0.6 }, next = peaks[i + 1] || { x: p.x + spacing, h: p.h * 0.6 }
    const vy = n => baseY - Math.min(p.h, n.h) * (0.16 + 0.2 * r())
    return { peak: [p.x, p.y], valleyPrev: [(prev.x + p.x) / 2, vy(prev)], valleyNext: [(p.x + next.x) / 2, vy(next)], h: p.h }
  })
  return out
}
const MOUNTAINS = range(7, HORIZON + 6, 100, 250, 300)
const silhouette = () => {
  const pts = [[LEFT - 300, HORIZON + 40]]
  for (const m of MOUNTAINS) { pts.push(m.valleyPrev, m.peak) }
  pts.push(MOUNTAINS[MOUNTAINS.length - 1].valleyNext, [RIGHT + 400, HORIZON + 40])
  return pts
}
const SILHOUETTE = line(silhouette())

function Peak({ m, i }) {
  const { peak, valleyPrev, valleyNext, h } = m
  const t = h > 120 ? 0.34 : h > 90 ? 0.26 : 0
  const shade = <polygon points={line([peak, valleyNext, [valleyNext[0], HORIZON + 8], [peak[0] + (valleyNext[0] - peak[0]) * 0.1, HORIZON + 8]])} style={{ fill: 'rgba(24,40,86,.17)' }} />
  if (!t) return <g key={i}>{shade}</g>
  const a = lerp2(peak, valleyPrev, t), b = lerp2(peak, valleyNext, t)
  const zig = [a, lerp2(a, b, 0.22), [lerp2(a, b, 0.22)[0] + 2, a[1] + 14], lerp2(a, b, 0.46), [lerp2(a, b, 0.62)[0], b[1] + 12], lerp2(a, b, 0.8), b]
  zig[1] = [zig[1][0], zig[1][1] + 9]; zig[3] = [zig[3][0], zig[3][1] + 3]; zig[5] = [zig[5][0], zig[5][1] + 8]
  return (
    <g key={i}>
      {shade}
      <polygon points={line([peak, ...zig])} style={fill('peak')} />
      <polygon points={line([peak, b, zig[5], zig[4], zig[3]])} style={{ fill: 'rgba(40,64,120,.16)' }} />
    </g>
  )
}

export function Backdrop({ uid, season, sun, moon, orchard }) {
  // Rolling foothills in front of the peaks
  const hills = []
  for (let x = LEFT; x <= RIGHT; x += 60) hills.push([x, HORIZON - 22 - 20 * (0.5 + 0.5 * Math.sin(x / 310 + 1.3)) - 8 * Math.sin(x / 97)])
  const hillPoly = `${LEFT},${HORIZON + 30} ${line(hills)} ${RIGHT},${HORIZON + 30}`

  // Sun and moon ride an arc across the sky
  const sunX = 140 + sun.t * 1320, sunY = 300 - Math.sin(Math.PI * sun.t) * 210
  const moonX = 140 + moon.t * 1320, moonY = 300 - Math.sin(Math.PI * moon.t) * 200

  // Orchard: rows of small trees on the ground behind the lots (rows run along x)
  const rows = []
  if (orchard) {
    for (let r = 0; r < 3; r++) for (let c = -14; c <= 40; c += 2.3) rows.push({ x: c + r * 1.15, y: 0.2 + r * 1.75, seed: Math.abs(Math.round((r * 100 + c) * 3)) + 1, r })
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
          <stop offset="1" stopColor="#ffffff" stopOpacity=".30" />
        </linearGradient>
        <radialGradient id="w-glow"><stop offset="0" stopColor="#ffd98c" stopOpacity=".95" /><stop offset=".45" stopColor="#ffc46a" stopOpacity=".4" /><stop offset="1" stopColor="#ffc46a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x={LEFT} y="-1400" width={RIGHT - LEFT} height={HORIZON + 1400 + 80} fill={`url(#w-sky-${uid})`} />
      {/* stars come out as the light goes */}
      <g style={{ opacity: 'var(--w-star)' }}>
        {Array.from({ length: 46 }, (_, i) => (
          <circle key={i} cx={-100 + ((i * 331) % 1800)} cy={-80 + ((i * 97) % 330)} r={i % 5 === 0 ? 1.8 : 1.1} fill="#fff" className="w-star" style={{ animationDelay: `${-(i % 7) * 0.9}s` }} />
        ))}
      </g>
      {sun.e > -0.05 && <g style={{ opacity: 'var(--w-sun-alpha)' }}><circle cx={sunX} cy={sunY} r="64" fill="#ffe9a8" opacity=".25" /><circle cx={sunX} cy={sunY} r="30" fill="#fff3c4" /></g>}
      {moon.up && <g style={{ opacity: 'var(--w-moon)' }}><circle cx={moonX} cy={moonY} r="22" fill="#f3f1e4" /><circle cx={moonX + 8 * (moon.waxing ? 1 : -1)} cy={moonY - 3} r="20" style={{ fill: 'var(--w-sky-top)' }} opacity={1 - moon.illum} /></g>}
      {/* the range: silhouette, then each peak's shade and snow */}
      <polygon points={SILHOUETTE} style={fill('far')} />
      {MOUNTAINS.map((m, i) => <Peak key={i} m={m} i={i} />)}
      <rect x={LEFT} y={HORIZON - 70} width={RIGHT - LEFT} height="76" fill={`url(#w-haze-${uid})`} />
      <polygon points={hillPoly} style={fill('mid')} />
      <polygon points={hillPoly} style={{ fill: 'rgba(255,255,255,.06)' }} />
      <g>
        {rows.map((t, i) => {
          const [, sy] = iso(t.x, t.y)
          return sy > HORIZON - 20 ? <Tree key={i} x={t.x} y={t.y} kind="orchard" s={0.9} seed={t.seed} still={i % 5 !== 0} winter={season === 'winter'} /> : null
        })}
      </g>
      <rect x={LEFT} y={HORIZON} width={RIGHT - LEFT} height="1200" style={fill('grass2')} />
    </g>
  )
}

// A strip of ground between two y values, across the whole width
const Strip = ({ y0, y1, f, op, x0 = -60, x1 = 80 }) => <Poly p={[[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]} f={f} opacity={op} />

// The lots and what runs between them: lawns, sidewalk with its joints,
// curb, the street with its markings, the driveway and the walk to the porch
export function Ground({ prop, mowed = false, uid }) {
  const { driveway: dv, walkway: wk, street: st, lots } = prop
  const walk0 = 16.2, walk1 = st.y0 - 0.3
  const joints = [], dashes = [], stripes = [], pavers = []
  for (let x = -20; x < 50; x += 1.6) joints.push(<Ln key={`a${x}`} a={[x, walk0, 0]} b={[x, walk1, 0]} color="rgba(12,24,44,.13)" />)
  for (let x = -20; x < 50; x += 1.6) joints.push(<Ln key={`b${x}`} a={[x, st.y1 + 0.3 + 0.0, 0]} b={[x, st.y1 + 1.1, 0]} color="rgba(12,24,44,.13)" />)
  const mid = (st.y0 + st.y1) / 2
  for (let x = -20; x < 50; x += 2.4) dashes.push(<Poly key={x} p={[[x, mid - 0.06, 0], [x + 1.2, mid - 0.06, 0], [x + 1.2, mid + 0.06, 0], [x, mid + 0.06, 0]]} f="line" />)
  if (mowed) for (let i = 0; i < 12; i++) stripes.push(<Poly key={i} p={[[7 + i * 1.2, 12.8, 0], [7.6 + i * 1.2, 12.8, 0], [7.6 + i * 1.2, 16.1, 0], [7 + i * 1.2, 16.1, 0]]} f="grass2" opacity={0.5} />)
  for (let i = 0; i < 5; i++) pavers.push(<Poly key={i} p={[[wk.x + 0.05, 15.0 + i * 0.26 + 0.0, 0], [wk.x + wk.w - 0.05, 15.0 + i * 0.26, 0], [wk.x + wk.w - 0.05, 15.0 + i * 0.26 + 0.2, 0], [wk.x + 0.05, 15.0 + i * 0.26 + 0.2, 0]]} f="path" />)
  const dvJoints = []
  for (let y = 13; y < walk0; y += 1.6) dvJoints.push(<Ln key={y} a={[dv.x, y, 0]} b={[dv.x + dv.w, y, 0]} color="rgba(12,24,44,.12)" />)
  return (
    <g clipPath={`url(#w-clip-${uid})`}>
      <defs><clipPath id={`w-clip-${uid}`}><rect x={-1700} y={HORIZON} width="5000" height="1400" /></clipPath></defs>
      {/* the field behind the lots, with its rows */}
      <Strip y0={-8} y1={5.4} f="field" />
      {[0, 1, 2].map(r => <Strip key={r} y0={-0.45 + r * 1.75} y1={0.85 + r * 1.75} f="grass2" op={0.5} />)}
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
      <Strip y0={st.y1 + 1.1} y1={46} f="grass" />
      {/* across the street: a lawn that belongs to the houses there */}
      {[[-8, 14], [14, 32]].map(([a, b], i) => <Poly key={i} p={[[a, st.y1 + 1.1, 0], [b, st.y1 + 1.1, 0], [b, 31, 0], [a, 31, 0]]} f={i ? 'grass' : 'grass2'} />)}
      {/* driveway: slab, joints, and a flared apron where it meets the street */}
      <Poly p={[[dv.x - 0.5, walk0 - 0.1, 0], [dv.x + dv.w + 0.5, walk0 - 0.1, 0], [dv.x + dv.w + 0.5, walk1, 0], [dv.x - 0.5, walk1, 0]]} f="drive" />
      <Poly p={[[dv.x, dv.y0 - 0.4, 0], [dv.x + dv.w, dv.y0 - 0.4, 0], [dv.x + dv.w, walk0, 0], [dv.x, walk0, 0]]} f="drive" />
      {dvJoints}
      <Ln a={[dv.x, dv.y0 - 0.4, 0]} b={[dv.x, walk0, 0]} color="rgba(12,24,44,.10)" />
      <Ln a={[dv.x + dv.w, dv.y0 - 0.4, 0]} b={[dv.x + dv.w, walk0, 0]} color="rgba(12,24,44,.10)" />
      {/* the walk from the porch steps to the sidewalk */}
      {pavers}
      <Poly p={[[wk.x, 16.35, 0], [wk.x + wk.w, 16.35, 0], [wk.x + wk.w, walk1 - 0.05, 0], [wk.x, walk1 - 0.05, 0]]} f="path" opacity={0} />
    </g>
  )
}
