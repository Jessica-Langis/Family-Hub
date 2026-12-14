import Illustration from './Illustration'
import { useCam, useWorldState, Poly, Ln, Box, Siding, Board, GableRoof, GableFront, CastShadow, Win, Look, fill } from './iso'

// ── Reusable assets ───────────────────────────────────────────────────
// Each is drawn through whichever camera is current (iso.jsx), so the same
// house, trees and truck appear in all three views from their own angle.
const hash = n => { let t = (n * 2654435761) >>> 0; t ^= t >>> 15; return (t % 1000) / 1000 }
export function Tree({ x, y, kind = 'round', s = 1, seed = 1, winter = false, still = false }) {
  const { p, s: cs, horizon } = useCam()
  const ws = useWorldState()
  const [px, py] = p(x, y, 0)
  if (py < horizon || px < -150 || px > 1750) return null
  const k = s * cs
  const sway = { animationDelay: `${-hash(seed) * 6}s`, animationDuration: `${5 + hash(seed + 7) * 3}s` }
  const swayCls = still ? '' : 'w-sway'
  const pine = kind === 'pine'
  const scale = k * (kind === 'orchard' ? .44 : 1)
  const height = (pine ? 133 : 107) + hash(seed) * 12
  return (
    <g transform={`translate(${px} ${py}) scale(${scale})`}>
      {ws.snow > 0 && (
        <path transform={`scale(${seed % 2 ? -1 : 1} 1)`} opacity={ws.snow} style={fill('snow')}
          d="M-39 4Q-35 0 -25 0Q-21 -7 -9 -5Q3 -11 17 -4Q34 -2 37 4Q22 6 18 5Q-2 11 -39 4 M-23 10q6 -5 14 -2t-14 2" />
      )}
      <ellipse cx={20 * ws.shadowX} cy="3" rx={40 * ws.shadowStretch} ry="9" style={fill('shadow')} />
      <g className={swayCls} style={sway}>
        <g transform={seed % 2 ? 'scale(-1 1)' : undefined}>
          <Illustration name={pine ? 'fir' : winter ? 'bare' : 'maple'}
            width={pine ? 83 : 116} height={height} className={pine || winter ? 'w-art' : `w-art w-maple maple-${seed % 3}`} />
        </g>
        {pine && ws.snow > .2 && (
          <path d="M0 -118l-9 16 10 -5 9 6Z M-5 -90l-14 11 13 -3 7 -6 13 6 -12 -11Z M-11 -57l-20 14 17 -4 10 -10Z"
            style={fill('snow')} opacity={ws.snow} />
        )}
      </g>
    </g>
  )
}

// The same planting is seen at grid scale by all three cameras.
export function Shrub({ x, y, s = 1, bloom = false, hedge = false }) {
  const { p, s: scale } = useCam()
  const { snow } = useWorldState()
  const [px, py] = p(x, y)
  const winter = !hedge && snow > .25
  const name = winter ? 'juniper' : bloom ? 'flowers' : 'evergreen'
  const k = scale * s
  return (
    <g transform={`translate(${px} ${py}) scale(${k})`}>
      <ellipse cx="4" rx="23" ry="5" style={fill('shadow')} />
      <g transform={Math.round(x * 10) % 2 ? 'scale(-1 1)' : undefined}>
        <Illustration name={name} width={49} height={winter ? 28 : bloom ? 32 : 39} className="w-art" />
      </g>
    </g>
  )
}

export function Bed({ x, y, w, d, season }) {
  const n = Math.max(1, Math.round(w))
  return (
    <g>
      <Poly p={[[x,y], [x+w,y], [x+w,y+d], [x,y+d]]} f="bed" />
      {Array.from({ length: n }, (_, i) => (
        <Shrub key={i} x={x + w * (i + .5) / n} y={y + d * .86}
          s={.56 + .11 * (i % 2)} bloom={season === 'summer' || season === 'spring'} />
      ))}
    </g>
  )
}

