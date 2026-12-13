import { createContext, useContext } from 'react'

// ── Drawing helpers for the living world ──────────────────────────────
// The world is a grid on the ground (x runs along the street frontage to
// the right, y runs toward the viewer, z is height in pixels). Each of the
// three views has its OWN camera (a flat, affine projection): the
// neighborhood looks down from above, the property from a lower
// three-quarter angle, the porch almost straight on. The same buildings,
// trees and belongings are drawn through whichever camera is current, so
// it is the same place seen three ways, but the angles are really
// different, not crops of one drawing.
//
// Everything is flat vector shapes filled from CSS variables (--w-…) set on
// the world's wrapper by scene/environment.js, so light, season and weather
// recolor the drawing without touching it. Light comes from the upper left:
// faces toward the viewer's left are lit, faces toward the right are in
// shade, and shadows fall to the right.

export const fill = v => ({ fill: `var(--w-${v})` })

// A camera: how a grid point (x, y, z) lands on the 1600×900 picture.
//   ax, ay  screen movement for one grid unit along x
//   bx, by  …and along y (toward the viewer, so by > 0 is down the screen)
//   zs      pixels per unit of height
//   focal   the grid point that should land on `at`
export function makeCam(def) {
  const [fx, fy, fz = 0] = def.focal, [tx, ty] = def.at
  const ox = tx - fx * def.ax - fy * def.bx
  const oy = ty - fx * def.ay - fy * def.by + fz * def.zs
  return { ...def, ox, oy, s: def.ax / 30, p: (x, y, z = 0) => [ox + x * def.ax + y * def.bx, oy + x * def.ay + y * def.by - z * def.zs] }
}
const CamContext = createContext(makeCam({ ax: 30, ay: 12.5, bx: -30, by: 13, zs: 1.1, focal: [11, 9, 0], at: [800, 470], detail: 'far' }))
export const CamProvider = CamContext.Provider
export const useCam = () => useContext(CamContext)

// What the scene is like right now, for the pieces that change with it
// (snow on roofs, flowers by season): { snow: 0..1 cover, season }
export const WorldContext = createContext({ snow: 0, season: 'summer' })
export const useWorldState = () => useContext(WorldContext)

