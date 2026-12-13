import { useCam, useWorldState, Poly, Ln, Box, Siding, Board, GableRoof, GableFront, HipRoof, CastShadow, Win, Look, fill } from './iso'

// ── Reusable assets ───────────────────────────────────────────────────
// Each is drawn through whichever camera is current (iso.jsx), so the same
// house, trees and truck appear in all three views from their own angle.
// Foliage is grouped blobs with a highlight and a shade, not single solid
// shapes; buildings are layered: siding, corner boards, trim, framed
// windows, a fascia on every roof edge. Colors are palette variables; a
// building's own colors come from its "look" (property.js).

const hash = n => { let t = (n * 2654435761) >>> 0; t ^= t >>> 15; return (t % 1000) / 1000 }
const FLOWER = { purple: '#a572d6', pink: '#ee86b0', white: '#f4f2ec', yellow: '#f3c845', red: '#d9534f' }

// ── Trees ──
// 'round' (a broad deciduous tree: trunk with a fork, a canopy of grouped
// leaf clusters, lit on the upper left), 'pine' (layered boughs with a
// shaded side). In winter the deciduous trees are bare branches carrying
// snow; the pines stay green. `seed` varies the sway.
const CANOPY = {
  base: [[-22, -54, 17], [2, -46, 20], [24, -52, 17], [-13, -70, 17], [15, -70, 17], [2, -86, 16], [-26, -70, 12], [28, -70, 11]],
  mid: [[-16, -58, 15], [12, -56, 16], [-3, -72, 17], [-20, -76, 11], [19, -78, 11], [4, -92, 12]],
  hi: [[-14, -80, 8], [-3, -95, 8], [-24, -64, 6], [8, -84, 6], [-8, -66, 6]],
  dark: [[14, -48, 7], [24, -60, 6], [-2, -56, 5]],
}
function Branches({ snow, winter }) {
  return (
    <g style={{ stroke: 'var(--w-bare)', strokeWidth: 3.2, strokeLinecap: 'round', fill: 'none' }}>
      <path d="M0 -30 L-18 -60 M0 -34 L4 -72 M1 -32 L20 -58 M-10 -50 L-26 -66 M-4 -58 L-12 -84 M8 -52 L24 -76 M3 -68 L-2 -92" />
      {winter && snow > 0.2 && (
        <g style={{ stroke: 'none', fill: 'var(--w-snow)' }}>
          {[[-18, -61], [4, -73], [20, -59], [-26, -67], [-12, -85], [24, -77], [-2, -93]].map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx="5.5" ry="2.6" />)}
        </g>
      )}
    </g>
  )
}
export function Tree({ x, y, kind = 'round', s = 1, seed = 1, winter = false, still = false }) {
  const { p, s: cs } = useCam()
  const ws = useWorldState()
  const [px, py] = p(x, y, 0)
  const k = s * cs
  const sway = { animationDelay: `${-hash(seed) * 6}s`, animationDuration: `${5 + hash(seed + 7) * 3}s` }
  const swayCls = still ? '' : 'w-sway'
  if (kind === 'pine') {
    const tiers = [[-100, -66, 15], [-86, -46, 22], [-68, -26, 29], [-48, -6, 35], [-28, 8, 40]]
    const edge = (tip, base, half) => {
      const out = [[0, tip]]
      const n = 4, dy = (base - tip) / n
      for (let i = 1; i <= n; i++) { out.push([-half * ((i - 0.45) / n) * 0.7, tip + dy * (i - 0.4)]); out.push([-half * (i / n), tip + dy * i]) }
      for (let i = n; i >= 1; i--) { out.push([half * (i / n), tip + dy * i]); out.push([half * ((i - 0.45) / n) * 0.7, tip + dy * (i - 0.4)]) }
      return out.map(q => q.join(',')).join(' ')
    }
    return (
      <g transform={`translate(${px} ${py}) scale(${k})`}>
        <ellipse cx="22" cy="4" rx="30" ry="8" style={{ fill: 'var(--w-shadow)' }} />
        <polygon points="-4,0 4,0 2.4,-22 -2.4,-22" style={fill('bare')} />
        <g className={swayCls} style={sway}>
          {tiers.map(([tip, base, half], i) => (
            <g key={i}>
              <polygon points={edge(tip, base, half)} style={fill(i % 2 ? 'pine2' : 'pine')} />
              <polygon points={`0,${tip} ${half * 0.62},${tip + (base - tip) * 0.6} ${half},${base} 0,${base}`} style={{ fill: 'rgba(6,24,30,.2)' }} />
              <polygon points={`0,${tip} ${-half * 0.55},${tip + (base - tip) * 0.55} ${-half * 0.8},${base - 2} ${-half * 0.3},${base - 6}`} style={{ fill: 'rgba(255,255,230,.10)' }} />
              {ws.snow > 0.25 && <polygon points={`0,${tip} ${-half * 0.34},${tip + (base - tip) * 0.34} ${-half * 0.12},${tip + (base - tip) * 0.3} 0,${tip + (base - tip) * 0.4} ${half * 0.14},${tip + (base - tip) * 0.3} ${half * 0.34},${tip + (base - tip) * 0.34}`} style={{ fill: 'var(--w-snow)', opacity: 0.9 }} />}
            </g>
          ))}
        </g>
      </g>
    )
  }
  const orchard = kind === 'orchard'
  const sc = orchard ? 0.55 : 1
  return (
    <g transform={`translate(${px} ${py}) scale(${k})`}>
      <ellipse cx={22 * sc} cy="4" rx={34 * sc} ry={10 * sc} style={{ fill: 'var(--w-shadow)' }} />
      <path d={orchard ? 'M-3 0 C-2.5 -8 -2 -14 -1.4 -22 L1.4 -22 C2 -14 2.5 -8 3 0Z' : 'M-6 0 C-5 -14 -3.6 -28 -2.6 -42 L2.6 -42 C3.6 -28 5 -14 6 0Z'} style={fill('bare')} />
      <g className={swayCls} style={sway}>
        {winter && !orchard ? <Branches snow={ws.snow} winter /> : (
          <g transform={orchard ? 'translate(0 8) scale(.55)' : undefined}>
            {CANOPY.base.map(([a, b, r], i) => <circle key={`b${i}`} cx={a} cy={b} r={r} style={fill(orchard ? 'orchard' : 'leaf2')} />)}
            {CANOPY.mid.map(([a, b, r], i) => <circle key={`m${i}`} cx={a} cy={b} r={r} style={fill(orchard ? 'orchard' : 'leaf')} />)}
            {!orchard && CANOPY.hi.map(([a, b, r], i) => <circle key={`h${i}`} cx={a} cy={b} r={r} style={fill('leaf3')} />)}
            {CANOPY.dark.map(([a, b, r], i) => <circle key={`d${i}`} cx={a} cy={b} r={r} style={{ fill: 'rgba(8,28,20,.16)' }} />)}
            {ws.snow > 0.25 && orchard && <circle cx="0" cy="-70" r="34" style={{ ...fill('snow'), opacity: 0.5 }} />}
          </g>
        )}
      </g>
    </g>
  )
}