// Overlap alternating silhouettes so the hedge follows the lot line.
export function Hedge({ x0, y0, x1, y1 }) {
  const count = Math.ceil(Math.hypot(x1 - x0, y1 - y0))
  return Array.from({ length: count }, (_, i) => {
    const t = (i + .5) / count
    return <Shrub hedge key={i} x={x0 + t * (x1 - x0)} y={y0 + t * (y1 - y0)} s={.73 + .18 * Math.sin(i * 2)} />
  })
}

// A wooden privacy fence run: boards, a top rail and posts. Runs along x
// (plane y = y0) or along y (plane x = x0).
export function Fence({ x0, y0, x1, y1 }) {
  const { detail } = useCam()
  const alongX = Math.abs(x1 - x0) >= Math.abs(y1 - y0)
  const len = alongX ? x1 - x0 : y1 - y0
  const H = 46
  const P = (u, z) => (alongX ? [x0 + u, y0, z] : [x0, y0 + u, z])
  const lines = []
  if (detail !== 'far') for (let u = 0.5; u < len; u += 0.5) lines.push(<Ln key={u} a={P(u, 0)} b={P(u, H)} color="rgba(40,20,10,.22)" />)
  const posts = []
  for (let u = 0; u <= len + 0.01; u += 2.4) posts.push(<Poly key={u} p={[P(u - 0.07, 0), P(u + 0.07, 0), P(u + 0.07, H + 5), P(u - 0.07, H + 5)]} f="wood2" />)
  return (
    <g>
      <Poly p={[P(0, 0), P(len, 0), P(len, H), P(0, H)]} f={alongX ? 'wood' : 'wood2'} />
      {lines}
      <Poly p={[P(0, H - 8), P(len, H - 8), P(len, H - 6), P(0, H - 6)]} f="wood2" opacity={0.6} />
      <Poly p={[P(0, H), P(len, H), P(len, H + 2.5), P(0, H + 2.5)]} f="wood2" />
      {posts}
    </g>
  )
}

// ── Buildings ──
function Foundation({ x, y, w, d, h = 7 }) {
  const front = y + d
  return (
    <g>
      <Poly p={[[x, front, 0], [x + w, front, 0], [x + w, front, h], [x, front, h]]} f="found" />
      <Poly p={[[x + w, y, 0], [x + w, front, 0], [x + w, front, h], [x + w, y, h]]} f="found" opacity={0.9} />
    </g>
  )
}

