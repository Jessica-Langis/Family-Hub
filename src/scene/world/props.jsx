import Illustration from './Illustration'
// ── Family belongings and activity objects ────────────────────────────
// A registry: id → a small vector drawing whose origin is where it touches
// the ground. The director (director.js) says which ids appear and where;
// nothing here knows about the calendar. To add an activity, add a drawing
// and, in director.js, a rule. Colors are fixed on purpose: they are the
// family's actual things (the purple wrestling duffel, the red toolbox), so
// only the light overlay changes them, never the season.
const sh = <ellipse cx="3" cy="2" rx="22" ry="6.5" fill="rgba(20,28,44,.2)" />

function belonging(name, width, height) {
  return function Item() {
    return (
      <g>
        <ellipse cx="2" cy="-1" rx={width * .48} ry={width * .09} style={{ fill: 'var(--w-shadow)' }} />
        <Illustration name={name} width={width} height={height} className="w-art" />
      </g>
    )
  }
}
const Duffel = belonging('duffel', 53, 38)
const Shoes = belonging('shoes', 32, 23)
const Headgear = belonging('headgear', 22, 23)
const Bench = belonging('bench', 56, 40)
const Plant = belonging('plant', 36, 40)
const Luggage = belonging('luggage', 30, 53)

const Camping = belonging('pack', 42, 46)

const Toolbox = belonging('tools', 42, 37)
const Books = belonging('books', 26, 21)
const Coffee = belonging('coffee', 15, 15)

const Blanket = belonging('blanket', 36, 25)

const Mug = () => (
  <g>
    <Coffee />
    <path className="w-steam" d="M-3 -22 q-3 -5 0 -9 q3 -4 0 -9" stroke="rgba(255,255,255,.7)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </g>
)
const Popcorn = belonging('popcorn', 26, 27)

const Cake = belonging('cake', 32, 35)

const Presents = () => (
  <g>
    {sh}
    <rect x="-22" y="-18" width="22" height="18" fill="#d9483b" /><path d="M-11 -18 v18 M-22 -9 h22" stroke="#ffe27a" strokeWidth="3" />
    <rect x="2" y="-26" width="18" height="26" fill="#3b8fd9" /><path d="M11 -26 v26 M2 -13 h18" stroke="#fff" strokeWidth="2.6" />
    <path d="M11 -26 q-7 -10 -2 -10 q5 0 2 10 q7 -10 2 -10 q-5 0 -2 10" fill="none" stroke="#fff" strokeWidth="2" />
  </g>
)
const Balloons = () => (
  <g>
    <path d="M-12 -52 Q-6 -20 0 0 M4 -60 Q3 -24 0 0 M18 -50 Q8 -20 0 0" stroke="#7a828c" strokeWidth="1" fill="none" />
    {[[-12, -58, '#e0507a'], [4, -68, '#f2c33a'], [18, -56, '#4aa8e8']].map(([a, b, c], i) => (
      <g key={i} className="w-float" style={{ animationDelay: `${-i * 1.3}s` }}><ellipse cx={a} cy={b} rx="9" ry="11" fill={c} /><path d={`M${a - 3} ${b - 4} q2 -3 5 -3`} stroke="rgba(255,255,255,.6)" strokeWidth="1.6" fill="none" /></g>
    ))}
  </g>
)
const Pumpkin = () => (<g>{sh}<ellipse cx="-8" cy="-9" rx="12" ry="10" fill="#e0782a" /><ellipse cx="9" cy="-8" rx="10" ry="9" fill="#d96a1f" /><rect x="-10" y="-22" width="3" height="5" fill="#5a7a2a" /></g>)
const Tree = belonging('tree', 49, 62)