// A rounded shrub: grouped masses, lit on top, shaded underneath, with a
// few blooms in season
export function Shrub({ x, y, s = 1, bloom = false, tone = 'shrub' }) {
  const { p, s: cs } = useCam()
  const ws = useWorldState()
  const [px, py] = p(x, y, 0)
  return (
    <g transform={`translate(${px} ${py}) scale(${s * cs})`}>
      <ellipse cx="9" cy="2" rx="20" ry="5.5" style={{ fill: 'var(--w-shadow)' }} />
      <circle cx="-10" cy="-9" r="10" style={fill('shrub2')} />
      <circle cx="10" cy="-9" r="10" style={fill('shrub2')} />
      <circle cx="0" cy="-14" r="12" style={fill(tone)} />
      <circle cx="-5" cy="-18" r="6" style={fill('leaf3')} />
      <circle cx="7" cy="-12" r="5" style={{ fill: 'rgba(8,28,20,.14)' }} />
      {bloom && [[-9, -10], [3, -20], [10, -8], [-2, -7]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="2.3" style={fill('bloom')} />)}
      {ws.snow > 0.3 && <ellipse cx="-1" cy="-24" rx="9" ry="3" style={fill('snow')} />}
    </g>
  )
}

// A few stones set along an edge: small, grey, lit on top
function Stones({ x0, y0, x1, y1, n }) {
  const { p, s } = useCam()
  const out = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, [px, py] = p(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0)
    const r = (3.6 + 2.2 * hash(i * 7 + x0)) * s
    out.push(<g key={i}><ellipse cx={px} cy={py} rx={r * 1.25} ry={r * 0.78} style={{ fill: '#9c9a92' }} /><ellipse cx={px - r * 0.2} cy={py - r * 0.25} rx={r * 0.85} ry={r * 0.45} style={{ fill: '#c6c3b8' }} /></g>)
  }
  return <g>{out}</g>
}

