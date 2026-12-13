import { iso, ORIGIN, Poly, Ln, Box, Siding, Board, GableRoof, ShedRoof, CastShadow, Shadow, Win, Look, fill } from './iso'

// ── Reusable assets ───────────────────────────────────────────────────
// Each one is drawn from its grid position and takes only what makes it
// different (size, kind, seed, look). Colors are palette variables (--w-…);
// a building's own colors come from its "look" (property.js).

const hash = n => { let t = (n * 2654435761) >>> 0; t ^= t >>> 15; return (t % 1000) / 1000 }

// ── Trees ──
// 'pine' (evergreen, faceted), 'round' (leaf in summer, bare in winter),
// 'orchard' (small, blossom or fruit colored). `s` scales; `seed` varies
// the sway so a row of trees never moves in unison.
export function Tree({ x, y, kind = 'round', s = 1, seed = 1, winter = false, still = false }) {
  const [px, py] = iso(x, y, 0)
  const sway = { animationDelay: `${-hash(seed) * 6}s`, animationDuration: `${5 + hash(seed + 7) * 3}s` }
  const swayCls = still ? '' : 'w-sway'
  if (kind === 'pine') {
    return (
      <g transform={`translate(${px} ${py}) scale(${s})`}>
        <ellipse cx="14" cy="3" rx="22" ry="7" style={{ fill: 'var(--w-shadow)' }} />
        <rect x="-3" y="-16" width="6" height="16" style={fill('bare')} />
        <g className={swayCls} style={sway}>
          {[[-86, -50, 17], [-70, -32, 23], [-52, -14, 29], [-34, 2, 35]].map(([tip, base, half], i) => (
            <g key={i}>
              <polygon points={`0,${tip} ${-half},${base} ${half},${base}`} style={fill('leaf2')} />
              <polygon points={`0,${tip} 0,${base} ${half},${base}`} style={{ fill: 'rgba(8,24,24,.22)' }} />
              <polygon points={`0,${tip} ${-half},${base} ${-half * 0.4},${base}`} style={{ fill: 'rgba(255,255,255,.07)' }} />
            </g>
          ))}
          {winter && <polygon points="0,-86 -8,-66 8,-66" style={fill('snow')} />}
        </g>
      </g>
    )
  }
  const orchard = kind === 'orchard'
  const r = orchard ? 15 : 25
  const th = orchard ? 14 : 28
  const canopy = orchard ? 'orchard' : 'leaf'
  return (
    <g transform={`translate(${px} ${py}) scale(${s})`}>
      <ellipse cx={r * 0.55} cy="3" rx={r * 1.05} ry={r * 0.36} style={{ fill: 'var(--w-shadow)' }} />
      <polygon points={`${orchard ? -2.4 : -4},0 ${orchard ? 2.4 : 4},0 ${orchard ? 1.6 : 2.6},${-th} ${orchard ? -1.6 : -2.6},${-th}`} style={fill('bare')} />
      <g className={swayCls} style={sway}>
        {winter && !orchard ? (
          <g style={{ stroke: 'var(--w-bare)', strokeWidth: 3, strokeLinecap: 'round', fill: 'none' }}>
            <path d={`M0 ${-th} L-15 ${-th - 28} M0 ${-th} L2 ${-th - 38} M0 ${-th} L16 ${-th - 24} M-9 ${-th - 16} L-22 ${-th - 24} M10 ${-th - 18} L22 ${-th - 30}`} />
          </g>
        ) : (
          <>
            <circle cx={-r * 0.5} cy={-th - r * 0.3} r={r * 0.74} style={fill(orchard ? canopy : 'leaf2')} />
            <circle cx={r * 0.52} cy={-th - r * 0.28} r={r * 0.72} style={fill(orchard ? canopy : 'leaf2')} />
            <circle cx="0" cy={-th - r * 0.82} r={r * 0.86} style={fill(canopy)} />
            {!orchard && <circle cx={-r * 0.2} cy={-th - r * 1.0} r={r * 0.5} style={fill('leaf3')} />}
            {!orchard && <path d={`M${r * 0.25} ${-th - r * 0.2} q${r * 0.55} -${r * 0.1} ${r * 0.72} ${-r * 0.55} q-${r * 0.1} ${r * 0.7} -${r * 0.72} ${r * 0.55}z`} style={{ fill: 'rgba(8,24,24,.13)' }} />}
          </>
        )}
        {winter && orchard && <circle cx="0" cy={-th - r * 0.8} r={r * 0.86} style={{ ...fill('snow'), opacity: 0.5 }} />}
      </g>
    </g>
  )
}

