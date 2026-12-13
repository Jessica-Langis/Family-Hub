import { iso, Poly, Box, GableRoof, ShedRoof, Shadow, Win, fill } from './iso'

// ── Reusable assets ───────────────────────────────────────────────────
// Each one is drawn from its grid position and takes only what makes it
// different (size, kind, seed). Colors are palette variables (--w-…).

const hash = n => { let t = (n * 2654435761) >>> 0; t ^= t >>> 15; return (t % 1000) / 1000 }

// A tree: 'pine' (evergreen), 'round' (leaf in summer, bare in winter), or
// 'orchard' (small, blossom/fruit colored). `s` scales; `seed` varies the
// sway so a row of trees never moves in unison.
export function Tree({ x, y, kind = 'round', s = 1, seed = 1, winter = false, still = false }) {
  const [px, py] = iso(x, y, 0)
  const sway = { animationDelay: `${-hash(seed) * 6}s`, animationDuration: `${5 + hash(seed + 7) * 3}s` }
  const swayCls = still ? '' : 'w-sway'
  if (kind === 'pine') {
    return (
      <g transform={`translate(${px} ${py}) scale(${s})`}>
        <ellipse cx="7" cy="2" rx="20" ry="8" style={{ fill: 'var(--w-shadow)' }} />
        <rect x="-3" y="-14" width="6" height="14" style={fill('bare')} />
        <g className={swayCls} style={sway}>
          <polygon points="0,-84 -22,-34 22,-34" style={fill('leaf2')} />
          <polygon points="0,-66 -27,-18 27,-18" style={fill('leaf')} />
          <polygon points="0,-48 -32,-6 32,-6" style={fill('leaf2')} />
          {winter && <polygon points="0,-84 -9,-62 9,-62" style={fill('snow')} />}
        </g>
      </g>
    )
  }
  const orchard = kind === 'orchard'
  const r = orchard ? 17 : 27
  const trunkH = orchard ? 16 : 30
  const canopy = orchard ? 'orchard' : 'leaf'
  return (
    <g transform={`translate(${px} ${py}) scale(${s})`}>
      <ellipse cx="6" cy="2" rx={r * 0.9} ry={r * 0.36} style={{ fill: 'var(--w-shadow)' }} />
      <rect x={orchard ? -2 : -3.5} y={-trunkH} width={orchard ? 4 : 7} height={trunkH} style={fill('bare')} />
      <g className={swayCls} style={sway}>
        {winter && !orchard ? (
          <g style={{ stroke: 'var(--w-bare)', strokeWidth: 3, strokeLinecap: 'round', fill: 'none' }}>
            <path d={`M0 ${-trunkH} L-14 ${-trunkH - 26} M0 ${-trunkH} L2 ${-trunkH - 34} M0 ${-trunkH} L15 ${-trunkH - 22} M-8 ${-trunkH - 14} L-20 ${-trunkH - 22}`} />
          </g>
        ) : (
          <>
            <circle cx={-r * 0.45} cy={-trunkH - r * 0.35} r={r * 0.72} style={fill(orchard ? canopy : 'leaf2')} />
            <circle cx={r * 0.5} cy={-trunkH - r * 0.3} r={r * 0.7} style={fill(orchard ? canopy : 'leaf2')} />
            <circle cx="0" cy={-trunkH - r * 0.75} r={r * 0.85} style={fill(canopy)} />
          </>
        )}
        {winter && orchard && <circle cx="0" cy={-trunkH - r * 0.75} r={r * 0.85} style={{ ...fill('snow'), opacity: 0.55 }} />}
      </g>
    </g>
  )
}