// The house: a two-story body with a long gable roof and a front cross
// gable over the porch, corner boards, a trim belt between the floors,
// framed windows that glow at dusk. Placed entirely from the property
// config; the porch and garage are separate pieces.
export function House({ h, tvWindow = true, decor = {}, door = 12 }) {
  const { x, y, w, d, wallH, roofRise } = h
  const front = y + d, side = x + w
  const g1 = 17, g2 = 91
  const gx = 9.5, gw = 4.4 // the cross gable over the porch
  return (
    <Look name={h.look || 'home'}>
      <CastShadow x={x} y={y} w={w} d={d} h={wallH + roofRise * 0.6} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <Foundation x={x} y={y} w={w} d={d} />
      <Siding axis="y" at={front} a={x} b={side} z0={7} z1={wallH} />
      <Siding axis="x" at={side} a={y} b={front} z0={7} z1={wallH} />
      <Board axis="y" at={front} u={x} wid={0.15} z0={0} z1={wallH} />
      <Board axis="y" at={front} u={side - 0.22} wid={0.15} z0={0} z1={wallH} />
      <Board axis="x" at={side} u={y} wid={0.15} z0={0} z1={wallH} f="trim-r" />
      <Poly p={[[x, front, 66], [side, front, 66], [side, front, 70], [x, front, 70]]} f="trim" />
      <Poly p={[[side, y, 66], [side, front, 66], [side, front, 70], [side, y, 70]]} f="trim-r" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} over={0.4} />
      <GableFront x={gx} y={front - 3.2} w={gw} d={3.2} z={wallH} rise={24} over={0.25} />
      {/* chimney: stone, with a cap */}
      <Box x={side - 2.2} y={y + d * 0.32} w={0.95} d={0.95} h={roofRise + 26} z={wallH - 6} top="trim" left="brick" right="brick" />
      <Box x={side - 2.3} y={y + d * 0.32 - 0.05} w={1.15} d={1.05} h={3.5} z={wallH + roofRise + 16.5} top="trim" left="trim" right="trim-r" />
      {/* front: windows beside and above the porch */}
      <Win axis="y" at={front} a={x + 0.6} b={x + 2.0} z={g1} h={36} tv={tvWindow} />
      <Win axis="y" at={front} a={gx + 0.45} b={door - 0.95} z={g1} h={36} />
      <Win axis="y" at={front} a={side - 1.35} b={side - 0.35} z={g1 + 6} h={28} />
      <Win axis="y" at={front} a={x + 0.6} b={x + 1.9} z={g2} h={30} />
      <Win axis="y" at={front} a={gx + 0.7} b={gx + 1.9} z={g2} h={30} />
      <Win axis="y" at={front} a={gx + 2.5} b={gx + 3.7} z={g2} h={30} />
      <Win axis="y" at={front} a={side - 1.5} b={side - 0.4} z={g2} h={30} />
      {/* side */}
      <Win axis="x" at={side} a={y + 1} b={y + 2.3} z={g1} h={34} />
      <Win axis="x" at={side} a={front - 2.5} b={front - 1.2} z={g1} h={34} />
      <Win axis="x" at={side} a={y + d / 2 - 0.6} b={y + d / 2 + 0.6} z={g2} h={30} />
      {decor.lights && <>
        <PorchLights x={x} w={gx - x} y={front + .4} z={wallH} />
        <PorchLights x={gx + gw} w={side - gx - gw} y={front + .4} z={wallH} />
      </>}
    </Look>
  )
}

// The attached garage: lower than the house, with its gable toward the
// street, a paneled door with a row of small windows, trim and lamps
export function Garage({ g }) {
  const { x, y, w, d, wallH, roofRise, door } = g
  const front = y + d, side = x + w
  const dx0 = x + (w - door) / 2, dx1 = dx0 + door
  const DH = 56
  const panels = [], cols = []
  for (let i = 1; i < 4; i++) panels.push(<Ln key={i} a={[dx0 + 0.08, front, 12.5 * i]} b={[dx1 - 0.08, front, 12.5 * i]} color="rgba(12,24,44,.17)" w={1.2} />)
  for (let i = 1; i < 3; i++) cols.push(<Ln key={i} a={[dx0 + (dx1 - dx0) * i / 3, front, 0]} b={[dx0 + (dx1 - dx0) * i / 3, front, DH - 11]} color="rgba(12,24,44,.07)" />)
  return (
    <Look name={g.look || 'home'}>
      <CastShadow x={x} y={y} w={w} d={d} h={wallH + roofRise * 0.6} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <Foundation x={x} y={y} w={w} d={d} />
      <Siding axis="y" at={front} a={x} b={side} z0={7} z1={wallH} />
      <Siding axis="x" at={side} a={y} b={front} z0={7} z1={wallH} />
      <Board axis="y" at={front} u={x} wid={0.15} z0={0} z1={wallH} />
      <Board axis="y" at={front} u={side - 0.22} wid={0.15} z0={0} z1={wallH} />
      <Board axis="x" at={side} u={y} wid={0.15} z0={0} z1={wallH} f="trim-r" />
      <GableFront x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} over={0.3} />
      {/* the door: trim frame, light panels, a row of small windows */}
      <Poly p={[[dx0 - 0.14, front, 0], [dx1 + 0.14, front, 0], [dx1 + 0.14, front, DH + 5], [dx0 - 0.14, front, DH + 5]]} f="trim" />
      <Poly p={[[dx0, front, 0], [dx1, front, 0], [dx1, front, DH], [dx0, front, DH]]} f="garage" />
      <Poly p={[[dx0, front, 0], [dx0 + (dx1 - dx0) * 0.5, front, 0], [dx0 + (dx1 - dx0) * 0.5, front, DH], [dx0, front, DH]]} f="glint" opacity={0.1} />
      {panels}{cols}
      {[0, 1, 2, 3].map(i => { const a = dx0 + 0.16 + i * ((dx1 - dx0 - 0.2) / 4); return <Poly key={i} p={[[a, front, DH - 10], [a + 0.62, front, DH - 10], [a + 0.62, front, DH - 3.5], [a, front, DH - 3.5]]} f="glass" /> })}
      <Lamp x={dx0 - 0.5} y={front} z={52} r={34} />
      <Lamp x={dx1 + 0.5} y={front} z={52} r={34} />
    </Look>
  )
}

