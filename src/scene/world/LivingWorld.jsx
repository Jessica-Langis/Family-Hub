import { useEffect, useMemo, useRef, useState } from 'react'
import { iso, Poly } from './iso'
import { Backdrop, Ground } from './Backdrop'
import { House, Garage, Porch, Vehicle, DrivingCar, Mailbox, Neighbor, Tree, Shrub, Bed, Hedge } from './assets'
import { PROPS, PROP_NAMES } from './props'
import { PROPERTY } from './property'
import { worldPalette, particleKind } from '../environment'
import Specks from './Specks'
import './World.css'

// ── The living world ──────────────────────────────────────────────────
// One neighborhood, drawn as layered vector shapes, seen from three
// viewpoints. The three views are cameras over the SAME drawing (so the
// house, the driveway and the belongings are the same place from nearer
// or farther). Changing views crossfades slowly; nothing flies around.
// All colors are CSS variables set from the environment; all motion is CSS
// transforms/opacity at a low step rate, so a wall kiosk idles at a few
// percent of one core. `motion="reduced"` stills everything (the colors,
// lights and belongings still change).

export const VIEWS = {
  neighborhood: { box: [-230, -110, 2060, 1159], label: 'Neighborhood' },
  property: { box: [410, 235, 1000, 562], label: 'Property' },
  porch: { box: [430, 290, 640, 360], label: 'Porch' },
}
// Belongings are drawn a little larger in the wider views so they stay
// recognizable
const BOOST = { neighborhood: 2.1, property: 1.45, porch: 1.15 }

const CLOUDS = [
  { y: 80, s: 1.3, d: 210, o: 0 }, { y: 150, s: 0.9, d: 260, o: 80 }, { y: 40, s: 0.8, d: 300, o: 160 },
  { y: 210, s: 1.1, d: 230, o: 40 }, { y: 120, s: 1.5, d: 330, o: 220 }, { y: 250, s: 0.7, d: 280, o: 120 },
]
const CLOUD_COUNT = { clear: 2, wind: 3, cloudy: 6, rain: 6, snow: 6, fog: 3 }

function Cloud({ c, epoch }) {
  return (
    <g className="w-cloud" style={{ animationDuration: `${c.d}s`, animationDelay: `${-((epoch + c.o) % c.d)}s` }}>
      <g transform={`translate(0 ${c.y}) scale(${c.s})`}>
        <ellipse cx="0" cy="0" rx="90" ry="22" style={{ fill: 'var(--w-cloud2)' }} />
        <circle cx="-34" cy="-12" r="26" style={{ fill: 'var(--w-cloud)' }} />
        <circle cx="6" cy="-24" r="32" style={{ fill: 'var(--w-cloud)' }} />
        <circle cx="46" cy="-8" r="24" style={{ fill: 'var(--w-cloud)' }} />
        <ellipse cx="0" cy="-2" rx="80" ry="16" style={{ fill: 'var(--w-cloud)' }} />
      </g>
    </g>
  )
}