// A low shrub: two or three rounded masses, lighter on top
export function Shrub({ x, y, s = 1, bloom = false }) {
  const [px, py] = iso(x, y, 0)
  return (
    <g transform={`translate(${px} ${py}) scale(${s})`}>
      <ellipse cx="7" cy="2" rx="17" ry="5" style={{ fill: 'var(--w-shadow)' }} />
      <circle cx="-7" cy="-8" r="9" style={fill('shrub2')} />
      <circle cx="8" cy="-8" r="9" style={fill('shrub2')} />
      <circle cx="0" cy="-12" r="10" style={fill('shrub')} />
      <circle cx="-3" cy="-15" r="5" style={{ ...fill('leaf3'), opacity: 0.55 }} />
      {bloom && [[-8, -9], [3, -16], [9, -7]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="2.2" style={fill('bloom')} />)}
    </g>
  )
}

// A garden bed along the front of a house, with a few flowers in season
export function Bed({ x, y, w, d, season }) {
  const dots = []
  const n = Math.round(w * 3)
  for (let i = 0; i < n; i++) { const [px, py] = iso(x + 0.2 + (w - 0.4) * ((i + 0.5) / n), y + d * (0.35 + 0.3 * (i % 2)), 0); dots.push(<circle key={i} cx={px} cy={py - 3} r="2.4" style={fill(season === 'winter' ? 'leaf2' : 'bloom')} />) }
  return (
    <g>
      <Poly p={[[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]]} f="bed" />
      {dots}
    </g>
  )
}

// A low clipped hedge along a lot line
export function Hedge({ x0, y0, x1, y1 }) {
  const along = Math.abs(x1 - x0) > Math.abs(y1 - y0)
  const x = Math.min(x0, x1), y = Math.min(y0, y1)
  const w = along ? Math.abs(x1 - x0) : 0.55, d = along ? 0.55 : Math.abs(y1 - y0)
  return <g><CastShadow x={x} y={y} w={w} d={d} h={22} /><Box x={x - (along ? 0 : 0.27)} y={y} w={w} d={d} h={22} top="leaf3" left="shrub" right="shrub2" /></g>
}

// ── Buildings ──
function Foundation({ x, y, w, d }) {
  const front = y + d
  return (
    <g>
      <Poly p={[[x, front, 0], [x + w, front, 0], [x + w, front, 7], [x, front, 7]]} f="found" />
      <Poly p={[[x + w, y, 0], [x + w, front, 0], [x + w, front, 7], [x + w, y, 7]]} f="found" opacity={0.9} />
    </g>
  )
}