// A wall lantern: a small fixture and a glow that comes on with the dark
export function Lamp({ x, y, z, r = 46, floor = 0 }) {
  const { uid } = useWorldState()
  const { p, s } = useCam()
  const [gx, gy] = p(x, y + .58, floor)
  const [px, py] = p(x, y, z)
  return (
    <g>
      <g className="w-lit" fill={`url(#w-glow-${uid})`}>
        <ellipse cx={gx} cy={gy} rx={r * s} ry={r * s * .37} opacity=".48" />
        <circle cx={px} cy={py} r={r * s} className="w-glowdisc" />
      </g>
      <g transform={`translate(${px} ${py}) scale(${s})`}>
        <path d="M-3 -8 h6 l1.5 3 v7 q0 2 -4.5 2 q-4.5 0 -4.5 -2 v-7z" style={fill('lampbody')} />
        <rect x="-2.4" y="-4.4" width="4.8" height="7" rx="1" style={{ fill: 'var(--w-lamp)', opacity: 'calc(0.4 + var(--w-glow) * 0.6)' }} />
      </g>
    </g>
  )
}

// Timber braces and the recessed face of the gable share the porch projection.
function PorchTruss({ x, y, width, z }) {
  const mid = x + width / 2
  const edge = width / 2 + .28
  const point = (u, h) => [mid + u, y, z + h]
  return (
    <g>
      <Poly p={[point(-edge, 0), point(0, 26), point(edge, 0)]} f="trim" />
      <Poly p={[point(-edge + .52, 0), point(0, 20), point(edge - .52, 0)]} f="wall-r" />
      <Poly p={[point(-.07, 0), point(.07, 0), point(.07, 21), point(-.07, 21)]} f="door" />
      {[-1, 1].map(side => (
        <g key={side}>
          <Poly p={[point(0, 0), point(side * .2, 0), point(side * 1.06, 10), point(side * .91, 11)]} f="door" />
          <Poly p={[point(side * 1.25, -4), point(side * 1.51, -4), point(side * 2, -16), point(side * 2, -22)]} f="trim" />
          <Ln a={point(side * edge, 0)} b={point(0, 26)} w={1.4} color="rgba(248,244,217,.7)" />
        </g>
      ))}
      <Poly p={[point(-edge, 0), point(edge, 0), point(edge, -5), point(-edge, -5)]} f="trim" />
    </g>
  )
}

