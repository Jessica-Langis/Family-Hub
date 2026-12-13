import { iso, Poly, fill } from './iso'
import { Tree } from './assets'

// ── Sky, mountains, hills, orchard and the ground ─────────────────────
// Everything behind and under the buildings. Sky and mountains are flat
// screen-space shapes; the orchard rows and ground are on the same grid as
// the house, so the whole thing reads as one place.

const HORIZON = 250     // where the flat ground begins (screen y)
const LEFT = -1700, RIGHT = 3300

// Deterministic ridge line: [x, y] points from a few "peaks"
function ridge(seed, base, amp, step, jag) {
  const out = []
  let s = seed
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  for (let x = LEFT; x <= RIGHT; x += step) {
    const wave = Math.sin(x / 520 + seed) * 0.55 + Math.sin(x / 170 + seed * 2) * 0.25
    out.push([x, base - amp * (0.5 + wave) - rnd() * jag])
  }
  return out
}
const line = pts => pts.map(p => p.join(',')).join(' ')

export function Backdrop({ uid, season, sun, moon, stars, orchard }) {
  const far = ridge(7, 236, 150, 60, 26)
  const mid = ridge(11, 246, 44, 80, 8)
  const farPoly = `${LEFT},330 ${line(far)} ${RIGHT},330`
  const midPoly = `${LEFT},330 ${line(mid)} ${RIGHT},330`

  // Sun and moon ride an arc across the sky
  const sunX = 140 + sun.t * 1320, sunY = 300 - Math.sin(Math.PI * sun.t) * 210
  const moonX = 140 + moon.t * 1320, moonY = 300 - Math.sin(Math.PI * moon.t) * 200

  // Orchard: rows of small trees on the ground behind the lot, on the
  // house's own grid (rows run along x)
  const rows = []
  if (orchard) {
    for (let r = 0; r < 3; r++) {
      for (let c = -4; c <= 34; c += 2.3) {
        const k = r * 100 + c
        rows.push({ x: c + r * 1.15, y: 0.2 + r * 1.75, seed: Math.abs(Math.round(k * 3)) + 1, r })
      }
    }
  }

  return (
    <g>
      <defs>
        <linearGradient id={`w-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--w-sky-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--w-sky-bot)' }} />
        </linearGradient>
        <linearGradient id={`w-peak-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--w-peak)' }} />
          <stop offset="0.38" style={{ stopColor: 'var(--w-far)' }} />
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
      {moon.up && stars && <g><circle cx={moonX} cy={moonY} r="22" fill="#f3f1e4" /><circle cx={moonX + 8 * (moon.waxing ? 1 : -1)} cy={moonY - 3} r="20" style={{ fill: 'var(--w-sky-top)' }} opacity={1 - moon.illum} /></g>}
      <polygon points={farPoly} fill={`url(#w-peak-${uid})`} />
      <polygon points={midPoly} style={fill('mid')} />
      <g>
        {rows.map((t, i) => {
          const [, sy] = iso(t.x, t.y)
          return sy > HORIZON - 20 ? <Tree key={i} x={t.x} y={t.y} kind="orchard" s={0.9} seed={t.seed} still={i % 5 !== 0} winter={season === 'winter'} /> : null
        })}
      </g>
      {/* flat ground under everything */}
      <rect x={LEFT} y={HORIZON} width={RIGHT - LEFT} height="1200" style={fill('grass2')} />
    </g>
  )
}

// The lot itself: lawn, driveway, walkway, street, sidewalk, lines
export function Ground({ prop, mowed = false, uid }) {
  const { driveway: dv, walkway: wk, street: st, house } = prop
  const lawn = [[-14, 5.4], [34, 5.4], [34, st.y0 - 0.9], [-14, st.y0 - 0.9]]
  const stripes = []
  if (mowed) for (let i = 0; i < 9; i++) stripes.push(<Poly key={i} p={[[-4 + i * 3, 12.6], [-2.4 + i * 3, 12.6], [-2.4 + i * 3, 16.1], [-4 + i * 3, 16.1]]} f="grass2" opacity={0.55} />)
  return (
    <g clipPath={`url(#w-clip-${uid})`}>
      <defs><clipPath id={`w-clip-${uid}`}><rect x={LEFT} y={HORIZON} width={RIGHT - LEFT} height="1400" /></clipPath></defs>
      <Poly p={[[-14, -6, 0], [34, -6, 0], [34, 5.4, 0], [-14, 5.4, 0]]} f="field" />
      {[0, 1, 2].map(r => <Poly key={r} p={[[-14, -0.45 + r * 1.75, 0], [34, -0.45 + r * 1.75, 0], [34, 0.85 + r * 1.75, 0], [-14, 0.85 + r * 1.75, 0]]} f="grass2" opacity={0.55} />)}
      <Poly p={lawn.map(q => [q[0], q[1], 0])} f="grass" />
      {stripes}
      {/* sidewalk and street */}
      <Poly p={[[-14, st.y0 - 0.9], [34, st.y0 - 0.9], [34, st.y0], [-14, st.y0]]} f="drive" />
      <Poly p={[[-14, st.y0], [34, st.y0], [34, st.y1], [-14, st.y1]]} f="road" />
      <Poly p={[[-14, st.y0 + 1.55], [34, st.y0 + 1.55], [34, st.y0 + 1.7], [-14, st.y0 + 1.7]]} f="line" opacity={0.85} />
      <Poly p={[[-14, st.y1], [34, st.y1], [34, st.y1 + 0.8], [-14, st.y1 + 0.8]]} f="drive" />
      <Poly p={[[-14, st.y1 + 0.8], [34, st.y1 + 0.8], [34, 40], [-14, 40]]} f="grass" />
      {/* driveway and the apron by the garage */}
      <Poly p={[[dv.x, dv.y0 - 0.4], [dv.x + dv.w, dv.y0 - 0.4], [dv.x + dv.w, st.y0 - 0.9], [dv.x, st.y0 - 0.9]]} f="drive" />
      <Poly p={[[dv.x - 0.6, st.y0 - 1.5], [dv.x + dv.w + 0.6, st.y0 - 1.5], [dv.x + dv.w + 0.6, st.y0], [dv.x - 0.6, st.y0]]} f="drive" />
      {/* walk from the porch steps to the street */}
      <Poly p={[[wk.x, wk.y0], [wk.x + wk.w, wk.y0], [wk.x + wk.w, st.y0 - 0.9], [wk.x, st.y0 - 0.9]]} f="path" />
    </g>
  )
}