export const pts = list => list.map(p => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`).join(' ')

// A building's "look" (siding, trim, roof, door colors, from property.js)
// is a set of palette variables named --w-<look>-wall-l and so on. Inside a
// <Look name="home"> the plain names below resolve to that building's own.
const LookContext = createContext('')
export const Look = ({ name, children }) => <LookContext.Provider value={name}>{children}</LookContext.Provider>
const LOOK_KEYS = new Set(['wall-l', 'wall-r', 'trim', 'trim-r', 'roof-l', 'roof-r', 'door', 'door-r', 'found', 'brick', 'wall-hi'])
export const useFillName = () => { const look = useContext(LookContext); return f => (look && LOOK_KEYS.has(f) ? `${look}-${f}` : f) }

// A polygon from grid points [[x,y,z],…]
export function Poly({ p: pl, f = 'wall-l', opacity, stroke, className, style }) {
  const { p } = useCam()
  const name = useFillName()
  return <polygon points={pts(pl.map(q => p(q[0], q[1], q[2] || 0)))} className={className} style={{ ...fill(name(f)), ...(opacity != null ? { opacity } : null), ...(stroke ? { stroke: `var(--w-${name(stroke)})`, strokeWidth: 1 } : null), ...style }} />
}
// A raw-color polygon (no palette name), e.g. translucent shading
export function Shade({ p: pl, color = 'rgba(10,24,48,.14)' }) {
  const { p } = useCam()
  return <polygon points={pts(pl.map(q => p(q[0], q[1], q[2] || 0)))} style={{ fill: color }} />
}
// A line between two grid points
export function Ln({ a, b, color = 'rgba(12,24,44,.12)', w = 1, dash }) {
  const { p, s } = useCam()
  const [x1, y1] = p(...a), [x2, y2] = p(...b)
  return <line x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: color, strokeWidth: w * Math.max(1, Math.sqrt(s)), strokeDasharray: dash }} />
}

// A box: top, the face toward the viewer's left (plane y = y+d, "front")
// and the face toward the viewer's right (plane x = x+w, "side").
export function Box({ x, y, w, d, h, z = 0, top = 'trim', left = 'wall-l', right = 'wall-r' }) {
  const z1 = z + h
  return (
    <g>
      <Poly p={[[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z1], [x + w, y, z1]]} f={right} />
      <Poly p={[[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z1], [x, y + d, z1]]} f={left} />
      <Poly p={[[x, y, z1], [x + w, y, z1], [x + w, y + d, z1], [x, y + d, z1]]} f={top} />
    </g>
  )
}

// Lap siding: faint horizontal lines on a wall (a hint of texture, no more)
export function Siding({ axis = 'y', at, a, b, z0, z1, gap = 8 }) {
  const { detail } = useCam()
  if (detail === 'far') return null
  const P = (u, z) => (axis === 'y' ? [u, at, z] : [at, u, z])
  const lines = []
  for (let z = z0 + gap; z < z1 - 2; z += gap) lines.push(<Ln key={z} a={P(a, z)} b={P(b, z)} color="rgba(12,24,44,.11)" />)
  return <g>{lines}</g>
}

// A vertical board on a wall: corner trim, a pilaster
export function Board({ axis = 'y', at, u, wid = 0.2, z0, z1, f = 'trim' }) {
  const P = (uu, z) => (axis === 'y' ? [uu, at, z] : [at, uu, z])
  return <Poly p={[P(u, z0), P(u + wid, z0), P(u + wid, z1), P(u, z1)]} f={f} />
}

// Snow lying on a roof slope: a white cap from the ridge down most of the
// slope, with an uneven lower edge. `quad` is the slope [ridge0, ridge1,
// eave1, eave0] as grid points; `cover` (0..1) says how much of it.
function SnowCap({ quad, cover }) {
  const { p } = useCam()
  if (cover < 0.12) return null
  const [r0, r1, e1, e0] = quad
  const t = 0.3 + 0.5 * cover
  const L = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
  const edge = []
  const n = 7
  for (let i = 0; i <= n; i++) {
    const u = i / n, wob = 0.9 + 0.1 * ((i * 37) % 5) / 4 + (i % 2 ? -0.07 : 0.05)
    edge.push(L(L(r0, e0, Math.min(1, t * wob)), L(r1, e1, Math.min(1, t * wob)), u))
  }
  return <polygon points={pts([...[r0, r1].map(q => p(...q)), ...edge.reverse().map(q => p(...q))])} style={fill('snow')} />
}

// A gable roof whose ridge runs along x (the long way): the slope toward
// the viewer, the gable end on the right. A fascia board in the trim color
// runs along the eave and up the gable edge. `thick` is the roof's edge.
export function GableRoof({ x, y, w, d, z, rise, over = 0.35, left = 'roof-l', end = 'wall-r', fascia = true, snow }) {
  const ws = useWorldState()
  const cover = snow ?? ws.snow
  const x0 = x - over, x1 = x + w + over, y1 = y + d + over, ym = y + d / 2
  const ez = z - 3
  const slope = [[x0, ym, z + rise], [x1, ym, z + rise], [x1, y1, ez], [x0, y1, ez]]
  return (
    <g>
      <Poly p={[[x + w, y, z], [x + w, y + d, z], [x + w, ym, z + rise]]} f={end} />
      <Poly p={slope} f={left} />
      {[0.28, 0.5, 0.72].map(t => <Ln key={t} a={[x0, ym + (y1 - ym) * t, z + rise + (ez - z - rise) * t]} b={[x1, ym + (y1 - ym) * t, z + rise + (ez - z - rise) * t]} color="rgba(12,24,44,.17)" />)}
      <Poly p={[[x0, ym, z + rise], [x1, ym, z + rise], [x1, ym + 0.3, z + rise - 3], [x0, ym + 0.3, z + rise - 3]]} f="roof-r" opacity={0.55} />
      <SnowCap quad={slope} cover={cover} />
      {fascia && (
        <g>
          <Poly p={[[x0, y1, ez], [x1, y1, ez], [x1, y1, ez - 4], [x0, y1, ez - 4]]} f="trim" />
          <Poly p={[[x1, y1, ez], [x1, ym, z + rise], [x1, ym, z + rise - 4], [x1, y1, ez - 4]]} f="trim-r" />
        </g>
      )}
    </g>
  )
}

// A gable roof whose ridge runs along y (toward the street): the gable end
// faces the viewer (siding color, with trim along its slanted edges), and
// the slope toward the right is in shade. `y` is the back and `d` the depth.
export function GableFront({ x, y, w, d, z, rise, over = 0.3, end = 'wall-l', snow, vent = true }) {
  const ws = useWorldState()
  const cover = snow ?? ws.snow
  const x0 = x - over, x1 = x + w + over, y0 = y - over, y1 = y + d + over, xm = x + w / 2, ez = z - 3
  const slope = [[xm, y0, z + rise], [xm, y1, z + rise], [x1, y1, ez], [x1, y0, ez]]
  return (
    <g>
      <Poly p={slope} f="roof-r" />
      {[0.3, 0.55, 0.78].map(t => <Ln key={t} a={[xm + (x1 - xm) * t, y0, z + rise + (ez - z - rise) * t]} b={[xm + (x1 - xm) * t, y1, z + rise + (ez - z - rise) * t]} color="rgba(12,24,44,.2)" />)}
      <SnowCap quad={slope} cover={cover} />
      <Poly p={[[x, y1 - over, z], [x + w, y1 - over, z], [xm, y1 - over, z + rise]]} f={end} />
      {vent && <Poly p={[[xm - 0.32, y1 - over, z + rise * 0.28], [xm + 0.32, y1 - over, z + rise * 0.28], [xm + 0.32, y1 - over, z + rise * 0.58], [xm - 0.32, y1 - over, z + rise * 0.58]]} f="glass" />}
      {/* trim along the gable's slanted edges, and the eave */}
      <Poly p={[[x0, y1, ez], [xm, y1, z + rise + 1], [xm, y1, z + rise - 3], [x0, y1, ez - 4]]} f="trim" />
      <Poly p={[[xm, y1, z + rise + 1], [x1, y1, ez], [x1, y1, ez - 4], [xm, y1, z + rise - 3]]} f="trim-r" />
      <Poly p={[[x0, y1, ez - 4], [x1, y1, ez - 4], [x1, y1, ez - 8], [x0, y1, ez - 8]]} f="trim" opacity={0.0} />
    </g>
  )
}

// A hip roof over a rectangle that leans on a wall at y0 (a porch): a low
// slope toward the viewer and one toward the right, both ending in trim.
export function HipRoof({ x, w, y0, y1, ze, rise, over = 0.3, snow }) {
  const ws = useWorldState()
  const cover = snow ?? ws.snow
  const xa = x - over, xb = x + w + over, yf = y1 + over, rd = Math.min((yf - y0) * 0.55, w * 0.3)
  const front = [[xa + rd, y0, ze + rise], [xb - rd, y0, ze + rise], [xb, yf, ze], [xa, yf, ze]]
  return (
    <g>
      <Poly p={[[xb - rd, y0, ze + rise], [xb, yf, ze], [xb, y0, ze + rise * 0.15]]} f="roof-r" />
      <Poly p={front} f="roof-l" />
      <Poly p={front} f="glint" opacity={0.14} />
      {[0.33, 0.66].map(t => <Ln key={t} a={[xa + rd * (1 - t), y0 + (yf - y0) * t, ze + rise * (1 - t)]} b={[xb - rd * (1 - t), y0 + (yf - y0) * t, ze + rise * (1 - t)]} color="rgba(12,24,44,.17)" />)}
      <SnowCap quad={front} cover={cover} />
      <Poly p={[[xa, yf, ze], [xb, yf, ze], [xb, yf, ze - 4], [xa, yf, ze - 4]]} f="trim" />
      <Poly p={[[xb, yf, ze], [xb, y0, ze + rise * 0.15], [xb, y0, ze + rise * 0.15 - 4], [xb, yf, ze - 4]]} f="trim-r" />
    </g>
  )
}

// A soft shadow on the ground: a box's shadow falls to the right, as long
// as the thing is tall. `h` is its height in pixels.
export function CastShadow({ x, y, w, d, h }) {
  const L = Math.min(3.2, h / 46)
  return <Poly p={[[x, y + d, 0], [x + w, y + d, 0], [x + w + L, y + d - L * 0.15, 0], [x + w + L, y - L * 0.15, 0], [x + w, y, 0], [x, y, 0]]} f="shadowfill" />
}
// …and for something round or small: a flat ellipse, offset the same way
export function Shadow({ x, y, rx = 30, ry = 12, dx = 8 }) {
  const { p } = useCam()
  const [sx, sy] = p(x, y, 0)
  return <ellipse cx={sx + dx} cy={sy + 2} rx={rx} ry={ry} style={{ fill: 'var(--w-shadow)' }} />
}

// A window on the front face (axis 'y': plane y = at, spanning x) or the
// side face (axis 'x': plane x = at, spanning y): a trim frame and sill,
// glass with a soft highlight and muntins, and the warm light laid over it
// (--w-glow says how lit it is).
export function Win({ axis = 'y', at, a, b, z, h = 26, lit = true, tv = false, sill = true, panes = 2 }) {
  const { p, detail, s } = useCam()
  const P = (u, zz) => (axis === 'y' ? [u, at, zz] : [at, u, zz])
  const f = Math.min(0.075, (b - a) * 0.07)
  const quad = [P(a, z), P(b, z), P(b, z + h), P(a, z + h)]
  const inset = [P(a + f, z + 3), P(b - f, z + 3), P(b - f, z + h - 3), P(a + f, z + h - 3)]
  const glint = [P(a + f, z + h - 3), P(a + f + (b - a) * 0.38, z + h - 3), P(a + f, z + h * 0.42)]
  const bars = []
  if (detail !== 'far') {
    for (let i = 1; i < panes; i++) { const u = a + f + (b - a - 2 * f) * (i / panes); bars.push([P(u, z + 3), P(u, z + h - 3)]) }
    bars.push([P(a + f, z + h / 2), P(b - f, z + h / 2)])
  }
  return (
    <g className="w-win">
      <Poly p={quad} f="trim" />
      <Poly p={inset} f="glass" />
      <Poly p={glint} f="glint" opacity={0.5} />
      {lit && <Poly p={inset} f="lamp" className={tv ? 'w-tv' : 'w-lit'} />}
      {bars.map(([a2, b2], i) => { const [x1, y1] = p(...a2), [x2, y2] = p(...b2); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: 'var(--w-trim)', strokeWidth: 1.5 * Math.max(1, Math.sqrt(s)) }} /> })}
      {sill && <Poly p={[P(a - f, z), P(b + f, z), P(b + f, z - 3), P(a - f, z - 3)]} f="trim" />}
    </g>
  )
}