// The front porch: a deck, a timber gable on four columns with stone bases, a
// framed door with a lantern, balusters, steps. It is built so the door
// and the deck stay in view: the roof is open beneath and its eave is high.
export function Porch({ p: pc, house, door = 12, decor = {} }) {
  const { p, s, detail } = useCam()
  const { x, w, depth, deck } = pc
  const wall = house.y + house.d
  const y1 = wall + depth, x1 = x + w
  const colH = 75
  const dx = door
  return (
    <Look name={house.look || 'home'}>
      <CastShadow x={x} y={wall} w={w} d={depth} h={deck + 34} />
      <Box x={x} y={wall} w={w} d={depth} h={deck} top="wood" left="wood2" right="wood2" />
      {[0.2, 0.4, 0.6, 0.8].map(t => <Ln key={t} a={[x, wall + depth * t, deck]} b={[x1, wall + depth * t, deck]} color="rgba(40,24,12,.2)" />)}
      {/* Shade beneath the projecting eave. */}
      <Poly p={[[x, wall, deck + colH], [x1, wall, deck + colH], [x1, wall, deck + 24], [x + .42, wall, deck + 40]]}
        f="shadow" opacity={.65} />
      {/* the door: trim frame, panel door with a glazed top, knob, mat */}
      <Poly p={[[dx - 0.66, wall, deck], [dx + 0.66, wall, deck], [dx + 0.66, wall, deck + 58], [dx - 0.66, wall, deck + 58]]} f="trim" />
      <Poly p={[[dx - 0.52, wall, deck], [dx + 0.52, wall, deck], [dx + 0.52, wall, deck + 54], [dx - 0.52, wall, deck + 54]]} f="door" />
      <Poly p={[[dx - 0.36, wall, deck + 31], [dx + 0.36, wall, deck + 31], [dx + 0.36, wall, deck + 50], [dx - 0.36, wall, deck + 50]]} f="glass" />
      {[-0.12, 0.12].map(o => <Poly key={o} p={[[dx + o - 0.01, wall, deck + 31], [dx + o + 0.01, wall, deck + 31], [dx + o + 0.01, wall, deck + 50], [dx + o - 0.01, wall, deck + 50]]} f="door" />)}
      <Poly p={[[dx - 0.36, wall, deck + 6], [dx + 0.36, wall, deck + 6], [dx + 0.36, wall, deck + 26], [dx - 0.36, wall, deck + 26]]} f="door-r" opacity={0.55} />
      {(() => { const [kx, ky] = p(dx + 0.38, wall, deck + 28); return <circle cx={kx} cy={ky} r={2.1 * s} style={{ fill: '#262a33' }} /> })()}
      <Poly p={[[dx - 0.6, wall + 0.2, deck], [dx + 0.6, wall + 0.2, deck], [dx + 0.6, wall + 0.75, deck], [dx - 0.6, wall + 0.75, deck]]} f="mat" />
      {[-.22, .22].map(u => (
        <Box key={u} x={dx + u - .16} y={wall} w={.32} d={.04} z={deck + 8}
          h={16} top="door-r" left="door" right="door-r" />
      ))}
      {decor.wreath && <WreathAt x={dx} y={wall} z={deck + 38} />}
      <Lamp x={dx + .85} y={wall} z={deck + 46} floor={deck} r={50} />
      {/* the timber gable, then columns on stone bases at the front corners */}
      <GableFront x={x} w={w} y={wall} d={depth} z={deck + colH + 5} rise={23} over={.28} vent={false} />
      <PorchTruss x={x} y={y1 + .28} width={w} z={deck + colH + 2} />
      {[x + 0.22, x1 - 0.22].map(cx => (
        <g key={cx}>
          <Box x={cx - 0.22} y={y1 - 0.4} w={0.44} d={0.44} h={18} z={deck} top="stone" left="stone" right="stone-r" />
          <Box x={cx - .25} y={y1 - .43} w={.5} d={.5} h={2} z={deck + 18} top="door" left="door" right="door-r" />
          <Box x={cx - .23} y={y1 - .4} w={.46} d={.44} h={4} z={deck + colH - 5} top="trim" left="trim" right="trim-r" />
          <Box x={cx - 0.16} y={y1 - 0.34} w={0.32} d={0.32} h={colH - 18} z={deck + 18} top="trim" left="trim" right="trim-r" />
        </g>
      ))}
      {/* Side rails leave the bench, steps and belongings in clear view. */}
      {[x + .18, x1 - .18].map(u => (
        <g key={u}>
          <Box x={u - .07} y={wall} w={.14} d={depth - .24} z={deck + 20} h={3} left="trim" right="trim-r" />
          {detail !== 'far' && [.35, .7, 1.05, 1.4, 1.75].map(t =>
            <Box key={t} x={u - .035} y={wall + t} w={.07} d={.07} z={deck} h={20} left="trim" right="trim-r" />
          )}
        </g>
      ))}
      {decor.lights && <PorchLights x={x} w={w} y={y1 + 0.3} z={deck + colH - 4} />}
      {/* steps: two treads, the lower one wider */}
      <Box x={dx - 1.05} y={y1} w={2.1} d={0.55} h={deck * 0.64} top="wood" left="wood2" right="wood2" />
      <Box x={dx - 1.2} y={y1 + 0.55} w={2.4} d={0.55} h={deck * 0.3} top="wood" left="wood2" right="wood2" />
    </Look>
  )
}