// The house: a two-story body, a gable roof, corner boards, framed windows
// that glow at dusk. Placed entirely from the property config.
export function House({ h, tvWindow = true, decor = {} }) {
  const { x, y, w, d, wallH, roofRise } = h
  const front = y + d, side = x + w
  const g1 = 14, g2 = 56 // window sills: ground floor, upstairs
  return (
    <Look name={h.look || 'home'}>
      <CastShadow x={x} y={y} w={w} d={d} h={wallH + roofRise * 0.6} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <Foundation x={x} y={y} w={w} d={d} />
      <Siding axis="y" at={front} a={x} b={side} z0={7} z1={wallH} />
      <Siding axis="x" at={side} a={y} b={front} z0={7} z1={wallH} />
      {/* corner boards */}
      <Board axis="y" at={front} u={x} wid={0.22} z0={0} z1={wallH} />
      <Board axis="y" at={front} u={side - 0.22} wid={0.22} z0={0} z1={wallH} f="trim" />
      <Board axis="x" at={side} u={y} wid={0.22} z0={0} z1={wallH} f="trim-r" />
      {/* a belt of trim between the floors */}
      <Poly p={[[x, front, 49], [side, front, 49], [side, front, 52], [x, front, 52]]} f="trim" />
      <Poly p={[[side, y, 49], [side, front, 49], [side, front, 52], [side, y, 52]]} f="trim-r" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} />
      {/* chimney */}
      <Box x={side - 2.3} y={y + d * 0.3} w={0.95} d={0.95} h={roofRise + 30} z={wallH - 6} top="trim" left="brick" right="brick" />
      <Box x={side - 2.4} y={y + d * 0.3 - 0.05} w={1.15} d={1.05} h={4} z={wallH + roofRise + 22} top="trim" left="trim" right="trim-r" />
      {/* front (lower-left face): windows either side of the porch, and above */}
      <Win axis="y" at={front} a={x + 0.75} b={x + 2.05} z={g1} h={30} tv={tvWindow} />
      <Win axis="y" at={front} a={side - 1.35} b={side - 0.35} z={g1} h={30} />
      <Win axis="y" at={front} a={x + 0.75} b={x + 2.05} z={g2} h={26} />
      <Win axis="y" at={front} a={x + w / 2 - 0.6} b={x + w / 2 + 0.6} z={g2} h={26} />
      <Win axis="y" at={front} a={side - 1.35} b={side - 0.35} z={g2} h={26} />
      {/* side (lower-right face) */}
      <Win axis="x" at={side} a={y + 1} b={y + 2.3} z={g1} h={30} />
      <Win axis="x" at={side} a={front - 2.5} b={front - 1.2} z={g1} h={30} />
      <Win axis="x" at={side} a={y + d / 2 - 0.6} b={y + d / 2 + 0.6} z={g2} h={26} />
      {decor.lights && <RoofLights x={x} y={y} w={w} d={d} z={wallH} />}
    </Look>
  )
}

// A string of holiday lights along the front eave
function RoofLights({ x, y, w, d, z }) {
  const dots = []
  const n = Math.round(w * 2.2)
  for (let i = 0; i <= n; i++) {
    const [px, py] = iso(x - 0.35 + (w + 0.7) * (i / n), y + d + 0.35, z - 9)
    dots.push(<circle key={i} cx={px} cy={py + (i % 2) * 3} r="2.6" className="w-bulb" style={{ fill: ['#ffcf5a', '#ff7a6a', '#7ad0ff', '#9be58b'][i % 4], animationDelay: `${-(i % 4) * 0.6}s` }} />)
  }
  return <g>{dots}</g>
}

// The attached garage: lower than the house, with a paneled door, a row of
// small windows, trim, and a light beside it
export function Garage({ g }) {
  const { x, y, w, d, wallH, roofRise, door } = g
  const front = y + d, side = x + w
  const dx0 = x + (w - door) / 2, dx1 = dx0 + door
  const panels = []
  for (let i = 1; i < 4; i++) panels.push(<Ln key={i} a={[dx0 + 0.1, front, 13 * i]} b={[dx1 - 0.1, front, 13 * i]} color="rgba(12,24,44,.16)" w={1.2} />)
  const cols = []
  for (let i = 1; i < 4; i++) cols.push(<Ln key={i} a={[dx0 + (dx1 - dx0) * i / 4, front, 0]} b={[dx0 + (dx1 - dx0) * i / 4, front, 52]} color="rgba(12,24,44,.07)" />)
  return (
    <Look name={g.look || 'home'}>
      <CastShadow x={x} y={y} w={w} d={d} h={wallH + roofRise * 0.6} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <Foundation x={x} y={y} w={w} d={d} />
      <Siding axis="y" at={front} a={x} b={side} z0={7} z1={wallH} />
      <Siding axis="x" at={side} a={y} b={front} z0={7} z1={wallH} />
      <Board axis="y" at={front} u={x} wid={0.22} z0={0} z1={wallH} />
      <Board axis="y" at={front} u={side - 0.22} wid={0.22} z0={0} z1={wallH} />
      <Board axis="x" at={side} u={y} wid={0.22} z0={0} z1={wallH} f="trim-r" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} />
      {/* door: trim frame, then the paneled door itself */}
      <Poly p={[[dx0 - 0.14, front, 0], [dx1 + 0.14, front, 0], [dx1 + 0.14, front, 56], [dx0 - 0.14, front, 56]]} f="trim" />
      <Poly p={[[dx0, front, 0], [dx1, front, 0], [dx1, front, 52], [dx0, front, 52]]} f="wall-l" />
      <Poly p={[[dx0, front, 0], [dx1, front, 0], [dx1, front, 52], [dx0, front, 52]]} f="glint" opacity={0.12} />
      {panels}{cols}
      {/* a row of small panes across the top panel */}
      {[0, 1, 2, 3].map(i => { const a = dx0 + 0.18 + i * ((dx1 - dx0 - 0.2) / 4); return <Poly key={i} p={[[a, front, 40], [a + 0.6, front, 40], [a + 0.6, front, 47], [a, front, 47]]} f="glass" /> })}
      <Lamp x={dx1 + 0.55} y={front} z={64} r={40} />
    </Look>
  )
}