// A garden bed: mulch with stone edging, leafy clumps and flowers in season
export function Bed({ x, y, w, d, flowers = ['pink', 'purple'], stones = true, season = 'summer' }) {
  const { p, s, detail } = useCam()
  const ws = useWorldState()
  const bloomy = season === 'spring' || season === 'summer' || season === 'fall'
  const n = Math.max(2, Math.round(w * 1.6))
  const clumps = []
  for (let i = 0; i < n; i++) {
    const [px, py] = p(x + 0.3 + (w - 0.6) * ((i + 0.5) / n), y + d * (0.4 + 0.25 * (i % 2)), 0)
    const col = FLOWER[flowers[i % flowers.length]]
    clumps.push(
      <g key={i} transform={`translate(${px} ${py}) scale(${s})`}>
        <ellipse cx="0" cy="-5" rx="9" ry="6" style={fill('shrub2')} />
        <ellipse cx="-3" cy="-8" rx="6" ry="5" style={fill('shrub')} />
        {bloomy && [[-5, -12], [1, -15], [6, -11], [-1, -9], [4, -7]].map(([a, b], j) => <circle key={j} cx={a} cy={b} r={2.6} style={{ fill: col }} />)}
        {ws.snow > 0.3 && <ellipse cx="0" cy="-11" rx="7" ry="2.4" style={fill('snow')} />}
      </g>
    )
  }
  return (
    <g>
      <Poly p={[[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]]} f="bed" />
      {detail !== 'far' && stones && <Stones x0={x} y0={y + d} x1={x + w} y1={y + d} n={Math.round(w * 2.2)} />}
      {clumps}
    </g>
  )
}

// A natural hedge along a lot line: a clipped body with a bumpy, lit top
export function Hedge({ x0, y0, x1, y1 }) {
  const { p, s, detail } = useCam()
  const along = Math.abs(x1 - x0) > Math.abs(y1 - y0)
  const x = Math.min(x0, x1), y = Math.min(y0, y1)
  const w = along ? Math.abs(x1 - x0) : 0.7, d = along ? 0.7 : Math.abs(y1 - y0)
  const bx = along ? x : x - 0.35
  const bumps = []
  if (detail !== 'far') {
    const n = Math.round((along ? w : d) * 1.7)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const [px, py] = p(along ? bx + w * t : bx + w / 2, along ? y + d / 2 : y + d * t, 26)
      bumps.push(<circle key={i} cx={px} cy={py - 2 * s} r={(6.5 + 2 * hash(i + x0 * 3)) * s} style={fill(i % 2 ? 'leaf3' : 'shrub')} />)
    }
  }
  return (
    <g>
      <CastShadow x={bx} y={y} w={w} d={d} h={26} />
      <Box x={bx} y={y} w={w} d={d} h={24} top="leaf3" left="shrub" right="shrub2" />
      {bumps}
    </g>
  )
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
  const g1 = 17, g2 = 80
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
      {decor.lights && null}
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
export function Lamp({ x, y, z, r = 46 }) {
  const { p, s } = useCam()
  const [px, py] = p(x, y, z)
  return (
    <g>
      <circle cx={px} cy={py} r={r * s} style={{ fill: 'url(#w-glow)', opacity: 'var(--w-glow)' }} className="w-glowdisc" />
      <g transform={`translate(${px} ${py}) scale(${s})`}>
        <path d="M-3 -8 h6 l1.5 3 v7 q0 2 -4.5 2 q-4.5 0 -4.5 -2 v-7z" style={fill('lampbody')} />
        <rect x="-2.4" y="-4.4" width="4.8" height="7" rx="1" style={{ fill: 'var(--w-lamp)', opacity: 'calc(0.4 + var(--w-glow) * 0.6)' }} />
      </g>
    </g>
  )
}