const Bunting = () => (
  <g>
    <path d="M-40 -30 Q0 -14 40 -30" stroke="#6a6f78" strokeWidth="1.4" fill="none" />
    {[-30, -16, -2, 12, 26].map((a, i) => <polygon key={a} points={`${a - 6},${-27 + Math.abs(a) * 0.12} ${a + 6},${-27 + Math.abs(a) * 0.12} ${a},${-12 + Math.abs(a) * 0.12}`} fill={['#d9483b', '#fff', '#3b6fd9', '#d9483b', '#fff'][i]} stroke="rgba(0,0,0,.12)" />)}
  </g>
)
const Ladder = () => (<g>{sh}<path d="M-12 0 L-6 -52 M12 0 L6 -52" stroke="#d9a441" strokeWidth="3.4" fill="none" />{[-10, -22, -34, -46].map(y => <path key={y} d={`M${-11 + (-y) * 0.1} ${y} H${11 - (-y) * 0.1}`} stroke="#c28f2c" strokeWidth="3" />)}</g>)
const PaintCans = () => (<g>{sh}<rect x="-16" y="-14" width="15" height="14" rx="2" fill="#aeb7c2" /><rect x="-16" y="-14" width="15" height="5" fill="#4a90c2" /><rect x="3" y="-11" width="13" height="11" rx="2" fill="#aeb7c2" /><rect x="3" y="-11" width="13" height="4" fill="#e0a43a" /></g>)
const WateringCan = () => (<g>{sh}<path d="M-12 -2 L-10 -18 H8 L10 -2Z" fill="#4f8f6a" /><path d="M10 -14 L26 -26 L28 -22 L12 -8" fill="#4f8f6a" /><path d="M-10 -16 q-8 -10 2 -12 q8 0 8 12" stroke="#4f8f6a" strokeWidth="3" fill="none" /></g>)
const Groceries = () => (<g>{sh}<path d="M-18 0 L-15 -26 H1 L4 0Z" fill="#c9a574" /><path d="M2 0 L5 -22 H19 L22 0Z" fill="#b69060" /><circle cx="-8" cy="-28" r="4" fill="#d9483b" /><path d="M12 -22 l3 -10 l3 10" fill="#5b9a3a" /></g>)
// Blue recycling bin (left) and green garbage bin (right); GarbageBin is
// the same green bin on its own
const GarbageBin = () => (<g>{sh}<rect x="-9" y="-34" width="18" height="34" rx="3" fill="#3f8a4a" /><rect x="-11" y="-38" width="22" height="6" rx="2" fill="#337a3e" /></g>)
const Bins = () => (<g>{sh}<rect x="-22" y="-34" width="18" height="34" rx="3" fill="#2f6f8a" /><rect x="-24" y="-38" width="22" height="6" rx="2" fill="#285c73" /><rect x="4" y="-34" width="18" height="34" rx="3" fill="#3f8a4a" /><rect x="2" y="-38" width="22" height="6" rx="2" fill="#337a3e" /></g>)
const Lantern = () => (<g>{sh}<rect x="-6" y="-20" width="12" height="18" rx="3" fill="#3a4a5c" /><rect x="-4" y="-18" width="8" height="12" fill="var(--w-lamp)" opacity=".9" /><path d="M-4 -20 q4 -8 8 0" stroke="#3a4a5c" strokeWidth="2" fill="none" /></g>)
const Chair = () => (
  <g>
    {sh}
    <path d="M-14 -22 L-16 0 M14 -22 L16 0 M-14 -22 H14" stroke="#8a5a34" strokeWidth="3.2" fill="none" />
    <path d="M-18 -26 Q0 -34 18 -26 L16 -14 H-16Z" fill="#c05a43" opacity=".95" />
    <path d="M-18 -14 H18" stroke="#8a5a34" strokeWidth="3.4" />
  </g>
)
const Bike = belonging('bike', 59, 52)

export const PROPS = {
  duffel: Duffel, shoes: Shoes, headgear: Headgear, bench: Bench, luggage: Luggage, camping: Camping, toolbox: Toolbox,
  books: Books, blanket: Blanket, mug: Mug, popcorn: Popcorn, cake: Cake, presents: Presents, balloons: Balloons,
  pumpkin: Pumpkin, tree: Tree, bunting: Bunting, ladder: Ladder, paintCans: PaintCans, wateringCan: WateringCan,
  groceries: Groceries, bins: Bins, garbageBin: GarbageBin, lantern: Lantern, chair: Chair, plant: Plant, bike: Bike,
}

// Plain-words names, for the screen-reader description of the world
export const PROP_NAMES = {
  duffel: 'wrestling bag', shoes: 'wrestling shoes', headgear: 'headgear', bench: 'porch bench', luggage: 'luggage', camping: 'camping gear',
  toolbox: 'tools', books: 'books', blanket: 'blanket', mug: 'coffee', popcorn: 'popcorn', cake: 'birthday cake',
  presents: 'presents', balloons: 'balloons', pumpkin: 'pumpkins', tree: 'holiday tree', bunting: 'bunting',
  ladder: 'ladder', paintCans: 'paint cans', wateringCan: 'watering can', groceries: 'groceries', bins: 'garbage and recycling bins', garbageBin: 'garbage bin',
  lantern: 'lantern', chair: 'chair', plant: 'plant', bike: 'bike',
}