// A wall lamp: a small fixture and a glow that comes on with the dark
export function Lamp({ x, y, z, r = 46 }) {
  const [px, py] = iso(x, y, z)
  return (
    <g>
      <circle cx={px} cy={py} r={r} style={{ fill: 'url(#w-glow)', opacity: 'var(--w-glow)' }} className="w-glowdisc" />
      <rect x={px - 3} y={py - 5} width="6" height="9" rx="2" style={fill('trim')} />
      <rect x={px - 2} y={py - 3} width="4" height="5" rx="1" style={{ fill: 'var(--w-lamp)', opacity: 'calc(0.35 + var(--w-glow) * 0.65)' }} />
    </g>
  )
}

// The front porch: a low deck, a roof on two posts, a framed door with a
// lamp, a rail, steps. The family's belongings sit here (see props.jsx).
export function Porch({ p, house, decor = {} }) {
  const { x, w, depth, deck } = p
  const wall = house.y + house.d
  const y0 = wall, y1 = wall + depth
  const doorX = x + w / 2
  return (
    <Look name={house.look || 'home'}>
      <CastShadow x={x} y={y0} w={w} d={depth} h={deck + 40} />
      <Box x={x} y={y0} w={w} d={depth} h={deck} top="wood" left="wood2" right="wood2" />
      {/* deck boards */}
      {[0.25, 0.5, 0.75].map(t => <Ln key={t} a={[x, y0 + depth * t, deck]} b={[x + w, y0 + depth * t, deck]} color="rgba(40,24,12,.18)" />)}
      {/* door */}
      <Poly p={[[doorX - 0.62, wall, deck], [doorX + 0.62, wall, deck], [doorX + 0.62, wall, deck + 58], [doorX - 0.62, wall, deck + 58]]} f="trim" />
      <Poly p={[[doorX - 0.5, wall, deck], [doorX + 0.5, wall, deck], [doorX + 0.5, wall, deck + 54], [doorX - 0.5, wall, deck + 54]]} f="door" />
      <Poly p={[[doorX - 0.34, wall, deck + 30], [doorX + 0.34, wall, deck + 30], [doorX + 0.34, wall, deck + 48], [doorX - 0.34, wall, deck + 48]]} f="glass" />
      <Poly p={[[doorX - 0.34, wall, deck + 6], [doorX + 0.34, wall, deck + 6], [doorX + 0.34, wall, deck + 24], [doorX - 0.34, wall, deck + 24]]} f="door-r" opacity={0.7} />
      {(() => { const [kx, ky] = iso(doorX + 0.36, wall, deck + 26); return <circle cx={kx} cy={ky} r="1.8" style={{ fill: '#d8c27a' }} /> })()}
      {decor.wreath && <WreathAt x={doorX} y={wall} z={deck + 40} />}
      <Lamp x={doorX + 1.2} y={wall} z={deck + 52} r={56} />
      {/* porch roof on two posts */}
      <Box x={x - 0.05} y={y1 - 0.3} w={0.26} d={0.26} h={86} z={deck} top="trim" left="trim" right="trim-r" />
      <Box x={x + w - 0.21} y={y1 - 0.3} w={0.26} d={0.26} h={86} z={deck} top="trim" left="trim" right="trim-r" />
      <ShedRoof x={x} w={w} y0={wall} y1={y1} zHigh={deck + 92} zLow={deck + 86} />
      {/* rail */}
      <Poly p={[[x, y1 - 0.1, deck + 18], [x + w * 0.36, y1 - 0.1, deck + 18], [x + w * 0.36, y1 - 0.1, deck + 21], [x, y1 - 0.1, deck + 21]]} f="trim" />
      <Poly p={[[x + w * 0.64, y1 - 0.1, deck + 18], [x + w, y1 - 0.1, deck + 18], [x + w, y1 - 0.1, deck + 21], [x + w * 0.64, y1 - 0.1, deck + 21]]} f="trim" />
      {/* steps */}
      <Box x={doorX - 0.75} y={y1} w={1.5} d={0.5} h={deck * 0.58} top="wood" left="wood2" right="wood2" />
      <Box x={doorX - 0.75} y={y1 + 0.5} w={1.5} d={0.5} h={deck * 0.24} top="wood" left="wood2" right="wood2" />
    </Look>
  )
}