// The front porch: a deck, a hip roof on four columns with stone bases, a
// framed door with a lantern, balusters, steps. It is built so the door
// and the deck stay in view: the roof is open beneath and its eave is high.
export function Porch({ p: pc, house, door = 12, decor = {} }) {
  const { p, s, detail } = useCam()
  const { x, w, depth, deck } = pc
  const wall = house.y + house.d
  const y1 = wall + depth, x1 = x + w
  const colH = 62
  const dx = door
  const balusters = []
  if (detail !== 'far') {
    const run = (xa, xb) => { for (let u = xa + 0.15; u < xb - 0.05; u += 0.28) balusters.push(<Poly key={`${xa}-${u}`} p={[[u, y1 - 0.12, deck], [u + 0.07, y1 - 0.12, deck], [u + 0.07, y1 - 0.12, deck + 20], [u, y1 - 0.12, deck + 20]]} f="trim" />) }
    run(x + 0.3, dx - 1.0); run(dx + 1.0, x1 - 0.3)
  }
  return (
    <Look name={house.look || 'home'}>
      <CastShadow x={x} y={wall} w={w} d={depth} h={deck + 34} />
      <Box x={x} y={wall} w={w} d={depth} h={deck} top="wood" left="wood2" right="wood2" />
      {[0.2, 0.4, 0.6, 0.8].map(t => <Ln key={t} a={[x, wall + depth * t, deck]} b={[x1, wall + depth * t, deck]} color="rgba(40,24,12,.2)" />)}
      {/* the door: trim frame, panel door with a glazed top, knob, mat */}
      <Poly p={[[dx - 0.66, wall, deck], [dx + 0.66, wall, deck], [dx + 0.66, wall, deck + 58], [dx - 0.66, wall, deck + 58]]} f="trim" />
      <Poly p={[[dx - 0.52, wall, deck], [dx + 0.52, wall, deck], [dx + 0.52, wall, deck + 54], [dx - 0.52, wall, deck + 54]]} f="door" />
      <Poly p={[[dx - 0.36, wall, deck + 31], [dx + 0.36, wall, deck + 31], [dx + 0.36, wall, deck + 50], [dx - 0.36, wall, deck + 50]]} f="glass" />
      {[-0.12, 0.12].map(o => <Poly key={o} p={[[dx + o - 0.01, wall, deck + 31], [dx + o + 0.01, wall, deck + 31], [dx + o + 0.01, wall, deck + 50], [dx + o - 0.01, wall, deck + 50]]} f="door" />)}
      <Poly p={[[dx - 0.36, wall, deck + 6], [dx + 0.36, wall, deck + 6], [dx + 0.36, wall, deck + 26], [dx - 0.36, wall, deck + 26]]} f="door-r" opacity={0.55} />
      {(() => { const [kx, ky] = p(dx + 0.38, wall, deck + 28); return <circle cx={kx} cy={ky} r={2.1 * s} style={{ fill: '#262a33' }} /> })()}
      <Poly p={[[dx - 0.6, wall + 0.2, deck], [dx + 0.6, wall + 0.2, deck], [dx + 0.6, wall + 0.75, deck], [dx - 0.6, wall + 0.75, deck]]} f="mat" />
      {decor.wreath && <WreathAt x={dx} y={wall} z={deck + 38} />}
      <Lamp x={dx + 1.1} y={wall} z={deck + 46} r={50} />
      {/* the hip roof, then columns on stone bases at the front corners */}
      <HipRoof x={x} w={w} y0={wall} y1={y1} ze={deck + colH + 2} rise={10} over={0.35} />
      {[x + 0.22, x1 - 0.22].map(cx => (
        <g key={cx}>
          <Box x={cx - 0.22} y={y1 - 0.4} w={0.44} d={0.44} h={18} z={deck} top="stone" left="stone" right="stone-r" />
          <Box x={cx - 0.16} y={y1 - 0.34} w={0.32} d={0.32} h={colH - 18} z={deck + 18} top="trim" left="trim" right="trim-r" />
        </g>
      ))}
      {/* railing: top rail, bottom rail, balusters, with the opening at the steps */}
      {[[x + 0.3, dx - 1.0], [dx + 1.0, x1 - 0.3]].map(([a, b], i) => (
        <g key={i}>
          <Poly p={[[a, y1 - 0.12, deck + 19], [b, y1 - 0.12, deck + 19], [b, y1 - 0.12, deck + 22], [a, y1 - 0.12, deck + 22]]} f="trim" />
          <Poly p={[[a, y1 - 0.12, deck + 3], [b, y1 - 0.12, deck + 3], [b, y1 - 0.12, deck + 5.5], [a, y1 - 0.12, deck + 5.5]]} f="trim" />
        </g>
      ))}
      {balusters}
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
  const n = Math.round(w * 2.6)
  const dots = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, [px, py] = p(x - 0.2 + (w + 0.4) * t, y, z - Math.sin(Math.PI * t) * 5)
    dots.push(<circle key={i} cx={px} cy={py + 2 * s} r={2.6 * s} className="w-bulb" style={{ fill: ['#ffd36a', '#ffb457', '#ffe39a'][i % 3], animationDelay: `${-(i % 4) * 0.6}s` }} />)
  }
  return <g>{dots}</g>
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

// A pickup parked with its nose toward the street: a bed, a crew cab with a
// slanted windshield, a hood, a grille and bumper toward the viewer's left,
// wheels with wheel arches on the long side toward the right.
export function Vehicle({ x, y }) {
  const { p, s } = useCam()
  const W = 1.55, L = 3.7
  const bedD = 1.0, cabD = 1.45, hoodD = L - bedD - cabD
  const cabY = y + bedD, hoodY = cabY + cabD, fy = y + L
  const wheel = wy => {
    const [wx, wyy] = p(x + W, wy, 10)
    return (
      <g key={wy}>
        <ellipse cx={wx} cy={wyy} rx={10.5 * s} ry={10.5 * s} style={{ fill: 'rgba(8,12,20,.5)' }} />
        <ellipse cx={wx} cy={wyy + 1 * s} rx={8.6 * s} ry={8.6 * s} style={fill('tire')} />
        <circle cx={wx} cy={wyy + 1 * s} r={4 * s} style={{ fill: '#b9c0ca' }} />
        <circle cx={wx} cy={wyy + 1 * s} r={2 * s} style={{ fill: '#6d7580' }} />
      </g>
    )
  }
  return (
    <g>
      <CastShadow x={x} y={y} w={W} d={L} h={56} />
      <Box x={x} y={y} w={W} d={bedD} h={24} z={9} top="car2-top" left="car" right="car-r" />
      <Box x={x + 0.1} y={y + 0.08} w={W - 0.2} d={bedD - 0.18} h={3} z={24} top="car2" left="car2" right="car2-r" />
      <Box x={x} y={cabY} w={W} d={cabD - 0.4} h={40} z={9} top="car-top" left="car" right="car-r" />
      <Box x={x} y={hoodY - 0.4} w={W} d={hoodD + 0.4} h={25} z={9} top="car-top" left="car" right="car-r" />
      {/* the slanted windshield and the side windows */}
      <Poly p={[[x + 0.1, hoodY - 0.4, 34], [x + W - 0.1, hoodY - 0.4, 34], [x + W - 0.1, hoodY - 0.4 - 0.45, 47], [x + 0.1, hoodY - 0.4 - 0.45, 47]]} f="glass" />
      <Poly p={[[x + W, cabY + 0.14, 35], [x + W, hoodY - 0.55, 35], [x + W, hoodY - 0.55 - 0.1, 46], [x + W, cabY + 0.14, 46]]} f="glass" />
      <Poly p={[[x + W, cabY + 0.14, 24], [x + W, hoodY - 0.5, 24], [x + W, hoodY - 0.5, 26.5], [x + W, cabY + 0.14, 26.5]]} f="car-r" opacity={0.6} />
      {/* bumper, grille, headlights, plate */}
      <Poly p={[[x - 0.05, fy, 9], [x + W + 0.05, fy, 9], [x + W + 0.05, fy, 16], [x - 0.05, fy, 16]]} f="chrome" />
      <Poly p={[[x + 0.3, fy, 18], [x + W - 0.3, fy, 18], [x + W - 0.3, fy, 27], [x + 0.3, fy, 27]]} f="tire" />
      {[0.5, 0.7].map(o => <Ln key={o} a={[x + 0.3 + (W - 0.6) * o, fy, 18]} b={[x + 0.3 + (W - 0.6) * o, fy, 27]} color="rgba(180,190,205,.5)" />)}
      {[x + 0.08, x + W - 0.3].map((lx, i) => <Poly key={i} p={[[lx, fy, 19], [lx + 0.22, fy, 19], [lx + 0.22, fy, 25], [lx, fy, 25]]} f="headlight" />)}
      {wheel(y + 0.7)}{wheel(y + L - 0.85)}
    </g>
  )
}

// A car driving past on the street: it goes by every so often and rests
// out of sight in between (plain CSS; `period` is the whole cycle).
export function DrivingCar({ y, x0, x1, delay = 0, period = 70, tone = 'car2', epoch = 0 }) {
  const { p, s } = useCam()
  const [ax, ay] = p(x0, y, 0), [bx, by] = p(x1, y, 0), [ox, oy] = p(0, 0, 0)
  const body = tone, bodyR = `${tone}-r`, top = `${tone}-top`
  const wheels = [0.6, 2.35].map(wx => { const [cx, cy] = p(wx + 0.25, 1.5, 7); return <ellipse key={wx} cx={cx} cy={cy} rx={7.5 * s} ry={7.5 * s} style={fill('tire')} /> })
  return (
    <g className="w-drive" style={{ '--dx': `${bx - ax}px`, '--dy': `${by - ay}px`, animationDuration: `${period}s`, animationDelay: `${-((epoch + delay) % period)}s` }}>
      <g transform={`translate(${ax - ox} ${ay - oy})`}>
        <Poly p={[[0, 0, 0], [4.6, 0, 0], [4.6, 1.5, 0], [0, 1.5, 0]]} f="shadowfill" />
        <Box x={0} y={0} w={3.0} d={1.5} h={14} z={7} top={top} left={body} right={bodyR} />
        <Box x={0.7} y={0.12} w={1.5} d={1.26} h={12} z={21} top={top} left="glass" right="glass" />
        {wheels}
      </g>
    </g>
  )
}

// A mailbox on a wooden post, with its flag up
export function Mailbox({ x, y }) {
  const { p, s } = useCam()
  const [px, py] = p(x, y, 0)
  return (
    <g transform={`translate(${px} ${py}) scale(${s})`}>
      <ellipse cx="7" cy="1" rx="8" ry="2.8" style={{ fill: 'var(--w-shadow)' }} />
      <rect x="-2" y="-28" width="4" height="28" style={fill('wood2')} />
      <rect x="-10" y="-40" width="20" height="13" rx="6" style={fill('mail')} />
      <rect x="-10" y="-40" width="20" height="4.5" rx="2.2" style={{ fill: 'rgba(255,255,255,.28)' }} />
      <rect x="-9" y="-30" width="18" height="2.4" style={{ fill: 'rgba(0,0,0,.18)' }} />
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
