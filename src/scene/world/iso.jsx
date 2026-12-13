import { createContext, useContext } from 'react'

// ── Isometric drawing helpers for the living world ───────────────────
// The world is a grid on the ground (x runs down and to the right, y runs
// down and to the left, z is height in pixels). Everything is drawn from
// flat vector shapes whose fills are CSS variables (--w-…), set on the
// world's wrapper by scene/environment.js's worldPalette(), so the light,
// the season and the weather change colors without touching the drawing.
// 2:1 projection: one grid unit is 32 px across and 16 px down.
// Light comes from the upper left: faces toward the lower left are lit,
// faces toward the lower right are in shade, and shadows fall toward +x.

export const DX = 32, DY = 16
export const ORIGIN = [800, 120]
export const iso = (x, y, z = 0) => [ORIGIN[0] + (x - y) * DX, ORIGIN[1] + (x + y) * DY - z]
export const pts = list => list.map(p => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`).join(' ')
export const fill = v => ({ fill: `var(--w-${v})` })

// A building's "look" (siding, trim, roof, door colors, from property.js)
// is a set of palette variables named --w-<look>-wall-l and so on. Inside a
// <Look name="house"> the plain names below resolve to that building's own.
const LookContext = createContext('')
export const Look = ({ name, children }) => <LookContext.Provider value={name}>{children}</LookContext.Provider>
const LOOK_KEYS = new Set(['wall-l', 'wall-r', 'trim', 'trim-r', 'roof-l', 'roof-r', 'door', 'door-r', 'found', 'brick'])
export const useFillName = () => { const look = useContext(LookContext); return f => (look && LOOK_KEYS.has(f) ? `${look}-${f}` : f) }

// A polygon from grid points [[x,y,z],…]
export function Poly({ p, f = 'wall-l', opacity, stroke, className, style }) {
  const name = useFillName()
  return <polygon points={pts(p.map(q => iso(q[0], q[1], q[2] || 0)))} className={className} style={{ ...fill(name(f)), ...(opacity != null ? { opacity } : null), ...(stroke ? { stroke: `var(--w-${name(stroke)})`, strokeWidth: 1 } : null), ...style }} />
}
// A line between two grid points
export function Ln({ a, b, color = 'rgba(12,24,44,.12)', w = 1, dash }) {
  const [x1, y1] = iso(...a), [x2, y2] = iso(...b)
  return <line x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: color, strokeWidth: w, strokeDasharray: dash }} />
}

// A box: top, the face toward the lower left (plane y = y+d) and the face
// toward the lower right (plane x = x+w). Colors are palette names.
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
export function Siding({ axis = 'y', at, a, b, z0, z1, gap = 9 }) {
  const P = (u, z) => (axis === 'y' ? [u, at, z] : [at, u, z])
  const lines = []
  for (let z = z0 + gap; z < z1 - 2; z += gap) lines.push(<Ln key={z} a={P(a, z)} b={P(b, z)} color="rgba(12,24,44,.10)" />)
  return <g>{lines}</g>
}

// A vertical board on a wall: corner trim, a pilaster
export function Board({ axis = 'y', at, u, wid = 0.2, z0, z1, f = 'trim' }) {
  const P = (uu, z) => (axis === 'y' ? [uu, at, z] : [at, uu, z])
  return <Poly p={[P(u, z0), P(u + wid, z0), P(u + wid, z1), P(u, z1)]} f={f} />
}

// A gable roof running along x: the slope toward the lower left, and the
// gable end toward the lower right. `over` is how far it overhangs. A
// fascia board in the trim color runs along the eave and up the gable.
export function GableRoof({ x, y, w, d, z, rise, over = 0.35, left = 'roof-l', end = 'wall-r', fascia = true }) {
  const x0 = x - over, x1 = x + w + over, y1 = y + d + over, ym = y + d / 2
  const ez = z - 4
  return (
    <g>
      <Poly p={[[x + w, y, z], [x + w, y + d, z], [x + w, ym, z + rise]]} f={end} />
      <Poly p={[[x0, y1, ez], [x1, y1, ez], [x1, ym, z + rise], [x0, ym, z + rise]]} f={left} />
      {/* a few shingle courses, and a ridge cap */}
      {[0.3, 0.55, 0.78].map(t => <Ln key={t} a={[x0, y1 - (y1 - ym) * t, ez + (z + rise - ez) * t]} b={[x1, y1 - (y1 - ym) * t, ez + (z + rise - ez) * t]} color="rgba(12,24,44,.16)" />)}
      <Ln a={[x0, ym, z + rise]} b={[x1, ym, z + rise]} color="rgba(255,255,255,.28)" w={1.6} />
      {fascia && (
        <g>
          <Poly p={[[x0, y1, ez], [x1, y1, ez], [x1, y1, ez - 4], [x0, y1, ez - 4]]} f="trim" />
          <Poly p={[[x1, y1, ez], [x1, ym, z + rise], [x1, ym, z + rise - 4], [x1, y1, ez - 4]]} f="trim-r" />
        </g>
      )}
    </g>
  )
}

// A shed roof sloping toward the front (+y): high at the wall, low at the eave
export function ShedRoof({ x, w, y0, y1, zHigh, zLow, over = 0.3 }) {
  const xa = x - over, xb = x + w + over, yf = y1 + over
  return (
    <g>
      <Poly p={[[xb, y0, zHigh], [xb, yf, zLow], [xb, yf, zLow - 5], [xb, y0, zHigh - 5]]} f="roof-r" />
      <Poly p={[[xa, y0, zHigh], [xb, y0, zHigh], [xb, yf, zLow], [xa, yf, zLow]]} f="roof-l" />
      <Poly p={[[xa, y0, zHigh], [xb, y0, zHigh], [xb, yf, zLow], [xa, yf, zLow]]} f="glint" opacity={0.16} />
      <Poly p={[[xa, yf, zLow], [xb, yf, zLow], [xb, yf, zLow - 5], [xa, yf, zLow - 5]]} f="trim" />
    </g>
  )
}

// A soft shadow on the ground: a box's shadow falls toward the lower right
// (+x), as long as the thing is tall. `h` is its height in pixels.
export function CastShadow({ x, y, w, d, h }) {
  const L = Math.min(3.4, h / 44)
  return <Poly p={[[x, y + d, 0], [x + w, y + d, 0], [x + w + L, y + d, 0], [x + w + L, y, 0], [x + w, y, 0], [x, y, 0]]} f="shadowfill" opacity={0.95} />
}
// …and for something round or small: a flat ellipse offset the same way
export function Shadow({ x, y, rx = 30, ry = 12, dx = 8 }) {
  const [sx, sy] = iso(x, y, 0)
  return <ellipse cx={sx + dx} cy={sy + 2} rx={rx} ry={ry} style={{ fill: 'var(--w-shadow)' }} />
}

// A window on the lower-left face (axis 'y': plane y = at, spanning x) or
// the lower-right face (axis 'x': plane x = at, spanning y): a trim frame
// and sill, dark glass with a soft highlight and a cross bar, and the warm
// light laid over it (--w-glow says how lit it is).
export function Win({ axis = 'y', at, a, b, z, h = 26, lit = true, tv = false, sill = true }) {
  const P = (u, zz) => (axis === 'y' ? [u, at, zz] : [at, u, zz])
  const f = Math.min(0.12, (b - a) * 0.09)
  const quad = [P(a, z), P(b, z), P(b, z + h), P(a, z + h)]
  const inset = [P(a + f, z + 3), P(b - f, z + 3), P(b - f, z + h - 3), P(a + f, z + h - 3)]
  const m = (a + b) / 2, zm = z + h / 2
  const v0 = iso(...P(m, z + 3)), v1 = iso(...P(m, z + h - 3)), h0 = iso(...P(a + f, zm)), h1 = iso(...P(b - f, zm))
  const glint = [P(a + f, z + h - 3), P(a + f + (b - a) * 0.34, z + h - 3), P(a + f, z + h * 0.45)]
  return (
    <g className="w-win">
      <Poly p={quad} f="trim" />
      <Poly p={inset} f="glass" />
      <Poly p={glint} f="glint" opacity={0.5} />
      {lit && <Poly p={inset} f="lamp" className={tv ? 'w-tv' : 'w-lit'} />}
      <g style={{ stroke: 'var(--w-trim)', strokeWidth: 1.6 }}>
        <line x1={v0[0]} y1={v0[1]} x2={v1[0]} y2={v1[1]} /><line x1={h0[0]} y1={h0[1]} x2={h1[0]} y2={h1[1]} />
      </g>
      {sill && <Poly p={[P(a - f, z), P(b + f, z), P(b + f, z - 2.5), P(a - f, z - 2.5)]} f="trim" />}
    </g>
  )
}