function WreathAt({ x, y, z }) {
  const [px, py] = iso(x, y, z)
  return (
    <g>
      <circle cx={px} cy={py} r="9" style={{ fill: 'none', stroke: 'var(--w-leaf2)', strokeWidth: 5 }} />
      <circle cx={px + 4} cy={py + 6} r="2.4" style={{ fill: '#c43b3b' }} />
    </g>
  )
}

// A pickup parked with its nose toward the street (+y): a long side with
// wheels toward the lower right, a grille and headlights toward the lower left.
export function Vehicle({ x, y }) {
  const W = 1.5, L = 3.5
  const cabY = y + 1.0, cabD = 1.3, hoodY = cabY + cabD
  const fy = y + L
  return (
    <g>
      <CastShadow x={x} y={y} w={W} d={L} h={50} />
      {/* bed, cab and hood */}
      <Box x={x} y={y} w={W} d={1.0} h={22} z={9} top="car2-top" left="car" right="car-r" />
      <Box x={x + 0.1} y={y + 0.08} w={W - 0.2} d={0.88} h={3} z={22} top="car2" left="car2" right="car2-r" />
      <Box x={x} y={cabY} w={W} d={cabD} h={38} z={9} top="car-top" left="car" right="car-r" />
      <Box x={x} y={hoodY} w={W} d={L - 1.0 - cabD} h={24} z={9} top="car-top" left="car" right="car-r" />
      {/* glass: side windows, windshield */}
      <Poly p={[[x + W, cabY + 0.12, 32], [x + W, cabY + cabD - 0.1, 32], [x + W, cabY + cabD - 0.1, 43], [x + W, cabY + 0.12, 43]]} f="glass" />
      <Poly p={[[x + 0.1, hoodY, 32], [x + W - 0.1, hoodY, 32], [x + W - 0.1, hoodY, 43], [x + 0.1, hoodY, 43]]} f="glass" />
      {/* bumper, grille, headlights */}
      <Poly p={[[x - 0.04, fy, 9], [x + W + 0.04, fy, 9], [x + W + 0.04, fy, 15], [x - 0.04, fy, 15]]} f="car2" />
      <Poly p={[[x + 0.35, fy, 17], [x + W - 0.35, fy, 17], [x + W - 0.35, fy, 24], [x + 0.35, fy, 24]]} f="car2-r" />
      {[x + 0.1, x + W - 0.34].map((lx, i) => <Poly key={i} p={[[lx, fy, 18], [lx + 0.24, fy, 18], [lx + 0.24, fy, 23], [lx, fy, 23]]} f="lamp" opacity={0.5} />)}
      {/* wheels on the side we see */}
      {[y + 0.65, y + L - 0.75].map((wy, i) => {
        const [wx, wyy] = iso(x + W, wy, 10)
        return <g key={i}><ellipse cx={wx} cy={wyy} rx="9.5" ry="9.5" style={fill('tire')} /><circle cx={wx} cy={wyy} r="3.6" style={{ fill: '#aeb6c0' }} /></g>
      })}
    </g>
  )
}

