import Illustration from './Illustration'
import { Clouds, Flock } from './Atmosphere'
import { useCam, useWorldState, Poly, Ln, fill } from './iso'

const LEFT = -600, RIGHT = 2200

export function Backdrop({ uid, sun, moon, epoch, weather }) {
  const cam = useCam()
  const H = cam.horizon, mt = cam.mt
  const sunX = 260 + sun.t * 1080, sunY = Math.max(40, H * (.67 - .27 * Math.sin(Math.PI * sun.t)))
  const moonX = 140 + moon.t * 1320, moonY = Math.max(40, H - 20 - Math.sin(Math.PI * moon.t) * (H - 80))

  return (
    <g>
      <defs>
        <linearGradient id={`w-sky-${uid}`} gradientUnits="userSpaceOnUse" y1={H * .16} x2="0" y2={H * .75}>
          <stop offset="0" style={{ stopColor: 'var(--w-sky-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--w-sky-bot)' }} />
        </linearGradient>
        <linearGradient id={`w-haze-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--w-sky-bot)' }} stopOpacity="0" />
          <stop offset="1" style={{ stopColor: 'var(--w-sky-bot)' }} stopOpacity=".34" />
        </linearGradient>
        <radialGradient id={`w-sun-${uid}`}>
          <stop stopColor="#fffbcf" stopOpacity=".94" />
          <stop offset=".3" stopColor="#ffdb95" stopOpacity=".4" />
          <stop offset="1" stopColor="#ffbe73" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`w-window-${uid}`} x2=".2" y2="1">
          <stop stopColor="#ffeebc" />
          <stop offset=".55" stopColor="#ffcd7c" />
          <stop offset="1" stopColor="#e58d4d" />
        </linearGradient>
        <radialGradient id={`w-glow-${uid}`}><stop offset="0" stopColor="#ffd98c" stopOpacity=".95" /><stop offset=".45" stopColor="#ffc46a" stopOpacity=".4" /><stop offset="1" stopColor="#ffc46a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x={LEFT} y="-1400" width={RIGHT - LEFT} height={H + 1400 + 80} fill={`url(#w-sky-${uid})`} />
      <g style={{ opacity: 'var(--w-star)' }}>
        {Array.from({ length: 46 }, (_, i) => (
          <circle key={i} cx={-100 + ((i * 331) % 1800)} cy={-80 + ((i * 97) % (H + 60))} r={i % 5 === 0 ? 1.8 : 1.1} fill="#fff" className="w-star" style={{ animationDelay: `${-(i % 7) * 0.9}s` }} />
        ))}
      </g>
      {sun.e > -0.05 && <g style={{ opacity: 'var(--w-sun-alpha)' }}>
        <circle cx={sunX} cy={sunY} r="195" fill={`url(#w-sun-${uid})`} />
        <circle cx={sunX} cy={sunY} r="25" fill="#fff7ce" />
      </g>}
      {moon.up && <g style={{ opacity: 'var(--w-moon)' }}><circle cx={moonX} cy={moonY} r="22" fill="#f3f1e4" /><circle cx={moonX + 8 * (moon.waxing ? 1 : -1)} cy={moonY - 3} r="20" style={{ fill: 'var(--w-sky-top)' }} opacity={1 - moon.illum} /></g>}
      <Clouds uid={uid} weather={weather} epoch={epoch} />
      <g transform={`translate(800 ${H + 3})`}>
        <Illustration name="cascades" width={1640} height={181 * mt} className="w-range w-art" />
      </g>
      <rect x={LEFT} y={H - 75 * mt} width={RIGHT - LEFT} height={76 * mt} fill={`url(#w-haze-${uid})`} />
      {cam.detail === 'far' && sun.e > 0 && (weather === 'clear' || weather === 'wind') && <Flock epoch={epoch} />}
      <rect x={LEFT} y={H - 4} width={RIGHT - LEFT} height="1400" style={fill('grass2')} />
    </g>
  )
}

// A strip of ground between two y values, across the whole width
const Strip = ({ y0, y1, f, op, x0 = -90, x1 = 130 }) => <Poly p={[[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]} f={f} opacity={op} />

// Lumpy banks on the lawn side of cleared paths, following the same grid
// as the concrete. The snow spreads farther from the edge during snowfall.
function Bank({ x0, y0, x1, y1, width, snow }) {
  const { p } = useCam()
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3)
  let d = `M${p(x1, y1)}L${p(x0, y0)}`
  let prev = p(x0, y0)
  for (let i = 1; i < n; i++) {
    const t = i / n
    const depth = width * snow * (.85 + .34 * Math.sin(i * .71 + y0) + .2 * Math.cos(i * 2 + x0))
    const pt = x0 === x1 ? p(x0 + depth, y0 + (y1 - y0) * t) : p(x0 + (x1 - x0) * t, y0 + depth)
    d += `Q${prev} ${(pt[0] + prev[0]) / 2},${(pt[1] + prev[1]) / 2}`
    prev = pt
  }
  return <path d={`${d}Q${prev} ${p(x1, y1)}Z`} style={fill('snow')} />
}

// The lots and what runs between them: lawns, sidewalk with its joints,
// curb, the street with its markings, the driveway and the stepping stones
// to the porch
export function Ground({ prop, mowed = false, uid, season }) {
  const { horizon, detail } = useCam()
  const { snow } = useWorldState()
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
      {detail !== 'near' && (
        <g transform={`translate(0 ${horizon})`}>
          <path d="M0 -5Q210 -13 480 -6T960 -7T1600 -5V120 Q1380 38 1100 85 T510 67 Q230 32 0 96Z" style={fill('hill1')} />
          <path d="M0 12Q400 94 760 28T1600 48V108Q1200 7 660 83T0 55Z" style={fill('field')} opacity=".52" />
          {Array.from({ length: 36 }, (_, i) => {
            const x = i * 46 + Math.sin(i * 5) * 5
            const y = 39 + Math.sin(i / 4) * 16 + Math.cos(i * 2) * 4
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <ellipse cy="1" rx="23" ry="4" style={fill('shadow')} />
                <Illustration name={season === 'winter' ? 'bare' : 'maple'} width={38 + i % 4 * 3} height={28 + i % 5 * 3} className="w-art w-maple" />
              </g>
            )
          })}
        </g>
      )}
      {!snow && stripes}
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
      {snow > 0 && (
        <g opacity={.44 + .53 * snow}>
          {[[-10, wk.x], [wk.x + wk.w, dv.x], [dv.x + dv.w, 52]].map(([a,b]) => (
            <Bank key={a} x0={a} x1={b} y0={walk0} y1={walk0} width={-.92} snow={snow} />
          ))}
          <Bank x0={-10} x1={52} y0={st.y1 + 1.1} y1={st.y1 + 1.1} width={1.15} snow={snow} />
          {[dv, wk].map(({ x, w, y0 }) => (
            <g key={x}>
              <Bank x0={x} x1={x} y0={y0} y1={walk0} width={-.62} snow={snow} />
              <Bank x0={x+w} x1={x+w} y0={y0} y1={walk0} width={.56} snow={snow} />
            </g>
          ))}
        </g>
      )}
    </g>
  )
}
