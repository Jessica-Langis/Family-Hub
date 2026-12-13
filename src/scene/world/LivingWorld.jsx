import { useEffect, useMemo, useRef, useState } from 'react'
import { makeCam, CamProvider, WorldContext } from './iso'
import { Backdrop, Ground } from './Backdrop'
import { House, Garage, Porch, Vehicle, DrivingCar, Mailbox, Neighbor, Tree, Shrub, Bed, Hedge, Fence } from './assets'
import { PROPS, PROP_NAMES } from './props'
import { PROPERTY, CAMS } from './property'
import { worldPalette, particleKind, snowCover } from '../environment'
import Specks from './Specks'
import './World.css'

// ── The living world ──────────────────────────────────────────────────
// One neighborhood, drawn as layered vector shapes, seen from three
// viewpoints, each its own camera (property.js's CAMS): the neighborhood
// from above and wide, the property from a lower three-quarter angle, the
// porch close and nearly head-on. The same buildings, trees, truck and
// belongings are drawn through whichever camera is current, so it is the
// same place, not three crops of one picture. Changing views crossfades
// slowly; nothing flies around. All colors are CSS variables set from the
// environment; all motion is CSS transforms/opacity at a low step rate, so
// a wall kiosk idles at a few percent of one core. `motion="reduced"`
// stills everything (the colors, lights and belongings still change).

const BOX = [0, 0, 1600, 900]
export const VIEWS = {
  neighborhood: { box: BOX, label: 'Neighborhood' },
  property: { box: BOX, label: 'Property' },
  porch: { box: BOX, label: 'Porch' },
}
const CAM_CACHE = {}
const camFor = view => (CAM_CACHE[view] ||= makeCam(CAMS[view]))

// Cumulus: a flat base, rounded heads, a lit top and a soft underside
const CLOUDS = [
  { y: 0.30, s: 1.25, d: 210, o: 0 }, { y: 0.58, s: 0.8, d: 260, o: 80 }, { y: 0.14, s: 0.9, d: 300, o: 160 },
  { y: 0.72, s: 1.0, d: 230, o: 40 }, { y: 0.42, s: 1.4, d: 330, o: 220 }, { y: 0.84, s: 0.65, d: 280, o: 120 },
]
const CLOUD_COUNT = { clear: 3, wind: 4, cloudy: 6, rain: 6, snow: 6, fog: 3 }

function Cloud({ c, epoch, H }) {
  return (
    <g className="w-cloud" style={{ animationDuration: `${c.d}s`, animationDelay: `${-((epoch + c.o) % c.d)}s` }}>
      <g transform={`translate(0 ${Math.max(40, H * c.y)}) scale(${c.s})`}>
        <path d="M-120 9 Q-96 -4 -68 0 Q-57 -20 -26 -13 C-11 -49 37 -49 46 -17 Q76 -21 84 -4 Q119 -4 132 9 Q5 19 -120 9" style={{ fill: 'var(--w-cloud)' }} />
        <path d="M-112 10 Q-46 5 -21 -3 Q0 5 30 2 Q69 -4 127 10 Q5 19 -112 10" style={{ fill: 'var(--w-cloud2)', opacity: .65 }} />
      </g>
    </g>
  )
}