// A car driving past on the street: it goes by every so often and rests
// out of sight in between (plain CSS; `period` is the whole cycle).
export function DrivingCar({ y, x0, x1, delay = 0, period = 70, tone = 'car2', epoch = 0, flip = false }) {
  const [ax, ay] = iso(x0, y, 0), [bx, by] = iso(x1, y, 0)
  const body = tone, bodyR = `${tone}-r`, top = `${tone}-top`
  return (
    <g className="w-drive" style={{ '--dx': `${bx - ax}px`, '--dy': `${by - ay}px`, animationDuration: `${period}s`, animationDelay: `${-((epoch + delay) % period)}s` }}>
      <g transform={`translate(${ax - ORIGIN[0]} ${ay - ORIGIN[1]})`}>
        <Poly p={[[0, 0, 0], [3.4, 0, 0], [4.8, 0, 0], [4.8, 1.5, 0], [0, 1.5, 0]]} f="shadowfill" />
        <Box x={0} y={0} w={3.0} d={1.5} h={15} z={7} top={top} left={body} right={bodyR} />
        <Box x={0.7} y={0.1} w={1.5} d={1.3} h={13} z={22} top={top} left="glass" right="glass" />
        {[[0.55, 0], [2.35, 0]].map(([wx], i) => { const [cx, cy] = iso(wx + 0.3, 1.5, 8); return <g key={i}><ellipse cx={cx - ORIGIN[0] + ORIGIN[0]} cy={cy} rx="7.5" ry="7.5" style={fill('tire')} /></g> })}
      </g>
    </g>
  )
}

export function Mailbox({ x, y }) {
  const [px, py] = iso(x, y, 0)
  return (
    <g transform={`translate(${px} ${py})`}>
      <ellipse cx="6" cy="1" rx="7" ry="2.6" style={{ fill: 'var(--w-shadow)' }} />
      <rect x="-1.5" y="-26" width="3" height="26" style={fill('wood2')} />
      <rect x="-9" y="-38" width="18" height="12" rx="5" style={fill('trim-r')} />
      <rect x="-9" y="-38" width="18" height="4" rx="2" style={{ fill: 'rgba(255,255,255,.22)' }} />
      <rect x="7" y="-45" width="3" height="10" style={fill('car')} />
    </g>
  )
}

// A neighbor's house: the same drawing as ours, smaller and plainer, in
// its own colors (property.js gives each its look)
export function Neighbor({ n }) {
  const { x, y, w, d, wallH = 66, roofRise = 36 } = n
  const front = y + d, side = x + w
  const doorX = x + w / 2
  return (
    <Look name={n.look || 'tan'}>
      <CastShadow x={x} y={y} w={w} d={d} h={wallH + roofRise * 0.6} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <Foundation x={x} y={y} w={w} d={d} />
      <Siding axis="y" at={front} a={x} b={side} z0={7} z1={wallH} />
      <Siding axis="x" at={side} a={y} b={front} z0={7} z1={wallH} />
      <Board axis="y" at={front} u={x} wid={0.2} z0={0} z1={wallH} />
      <Board axis="y" at={front} u={side - 0.2} wid={0.2} z0={0} z1={wallH} />
      <Board axis="x" at={side} u={y} wid={0.2} z0={0} z1={wallH} f="trim-r" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} />
      <Box x={side - 1.7} y={y + d * 0.3} w={0.8} d={0.8} h={roofRise + 22} z={wallH - 4} top="trim" left="brick" right="brick" />
      <Win axis="y" at={front} a={x + 0.6} b={x + 1.8} z={20} h={28} />
      <Win axis="y" at={front} a={side - 1.8} b={side - 0.6} z={20} h={28} />
      <Poly p={[[doorX - 0.45, front, 0], [doorX + 0.45, front, 0], [doorX + 0.45, front, 44], [doorX - 0.45, front, 44]]} f="trim" />
      <Poly p={[[doorX - 0.34, front, 0], [doorX + 0.34, front, 0], [doorX + 0.34, front, 41], [doorX - 0.34, front, 41]]} f="door" />
      <Box x={doorX - 0.7} y={front} w={1.4} d={0.5} h={5} top="drive" left="drive" right="drive2" />
      <Win axis="x" at={side} a={y + 1} b={y + 2.2} z={20} h={28} />
    </Look>
  )
}

// A picket fence run (drawn only where a lot needs one)
export function Fence({ x0, y0, x1, y1, n = 8 }) {
  const posts = []
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const [px, py] = iso(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 0)
    posts.push(<rect key={i} x={px - 2} y={py - 22} width="4" height="22" style={fill('fence')} />)
  }
  const a = iso(x0, y0, 15), b = iso(x1, y1, 15), c = iso(x0, y0, 6), d = iso(x1, y1, 6)
  return (
    <g>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} style={{ stroke: 'var(--w-fence)', strokeWidth: 3 }} />
      <line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} style={{ stroke: 'var(--w-fence)', strokeWidth: 3 }} />
      {posts}
    </g>
  )
}