function Scene({ uid, env, dir, sky, view, season, epoch, emphasis = 1 }) {
  const P = PROPERTY
  const winter = season === 'winter'
  const { decor } = dir
  const entities = []
  const add = (key, depth, node) => entities.push({ key, depth, node })

  P.neighbors.forEach((n, i) => add(`n${i}`, n.x + n.w + n.y + n.d, <Neighbor n={n} />))
  P.trees.forEach((t, i) => add(`t${i}`, t.x + t.y + 0.5, <Tree x={t.x} y={t.y} kind={t.kind} s={t.s} seed={i + 3} winter={winter} />))
  P.hedges.forEach((h, i) => add(`h${i}`, Math.max(h.x0, h.x1) + Math.max(h.y0, h.y1) - 0.3, <Hedge {...h} />))
  P.shrubs.forEach((b, i) => add(`s${i}`, b.x + b.y + 0.2, <Shrub x={b.x} y={b.y} s={b.s} bloom={season === 'spring' || season === 'summer'} />))
  P.beds.forEach((b, i) => add(`b${i}`, b.x + b.y - 0.5, <Bed {...b} season={season} />))
  add('garage', P.garage.x + P.garage.w + P.garage.y + P.garage.d, <Garage g={P.garage} />)
  if (!decor.away) add('truck', P.truck.x + P.truck.y + 2.6, <Vehicle x={P.truck.x} y={P.truck.y} />)
  add('mailbox', P.mailbox.x + P.mailbox.y, <Mailbox x={P.mailbox.x} y={P.mailbox.y} />)

  // The house and everything on its porch are one stack
  const porchProps = dir.props.filter(p => p.slot.startsWith('porch'))
  const otherProps = dir.props.filter(p => !p.slot.startsWith('porch'))
  const boost = BOOST[view] || 1
  const drawProp = (p, i) => {
    const s = P.slots[p.slot]
    const Art = PROPS[p.id]
    if (!s || !Art) return null
    const [px, py] = iso(s.x, s.y, s.z)
    const k = (p.scale || 1) * (p.base ? 1 : 0.8 * boost * emphasis)
    return <g key={`${p.id}${i}`} className="w-prop" data-prop={p.id} transform={`translate(${px} ${py}) scale(${k})`}><Art /></g>
  }
  add('house', P.house.x + P.house.w + P.house.y + P.house.d + 1.2, (
    <g>
      <House h={P.house} tvWindow decor={decor} />
      <Porch p={P.porch} house={P.house} decor={decor} />
      {porchProps.map(drawProp)}
    </g>
  ))
  otherProps.forEach((p, i) => {
    const s = P.slots[p.slot]
    if (s) add(`p${p.id}${i}`, s.x + s.y + 0.4, drawProp(p, i))
  })
  if (decor.bunting) add('bunting', 30, <g transform={`translate(${iso(11.5, 14.1, 76)[0]} ${iso(11.5, 14.1, 76)[1]}) scale(1.4)`}>{PROPS.bunting()}</g>)

  entities.sort((a, b) => a.depth - b.depth)
  const cloudN = CLOUD_COUNT[env.weather] ?? 2

  return (
    <>
      <Backdrop uid={uid} season={season} sun={sky.sun} moon={sky.moon} orchard />
      <g>{CLOUDS.slice(0, cloudN).map((c, i) => <Cloud key={i} c={c} epoch={epoch} />)}</g>
      <Ground prop={P} mowed={decor.mowed} uid={uid} />
      {/* traffic: an occasional car along the street */}
      <DrivingCar y={P.street.y0 + 0.2} x0={-12} x1={34} delay={10} period={95} epoch={epoch} tone="car2" />
      <DrivingCar y={P.street.y0 + 1.7} x0={34} x1={-12} delay={58} period={140} epoch={epoch} tone="car" />
      {entities.map(e => <g key={e.key}>{e.node}</g>)}
      {env.weather === 'fog' && <rect x="-1700" y="250" width="5000" height="520" fill="url(#w-fogfade)" style={{ opacity: 0.8 }} />}
      <defs><linearGradient id="w-fogfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e7ea" stopOpacity="0" /><stop offset=".5" stopColor="#e4e7ea" stopOpacity=".72" /><stop offset="1" stopColor="#e4e7ea" stopOpacity=".3" /></linearGradient></defs>
    </>
  )
}

let counter = 0
// Props: env (environment.js's state), dir (director.js's output), sky (the
// sky.js reading), view ('neighborhood' | 'property' | 'porch'), motion
// ('full' | 'reduced'). Renders at the size of its container.
export default function LivingWorld({ env, dir, sky, view = 'neighborhood', motion = 'full', emphasis = 1, className = '', children }) {
  const [layers, setLayers] = useState(() => [{ id: ++counter, view }])
  // Clouds and cars start from the wall clock, so a second copy of the
  // world (the screensaver over At a Glance) is at the same moment
  const epoch = useMemo(() => Math.floor(Date.now() / 1000), [])
  const last = useRef(view)
  useEffect(() => {
    if (last.current === view) return undefined
    last.current = view
    const id = ++counter
    setLayers(l => [...l.slice(-1), { id, view }])
    const t = setTimeout(() => setLayers(l => l.filter(x => x.id === id)), 3200)
    return () => clearTimeout(t)
  }, [view])

  const vars = useMemo(() => worldPalette({ season: env.season, e: env.e, weather: env.weather, looks: PROPERTY.looks }), [env.season, Math.round(env.e * 100), env.weather])
  const kind = motion === 'reduced' ? 'none' : particleKind({ season: env.season, weather: env.weather, light: env.light })
  const alt = `${dir.summary}. ${VIEWS[view].label} view.`
  return (
    <div className={`w-world${motion === 'reduced' ? ' is-still' : ''} ${className}`} style={vars} data-view={view} data-weather={env.weather} data-light={env.light} data-season={env.season} data-dominant={dir.dominant.id} role="img" aria-label={alt}>
      {layers.map((l, i) => {
        const [x, y, w, h] = VIEWS[l.view].box
        return (
          <svg key={l.id} className={`w-layer${i > 0 ? ' is-new' : ''}`} viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
            <Scene uid={`u${l.id}`} env={env} dir={dir} sky={sky} view={l.view} season={env.season} epoch={epoch} emphasis={emphasis} />
          </svg>
        )
      })}
      <Specks kind={kind} />
      {children}
    </div>
  )
}
export { PROP_NAMES }