// The house: a two-story body, a gable roof, windows that glow at dusk.
// Everything is placed from the property config so a different house is a
// change of numbers (scene/world/property.js), not of drawing code.
export function House({ h, tvWindow = true, decor = {} }) {
  const { x, y, w, d, wallH, roofRise } = h
  const winZ = 40
  const front = y + d
  return (
    <g>
      <Shadow x={x + w / 2} y={y + d / 2} rx={w * 30} ry={d * 10} dx={16} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} />
      {/* chimney */}
      <Box x={x + w - 2.2} y={y + d * 0.28} w={0.9} d={0.9} h={roofRise + 34} z={wallH - 6} left="wall-r" right="wall-r" top="trim" />
      {/* front (lower-left face): windows either side of the porch */}
      <Win axis="y" at={front} a={x + 0.9} b={x + 2.5} z={winZ} h={34} tv={tvWindow} />
      <Win axis="y" at={front} a={x + w - 2.5} b={x + w - 0.9} z={winZ} h={34} />
      <Win axis="y" at={front} a={x + 0.9} b={x + 2.5} z={winZ + 50} h={26} />
      <Win axis="y" at={front} a={x + w - 2.5} b={x + w - 0.9} z={winZ + 50} h={26} />
      <Win axis="y" at={front} a={x + w / 2 - 0.8} b={x + w / 2 + 0.8} z={winZ + 50} h={26} />
      {/* side (lower-right face) */}
      <Win axis="x" at={x + w} a={y + 1} b={y + 2.6} z={winZ} h={34} />
      <Win axis="x" at={x + w} a={y + d - 2.6} b={y + d - 1} z={winZ} h={34} />
      <Win axis="x" at={x + w} a={y + d / 2 - 0.8} b={y + d / 2 + 0.8} z={winZ + 50} h={26} />
      {decor.lights && <RoofLights x={x} y={y} w={w} d={d} z={wallH} />}
    </g>
  )
}

// A string of holiday lights along the front eave
function RoofLights({ x, y, w, d, z }) {
  const dots = []
  const n = Math.round(w * 2.2)
  for (let i = 0; i <= n; i++) {
    const [px, py] = iso(x - 0.35 + (w + 0.7) * (i / n), y + d + 0.35, z - 6)
    dots.push(<circle key={i} cx={px} cy={py + (i % 2) * 3} r="2.6" className="w-bulb" style={{ fill: ['#ffcf5a', '#ff7a6a', '#7ad0ff', '#9be58b'][i % 4], animationDelay: `${-(i % 4) * 0.6}s` }} />)
  }
  return <g>{dots}</g>
}

// The attached garage with its door and a light over it
export function Garage({ g }) {
  const { x, y, w, d, wallH, roofRise, door } = g
  const front = y + d
  const dx0 = x + (w - door) / 2, dx1 = dx0 + door
  const lines = []
  for (let i = 1; i < 4; i++) lines.push(<Poly key={i} p={[[dx0, front, 14 + i * 12], [dx1, front, 14 + i * 12]]} f="trim" />)
  return (
    <g>
      <Shadow x={x + w / 2} y={y + d / 2} rx={w * 28} ry={d * 9} dx={14} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} />
      <Poly p={[[dx0, front, 0], [dx1, front, 0], [dx1, front, 62], [dx0, front, 62]]} f="trim" />
      <Poly p={[[dx0 + 0.12, front, 0], [dx1 - 0.12, front, 0], [dx1 - 0.12, front, 58], [dx0 + 0.12, front, 58]]} f="wall-r" style={{ filter: 'brightness(1.05)' }} />
      {[1, 2, 3].map(i => {
        const a = iso(dx0 + 0.12, front, 14 * i), b = iso(dx1 - 0.12, front, 14 * i)
        return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} style={{ stroke: 'var(--w-trim)', strokeWidth: 1.2, opacity: 0.8 }} />
      })}
      <Win axis="y" at={front} a={x + 0.4} b={x + 1.2} z={44} h={16} lit />
      <Lamp x={dx1 + 0.45} y={front} z={72} />
    </g>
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