// A string of warm bulbs along the porch roof's front edge
function PorchLights({ x, w, y, z }) {
  const { p, s } = useCam()
  const { uid } = useWorldState()
  const n = Math.max(2, Math.round(w * 2.6))
  const dots = [], cord = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, [px, py] = p(x - 0.2 + (w + 0.4) * t, y, z - Math.sin(Math.PI * t) * 5)
    cord.push([px, py])
    dots.push(<circle key={`halo-${i}`} cx={px} cy={py} r={8 * s} fill={`url(#w-glow-${uid})`} style={{ opacity: 'var(--w-glow)' }} />)
    dots.push(<circle key={i} cx={px} cy={py + 1.4 * s} r={1.6 * s} className="w-bulb" style={{ fill: ['#ffd36a', '#ffb457', '#ffe39a'][i % 3], animationDelay: `${-(i % 4) * 0.6}s` }} />)
  }
  return (
    <g>
      <polyline points={cord.join(' ')} fill="none" stroke="#233041" strokeWidth={s * .5} />
      {dots}
    </g>
  )
}

function WreathAt({ x, y, z }) {
  const { p, s } = useCam()
  const [px, py] = p(x, y, z)
  return (
    <g>
      <circle cx={px} cy={py} r={9 * s} style={{ fill: 'none', stroke: 'var(--w-leaf2)', strokeWidth: 5 * s }} />
      <circle cx={px + 4 * s} cy={py + 6 * s} r={2.4 * s} style={{ fill: '#c43b3b' }} />
    </g>
  )
}

export function Vehicle({ x, y }) {
  const { p, s } = useCam()
  const [px, py] = p(x + .9, y + 2.95)
  return (
    <g transform={`translate(${px} ${py}) scale(${s})`}>
      <ellipse cx="5" cy="-7" rx="72" ry="14" style={fill('shadow')} />
      <Illustration name="truck" width={123} height={72} className="w-art" />
    </g>
  )
}

// A car driving past on the street: it goes by every so often and rests
// out of sight in between (plain CSS; `period` is the whole cycle).
export function DrivingCar({ y, x0, x1, delay, period, epoch }) {
  const { p, s, ax, ay } = useCam()
  const { uid } = useWorldState()
  const [startX, startY] = p(x0, y), [endX, endY] = p(x1, y)
  const wagon = x1 > x0
  // The wheels in both illustrations already sit on a 9.5 degree slope.
  const angle = Math.atan2(ay, ax) * 180 / Math.PI
  const lightX = wagon ? 45 : -41
  return (
    <g className="w-drive" style={{ '--dx': `${endX - startX}px`, '--dy': `${endY - startY}px`, animationDuration: `${period}s`, animationDelay: `${-((epoch + delay) % period)}s` }}>
      <g transform={`translate(${startX} ${startY}) rotate(${angle}) scale(${s})`}>
        <ellipse rx="55" ry="8" style={fill('shadow')} />
        <ellipse cx={wagon ? 78 : -76} rx="48" ry="11" fill={`url(#w-glow-${uid})`} className="w-lit" />
        <g transform="rotate(-9.5) translate(0 10)">
          <Illustration name={wagon ? 'wagon' : 'sedan'} width={wagon ? 110 : 103} height={wagon ? 53 : 47} className="w-art" />
          <g className="w-lit">
            <circle cx={lightX} cy={wagon ? -17 : -33} r="14" fill={`url(#w-glow-${uid})`} />
            <ellipse cx={lightX} cy={wagon ? -17 : -33} rx="4.5" ry="1.8" fill="#fff8d4" />
            <ellipse cx={wagon ? -48 : 46} cy={wagon ? -37 : -24} rx="3" ry="1.8" fill="#ff5035" />
          </g>
        </g>
      </g>
    </g>
  )
}