function Scene({ uid, env, dir, sky, view, season, epoch, emphasis = 1 }) {
  const P = PROPERTY
  const cam = camFor(view)
  const winter = season === 'winter'
  const { decor } = dir
  const snow = snowCover({ season, weather: env.weather })
  const entities = []
  const add = (key, depth, node) => entities.push({ key, depth, node })

  P.neighbors.forEach((n, i) => add(`n${i}`, n.x + n.w + n.y + n.d, <Neighbor n={n} />))
  P.trees.forEach((t, i) => add(`t${i}`, t.x + t.y + 0.5, <Tree x={t.x} y={t.y} kind={t.kind} s={t.s} seed={i + 3} winter={winter} />))
  P.backTrees.forEach((t, i) => add(`bt${i}`, t.x + t.y, <Tree x={t.x} y={t.y} kind={t.kind} s={t.s} seed={i + 40} winter={winter} still={i % 2 === 0} />))
  P.hedges.forEach((h, i) => add(`h${i}`, Math.max(h.x0, h.x1) + Math.max(h.y0, h.y1) - 0.3, <Hedge {...h} />))
  P.fences.forEach((f, i) => add(`f${i}`, Math.min(f.x0, f.x1) + Math.min(f.y0, f.y1) - 0.4, <Fence {...f} />))
  // Plantings against the facade must paint after the whole building,
  // even when its far corner has a larger depth than a nearby shrub.
  const gardenDepth = b => {
    const lot = [P.house, ...P.neighbors].find(h => b.x >= h.x && b.x <= h.x + h.w)
    return lot ? lot.x + lot.w + lot.y + lot.d + 1.3 + (b.y - lot.y - lot.d) * .1 : b.x + b.y
  }
  P.shrubs.forEach((b, i) => add(`s${i}`, gardenDepth(b), <Shrub x={b.x} y={b.y} s={b.s} bloom={season === 'spring' || season === 'summer'} />))
  P.beds.forEach((b, i) => add(`b${i}`, gardenDepth(b), <Bed {...b} season={season} />))
  const garageDepth = P.garage.x + P.garage.w + P.garage.y + P.garage.d
  add('garage', garageDepth, <Garage g={P.garage} />)
  if (!decor.away) add('truck', garageDepth + .1, <Vehicle x={P.truck.x} y={P.truck.y} />)
  add('mailbox', P.mailbox.x + P.mailbox.y, <Mailbox x={P.mailbox.x} y={P.mailbox.y} />)
  // traffic: an occasional car along the street
  add('car1', 31.5, <DrivingCar y={P.street.y0 + 0.2} x0={-12} x1={34} delay={10} period={95} epoch={epoch} tone="car2" />)
  add('car2', 31.6, <DrivingCar y={P.street.y0 + 1.7} x0={34} x1={-12} delay={58} period={140} epoch={epoch} tone="car" />)

  // The house and everything on its porch are one stack
  const porchProps = dir.props.filter(p => p.slot.startsWith('porch'))
  const otherProps = dir.props.filter(p => !p.slot.startsWith('porch'))
  const drawProp = (p, i) => {
    const s = P.slots[p.slot]
    const Art = PROPS[p.id]
    if (!s || !Art) return null
    const [px, py] = cam.p(s.x, s.y, s.z)
    // belongings grow with the camera, and a little more in the wider views
    const k = (p.scale || 1) * cam.s * (p.base ? 0.95 : 0.8 * cam.boost * emphasis)
    return <g key={`${p.id}${i}`} className="w-prop" data-prop={p.id} transform={`translate(${px} ${py}) scale(${k})`}><Art /></g>
  }
  add('house', P.house.x + P.house.w + P.house.y + P.house.d + 1.2, (
    <g>
      <House h={P.house} tvWindow={!!decor.tvGlow} decor={decor} door={P.door.x} />
      <Porch p={P.porch} house={P.house} door={P.door.x} decor={decor} />
      {porchProps.sort((a, b) => (P.slots[a.slot]?.y ?? 0) - (P.slots[b.slot]?.y ?? 0)).map(drawProp)}
    </g>
  ))
  otherProps.forEach((p, i) => {
    const s = P.slots[p.slot]
    if (!s) return
    const byTruck = p.slot.startsWith('vehicle') || p.slot === 'garage'
    add(`p${p.id}${i}`, byTruck ? garageDepth + .2 : s.x + s.y + .4, drawProp(p, i))
  })
  if (decor.bunting) {
    const [bx, by] = cam.p(P.door.x, P.porch.depth + P.house.y + P.house.d + 0.3, 70)
    add('bunting', 30, <g transform={`translate(${bx} ${by}) scale(${cam.s * 1.4})`}>{PROPS.bunting()}</g>)
  }

  // The porch view looks straight at the house: nothing from across the street belongs in it
  const shown = view === 'porch' ? entities.filter(e => !/^(n[23]|t1[2-6]|car|mailbox)/.test(e.key)) : entities
  shown.sort((a, b) => a.depth - b.depth)
  const cloudN = CLOUD_COUNT[env.weather] ?? 3

  return (
    <CamProvider value={cam}>
      <WorldContext.Provider value={{ snow, season }}>
        <Backdrop uid={uid} sun={sky.sun} moon={sky.moon} />
        <g>{CLOUDS.slice(0, cloudN).map((c, i) => <Cloud key={i} c={c} epoch={epoch} H={cam.horizon} />)}</g>
        <Ground season={season} prop={P} mowed={decor.mowed} uid={uid} />
        {shown.map(e => <g key={e.key}>{e.node}</g>)}
        {env.weather === 'fog' && <rect x="-700" y={cam.horizon - 40} width="3200" height="700" fill="url(#w-fogfade)" style={{ opacity: 0.8 }} />}
        <defs><linearGradient id="w-fogfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e7ea" stopOpacity="0" /><stop offset=".5" stopColor="#e4e7ea" stopOpacity=".72" /><stop offset="1" stopColor="#e4e7ea" stopOpacity=".3" /></linearGradient></defs>
      </WorldContext.Provider>
    </CamProvider>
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
