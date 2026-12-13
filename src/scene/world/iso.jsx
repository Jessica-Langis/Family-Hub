// ── Isometric drawing helpers for the living world ───────────────────
// The world is a grid on the ground (x runs down and to the right, y runs
// down and to the left, z is height in pixels). Everything is drawn from
// flat vector shapes whose fills are CSS variables (--w-…), set on the
// world's wrapper by scene/environment.js's worldPalette(), so the light,
// the season and the weather change colors without touching the drawing.
// 2:1 projection: one grid unit is 32 px across and 16 px down.

export const DX = 32, DY = 16
export const ORIGIN = [800, 120]
export const iso = (x, y, z = 0) => [ORIGIN[0] + (x - y) * DX, ORIGIN[1] + (x + y) * DY - z]
export const pts = list => list.map(p => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`).join(' ')
export const fill = v => ({ fill: `var(--w-${v})` })

// A polygon from grid points [[x,y,z],…]
export function Poly({ p, f = 'wall-l', opacity, stroke, className, style }) {
  return <polygon points={pts(p.map(q => iso(q[0], q[1], q[2] || 0)))} className={className} style={{ ...fill(f), ...(opacity != null ? { opacity } : null), ...(stroke ? { stroke: `var(--w-${stroke})`, strokeWidth: 1 } : null), ...style }} />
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

// A gable roof running along x: the slope toward the lower left, and the
// gable end toward the lower right. `over` is how far it overhangs.
export function GableRoof({ x, y, w, d, z, rise, over = 0.35, left = 'roof-l', right = 'roof-r', end = 'wall-r' }) {
  const x0 = x - over, x1 = x + w + over, y1 = y + d + over, ym = y + d / 2
  return (
    <g>
      <Poly p={[[x + w, y, z], [x + w, y + d, z], [x + w, ym, z + rise]]} f={end} />
      <Poly p={[[x0, y1, z - 3], [x1, y1, z - 3], [x1, ym, z + rise], [x0, ym, z + rise]]} f={left} />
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
      <Poly p={[[xa, yf, zLow], [xb, yf, zLow], [xb, yf, zLow - 5], [xa, yf, zLow - 5]]} f="trim" />
    </g>
  )
}

// A ground-level soft shadow under something
export function Shadow({ x, y, rx = 30, ry = 12, dx = 6 }) {
  const [sx, sy] = iso(x, y, 0)
  return <ellipse cx={sx + dx} cy={sy + 2} rx={rx} ry={ry} style={{ fill: 'var(--w-shadow)' }} />
}

// A window on the lower-left face (axis 'y': plane y = at, spanning x) or
// the lower-right face (axis 'x': plane x = at, spanning y). It's dark
// glass with the warm light laid over it; --w-glow decides how lit it is.
export function Win({ axis = 'y', at, a, b, z, h = 26, lit = true, tv = false }) {
  const P = (u, zz) => (axis === 'y' ? [u, at, zz] : [at, u, zz])
  const quad = [P(a, z), P(b, z), P(b, z + h), P(a, z + h)]
  const inset = [P(a + (b - a) * 0.07, z + 3), P(b - (b - a) * 0.07, z + 3), P(b - (b - a) * 0.07, z + h - 3), P(a + (b - a) * 0.07, z + h - 3)]
  const mid = [P((a + b) / 2, z + 3), P((a + b) / 2, z + h - 3)]
  const m0 = iso(...mid[0]), m1 = iso(...mid[1])
  return (
    <g className="w-win">
      <Poly p={quad} f="trim" />
      <Poly p={inset} f="glass" />
      {lit && <Poly p={inset} f="lamp" className={tv ? 'w-tv' : 'w-lit'} />}
      <line x1={m0[0]} y1={m0[1]} x2={m1[0]} y2={m1[1]} style={{ stroke: 'var(--w-trim)', strokeWidth: 1.4 }} />
    </g>
  )
}