// A mailbox on a wooden post, with its flag up
export function Mailbox({ x, y, children }) {
  const { p, s } = useCam()
  const [px, py] = p(x, y, 0)
  return (
    <g transform={`translate(${px} ${py}) scale(${s})`}>
      <ellipse cx="7" cy="1" rx="8" ry="2.8" style={{ fill: 'var(--w-shadow)' }} />
      <rect x="-2" y="-28" width="4" height="28" style={fill('wood2')} />
      <rect x="-10" y="-40" width="20" height="13" rx="6" style={fill('mail')} />
      <rect x="-10" y="-40" width="20" height="4.5" rx="2.2" style={{ fill: 'rgba(255,255,255,.28)' }} />
      <rect x="-9" y="-30" width="18" height="2.4" style={{ fill: 'rgba(0,0,0,.18)' }} />
      {children}
      <rect x="8" y="-48" width="3" height="12" style={fill('car')} />
    </g>
  )
}

// A neighbor's house: the same drawing as ours, smaller and plainer, in
// its own colors. `gable` turns its front to the street, like the one to
// our left; the others have a long roof like ours.
export function Neighbor({ n }) {
  const { x, y, w, d, wallH = 62, roofRise = 28 } = n
  const front = y + d, side = x + w
  const { p, s, detail } = useCam()
  if (n.look === 'gray' && detail === 'far') {
    const [px, py] = p(x + w, front)
    return (
      <g transform={`translate(${px} ${py}) scale(${s})`}>
        <ellipse cx="20" cy="-29" rx="130" ry="38" style={fill('shadow')} />
        <Illustration name="cottage" width={269} height={184} className="w-art" />
      </g>
    )
  }
  const doorX = x + w * 0.62
  return (
    <Look name={n.look || 'tan'}>
      <CastShadow x={x} y={y} w={w} d={d} h={wallH + roofRise * 0.6} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <Foundation x={x} y={y} w={w} d={d} />
      <Siding axis="y" at={front} a={x} b={side} z0={7} z1={wallH} />
      <Siding axis="x" at={side} a={y} b={front} z0={7} z1={wallH} />
      <Board axis="y" at={front} u={x} wid={0.14} z0={0} z1={wallH} />
      <Board axis="y" at={front} u={side - 0.2} wid={0.14} z0={0} z1={wallH} />
      <Board axis="x" at={side} u={y} wid={0.14} z0={0} z1={wallH} f="trim-r" />
      {n.gable
        ? <GableFront x={x} y={y} w={w} d={d} z={wallH} rise={roofRise + 8} over={0.3} />
        : <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} over={0.35} />}
      {!n.gable && <Box x={side - 1.7} y={y + d * 0.3} w={0.8} d={0.8} h={roofRise + 18} z={wallH - 4} top="trim" left="brick" right="brick" />}
      <Win axis="y" at={front} a={x + 0.6} b={x + 1.9} z={16} h={28} />
      <Win axis="y" at={front} a={side - 1.9} b={side - 0.6} z={16} h={28} />
      <Poly p={[[doorX - 0.5, front, 0], [doorX + 0.5, front, 0], [doorX + 0.5, front, 46], [doorX - 0.5, front, 46]]} f="trim" />
      <Poly p={[[doorX - 0.38, front, 0], [doorX + 0.38, front, 0], [doorX + 0.38, front, 43], [doorX - 0.38, front, 43]]} f="door" />
      <Box x={doorX - 0.75} y={front} w={1.5} d={0.55} h={5} top="drive" left="drive" right="drive2" />
      <Win axis="x" at={side} a={y + 1} b={y + 2.2} z={16} h={28} />
    </Look>
  )
}