// The front porch: a low deck, a roof on posts, a door with a lamp, steps
// and a chair. The family's belongings sit here (see props.jsx).
export function Porch({ p, house, decor = {} }) {
  const { x, w, depth, deck } = p
  const wall = house.y + house.d
  const y0 = wall, y1 = wall + depth
  const doorX = x + w / 2
  return (
    <g>
      <Shadow x={x + w / 2} y={wall + depth / 2} rx={w * 26} ry={depth * 12} dx={8} />
      {/* deck */}
      <Box x={x} y={y0} w={w} d={depth} h={deck} top="wood" left="wood2" right="wood2" />
      {/* door */}
      <Poly p={[[doorX - 0.62, wall, deck], [doorX + 0.62, wall, deck], [doorX + 0.62, wall, deck + 56], [doorX - 0.62, wall, deck + 56]]} f="trim" />
      <Poly p={[[doorX - 0.5, wall, deck], [doorX + 0.5, wall, deck], [doorX + 0.5, wall, deck + 55], [doorX - 0.5, wall, deck + 55]]} f="door" />
      <Win axis="y" at={wall} a={doorX - 0.3} b={doorX + 0.3} z={deck + 34} h={16} />
      {decor.wreath && <WreathAt x={doorX} y={wall} z={deck + 38} />}
      <Lamp x={doorX + 1.15} y={wall} z={deck + 52} r={58} />
      {/* porch roof on two posts */}
      <Box x={x - 0.05} y={y1 - 0.3} w={0.26} d={0.26} h={86} z={deck} top="trim" left="trim" right="wall-r" />
      <Box x={x + w - 0.21} y={y1 - 0.3} w={0.26} d={0.26} h={86} z={deck} top="trim" left="trim" right="wall-r" />
      <ShedRoof x={x} w={w} y0={wall} y1={y1} zHigh={deck + 92} zLow={deck + 86} />
      {/* rail */}
      <Poly p={[[x, y1 - 0.1, deck + 18], [x + w * 0.38, y1 - 0.1, deck + 18], [x + w * 0.38, y1 - 0.1, deck + 21], [x, y1 - 0.1, deck + 21]]} f="trim" />
      <Poly p={[[x + w * 0.62, y1 - 0.1, deck + 18], [x + w, y1 - 0.1, deck + 18], [x + w, y1 - 0.1, deck + 21], [x + w * 0.62, y1 - 0.1, deck + 21]]} f="trim" />
      {/* steps */}
      <Box x={doorX - 0.7} y={y1} w={1.4} d={0.55} h={deck * 0.55} top="wood" left="wood2" right="wood2" />
      <Box x={doorX - 0.7} y={y1 + 0.55} w={1.4} d={0.55} h={deck * 0.2} top="wood" left="wood2" right="wood2" />
    </g>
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

// A vehicle parked with its nose toward the street (+y). `kind` is 'truck'
// or 'car'; body colors come from the palette.
export function Vehicle({ x, y, kind = 'truck', body = 'car', cargo = false, flip = false }) {
  const len = kind === 'truck' ? 3.3 : 3, wid = 1.5
  const cabY = y + (kind === 'truck' ? 0.35 : 0.6), cabD = kind === 'truck' ? 1.25 : 1.7
  const frontY = y + len
  return (
    <g>
      <Shadow x={x + wid / 2} y={y + len / 2} rx={50} ry={20} dx={10} />
      <Box x={x} y={y} w={wid} d={len} h={22} z={7} top={body} left={body} right={`${body}2`} />
      <Box x={x + 0.1} y={cabY + (kind === 'truck' ? 1.1 : 0)} w={wid - 0.2} d={cabD} h={20} z={29} top="glass" left="glass" right="glass" />
      <Box x={x + 0.1} y={cabY + (kind === 'truck' ? 1.1 : 0)} w={wid - 0.2} d={cabD} h={5} z={44} top={body} left={body} right={`${body}2`} />
      {/* wheels on the visible side */}
      {[y + 0.6, y + len - 0.7].map((wy, i) => {
        const [wx, wyy] = iso(x + wid, wy, 8)
        return <ellipse key={i} cx={wx} cy={wyy} rx="9" ry="9" style={{ fill: '#20262d' }} />
      })}
      {/* lights on the front */}
      {[x + 0.3, x + wid - 0.3].map((lx, i) => {
        const [a, b] = iso(lx, frontY, 22)
        return <rect key={i} x={a - 4} y={b - 3} width="8" height="5" rx="1.5" style={{ fill: 'var(--w-lamp)', opacity: 'calc(0.55 + var(--w-glow) * 0.45)' }} />
      })}
      {kind === 'truck' && <Box x={x + 0.08} y={y} w={wid - 0.16} d={0.9} h={6} z={29} top="car2" left="car2" right="car2" />}
    </g>
  )
}

// A car driving past on the street: it goes by every so often and rests
// out of sight in between (plain CSS; `period` is the whole cycle).
export function DrivingCar({ y, x0, x1, delay = 0, period = 70, tone = 'car2', epoch = 0 }) {
  const [ax, ay] = iso(x0, y, 0), [bx, by] = iso(x1, y, 0)
  return (
    <g className="w-drive" style={{ '--dx': `${bx - ax}px`, '--dy': `${by - ay}px`, animationDuration: `${period}s`, animationDelay: `${-((epoch + delay) % period)}s` }}>
      <g transform={`translate(${ax} ${ay})`}>
        <ellipse cx="0" cy="3" rx="34" ry="11" style={{ fill: 'var(--w-shadow)' }} />
        <Wrapped tone={tone} />
      </g>
    </g>
  )
}
// A small side-on car body used for passing traffic (drawn in screen space,
// running down-right along the street)
function Wrapped({ tone }) {
  return (
    <g>
      <polygon points="-34,-4 34,32 34,14 -34,-22" style={fill(tone)} />
      <polygon points="-18,-22 -8,-36 18,-24 26,-8 -34,-22" style={fill('glass')} transform="translate(0,0)" />
      <polygon points="-34,-22 34,14 34,8 -34,-28" style={{ ...fill(tone), filter: 'brightness(1.12)' }} />
      <circle cx="-14" cy="6" r="7" style={{ fill: '#20262d' }} />
      <circle cx="18" cy="22" r="7" style={{ fill: '#20262d' }} />
    </g>
  )
}

export function Mailbox({ x, y }) {
  const [px, py] = iso(x, y, 0)
  return (
    <g transform={`translate(${px} ${py})`}>
      <rect x="-1.5" y="-26" width="3" height="26" style={fill('wood2')} />
      <rect x="-9" y="-38" width="18" height="12" rx="5" style={fill('car2')} />
      <rect x="6" y="-44" width="3" height="10" style={fill('car')} />
    </g>
  )
}

export function Fence({ x0, y0, x1, y1, n = 8 }) {
  const posts = []
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const [px, py] = iso(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 0)
    posts.push(<rect key={i} x={px - 2} y={py - 22} width="4" height="22" style={fill('fence')} />)
  }
  const a = iso(x0, y0, 14), b = iso(x1, y1, 14), c = iso(x0, y0, 6), d = iso(x1, y1, 6)
  return (
    <g>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} style={{ stroke: 'var(--w-fence)', strokeWidth: 3 }} />
      <line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} style={{ stroke: 'var(--w-fence)', strokeWidth: 3 }} />
      {posts}
    </g>
  )
}

// A neighbor's house: smaller, plainer, with its own roof color shift
export function Neighbor({ n }) {
  const { x, y, w, d, wallH = 70, roofRise = 40, tone } = n
  return (
    <g style={tone ? { filter: tone } : undefined}>
      <Shadow x={x + w / 2} y={y + d / 2} rx={w * 28} ry={d * 9} dx={12} />
      <Box x={x} y={y} w={w} d={d} h={wallH} top="wall-l" />
      <GableRoof x={x} y={y} w={w} d={d} z={wallH} rise={roofRise} />
      <Win axis="y" at={y + d} a={x + 0.8} b={x + 2.1} z={26} h={28} />
      <Win axis="y" at={y + d} a={x + w - 2.1} b={x + w - 0.8} z={26} h={28} />
      <Win axis="x" at={x + w} a={y + 1} b={y + 2.2} z={26} h={28} />
    </g>
  )
}
