// ── Family belongings and activity objects ────────────────────────────
// A registry: id → a small vector drawing whose origin is where it touches
// the ground. The director (director.js) says which ids appear and where;
// nothing here knows about the calendar. To add an activity, add a drawing
// and, in director.js, a rule. Colors are fixed on purpose: they are the
// family's actual things (the purple wrestling duffel, the red toolbox), so
// only the light overlay changes them, never the season.
const sh = <ellipse cx="3" cy="2" rx="22" ry="6.5" fill="rgba(20,28,44,.2)" />

const Duffel = () => (
  <g>
    <ellipse cx="4" cy="2" rx="30" ry="6.5" fill="rgba(20,28,44,.22)" />
    {/* the handles and strap */}
    <path d="M-12 -30 Q-8 -46 0 -46 Q8 -46 12 -30" stroke="#2a2233" strokeWidth="4.2" fill="none" strokeLinecap="round" />
    <path d="M-24 -22 Q-4 -41 24 -22" stroke="#3a2f4a" strokeWidth="2.4" fill="none" />
    {/* the body: a rounded barrel with end caps, lit on top */}
    <path d="M-30 -6 L-30 -24 Q-30 -34 -18 -34 L18 -34 Q30 -34 30 -24 L30 -6 Q30 2 20 2 L-20 2 Q-30 2 -30 -6Z" fill="#6b3fa6" />
    <path d="M-30 -24 Q-30 -34 -18 -34 L18 -34 Q30 -34 30 -24 L30 -20 L-30 -20Z" fill="#8559c2" />
    <path d="M18 -34 Q30 -34 30 -24 L30 -6 Q30 2 20 2 L14 2 L14 -34Z" fill="#552f8a" />
    <path d="M-30 -24 Q-30 -34 -18 -34 L-14 -34 L-14 2 L-20 2 Q-30 2 -30 -6Z" fill="#552f8a" />
    {/* two white stripes, the zipper, and a logo */}
    <rect x="-22" y="-34" width="3.2" height="36" fill="#f4f1fa" />
    <rect x="-17" y="-34" width="1.8" height="36" fill="#f4f1fa" />
    <rect x="9" y="-34" width="1.8" height="36" fill="#f4f1fa" />
    <rect x="13.5" y="-34" width="3.2" height="36" fill="#f4f1fa" />
    <path d="M-12 -28 H8" stroke="#2f1d4d" strokeWidth="1.6" />
    <circle cx="-4" cy="-14" r="6" fill="#f4f1fa" /><path d="M-7 -14 h6 M-4 -17 v6" stroke="#6b3fa6" strokeWidth="1.8" />
  </g>
)
const Shoes = () => (
  <g>
    <ellipse cx="3" cy="2" rx="34" ry="6" fill="rgba(20,28,44,.2)" />
    {[0, 1].map(i => (
      <g key={i} transform={`translate(${i ? 18 : -18} ${i ? -3 : 0})`}>
        {/* sole, high-top upper, toe, laces, ankle strap, white stripe */}
        <path d="M-17 1 L-17 -3 L19 -3 Q22 -3 21 0 L20 3 L-16 3Z" fill="#f4f1fa" />
        <path d="M-17 -3 L-17 -28 Q-17 -31 -13 -31 L-6 -31 L-3 -20 L8 -14 Q18 -11 20 -5 L20 -3Z" fill="#7a47b8" />
        <path d="M-3 -20 L8 -14 Q18 -11 20 -5 L20 -3 L-3 -3Z" fill="#8f5bd0" />
        <path d="M-14 -26 L-8 -26 M-14 -22 L-6 -22 M-12 -18 L-4 -18 M-6 -14 L2 -12 M-1 -11 L6 -9" stroke="#f4f1fa" strokeWidth="1.7" />
        <path d="M-17 -12 Q-4 -8 -3 -20" stroke="#f4f1fa" strokeWidth="2.4" fill="none" />
        <path d="M-17 -28 Q-17 -31 -13 -31 L-6 -31" stroke="#4b2a7a" strokeWidth="2.2" fill="none" />
      </g>
    ))}
  </g>
)
const Headgear = () => (
  <g>
    <ellipse cx="3" cy="2" rx="22" ry="5" fill="rgba(20,28,44,.2)" />
    {/* a shell with two ear guards, straps and a chin cup */}
    <path d="M-18 -2 Q-22 -24 0 -26 Q22 -24 18 -2 Q14 -9 0 -9 Q-14 -9 -18 -2Z" fill="#eceaf2" />
    <path d="M-18 -2 Q-22 -24 0 -26 L0 -9 Q-14 -9 -18 -2Z" fill="#fafafc" />
    <circle cx="-17" cy="-8" r="7.5" fill="#cfcbdb" /><circle cx="-17" cy="-8" r="4.6" fill="#8c86a0" />
    <circle cx="17" cy="-8" r="7.5" fill="#bdb8cc" /><circle cx="17" cy="-8" r="4.6" fill="#78728c" />
    <path d="M-10 -24 L-8 -8 M0 -26 L0 -9 M10 -24 L8 -8" stroke="#6b3fa6" strokeWidth="3.2" />
    <path d="M-14 -1 Q0 6 14 -1" stroke="#6b3fa6" strokeWidth="2.6" fill="none" />
    <ellipse cx="0" cy="3" rx="6" ry="3.4" fill="#d8d4e4" />
  </g>
)
const Bench = () => (
  <g>
    <ellipse cx="6" cy="2" rx="40" ry="6" fill="rgba(20,28,44,.2)" />
    {/* legs, seat, back slats */}
    <rect x="-34" y="-18" width="4.6" height="19" fill="#7a5130" /><rect x="29" y="-18" width="4.6" height="19" fill="#6b4529" />
    <rect x="-37" y="-24" width="74" height="7" rx="1.5" fill="#a56f3f" /><rect x="-37" y="-18" width="74" height="2.4" fill="#7c5230" />
    <rect x="-35" y="-52" width="70" height="4.4" rx="1" fill="#a56f3f" /><rect x="-35" y="-45" width="70" height="4.4" rx="1" fill="#a56f3f" /><rect x="-35" y="-38" width="70" height="4.4" rx="1" fill="#a56f3f" />
    <rect x="-35" y="-54" width="4.4" height="32" fill="#7c5230" /><rect x="30" y="-54" width="4.4" height="32" fill="#6b4529" />
    {/* a plaid blanket over the arm and a cream pillow */}
    <path d="M-26 -50 L-6 -50 L0 -24 L-22 -24Z" fill="#b5455c" /><path d="M-24 -44 H-2 M-23 -36 H-1 M-22 -30 H-1 M-18 -50 L-16 -24 M-10 -50 L-6 -24" stroke="#ecd9b8" strokeWidth="1.8" opacity=".85" />
    <path d="M-26 -50 L-6 -50" stroke="#7a2a3c" strokeWidth="2" />
    <path d="M6 -46 Q8 -52 20 -52 Q30 -52 30 -44 L28 -30 Q16 -26 8 -30Z" fill="#f1e6cc" /><path d="M8 -44 Q18 -48 28 -44" stroke="#d9c9a4" strokeWidth="1.6" fill="none" />
  </g>
)
const Suitcase = ({ c = '#1f8f96' }) => (
  <g>
    {sh}
    <rect x="-17" y="-40" width="34" height="40" rx="5" fill={c} />
    <rect x="-17" y="-40" width="34" height="9" rx="4" fill="rgba(255,255,255,.18)" />
    <path d="M-6 -40 v-6 h12 v6" stroke="#23303a" strokeWidth="3" fill="none" />
    <path d="M-9 -28 v26 M9 -28 v26" stroke="rgba(0,0,0,.2)" strokeWidth="1.4" />
    <circle cx="-11" cy="2" r="2.6" fill="#23303a" /><circle cx="11" cy="2" r="2.6" fill="#23303a" />
  </g>
)
const Luggage = () => (<g><g transform="translate(-14 0)"><Suitcase /></g><g transform="translate(18 1) scale(.78)"><Suitcase c="#d4793a" /></g></g>)
const Camping = () => (
  <g>
    <ellipse cx="6" cy="2" rx="46" ry="10" fill="rgba(20,28,44,.2)" />
    <polygon points="-34,0 0,-46 34,0" fill="#d96b3c" /><polygon points="0,-46 34,0 12,0" fill="#b9532c" />
    <polygon points="-8,0 0,-22 8,0" fill="#4a2c20" />
    <g transform="translate(46 0)"><rect x="-6" y="-18" width="12" height="16" rx="3" fill="#4d7a4d" /><path d="M-3 -18 v-5 h6 v5" stroke="#2c3a2c" strokeWidth="2" fill="none" /><circle cx="0" cy="-10" r="3" fill="var(--w-lamp)" /></g>
    <g transform="translate(-48 0)"><path d="M-9 -2 L-6 -22 H8 L11 -2 M-6 -22 L-10 -34 M8 -22 L12 -34" stroke="#3a4a5c" strokeWidth="3" fill="none" /><rect x="-8" y="-24" width="17" height="6" fill="#6f8fb0" /></g>
  </g>
)
const Toolbox = () => (
  <g>
    {sh}
    <rect x="-18" y="-20" width="36" height="20" rx="3" fill="#c0392b" /><rect x="-18" y="-20" width="36" height="6" rx="3" fill="#d95545" />
    <path d="M-8 -20 v-7 h16 v7" stroke="#3a3f47" strokeWidth="3" fill="none" />
    <rect x="-3" y="-12" width="6" height="5" fill="#3a3f47" />
    <g transform="translate(26 0) rotate(-30)"><rect x="-1.6" y="-26" width="3.2" height="26" fill="#8b5a2b" /><rect x="-7" y="-30" width="14" height="6" rx="1" fill="#6c7782" /></g>
  </g>
)
const Books = () => (
  <g>
    {sh}
    <rect x="-16" y="-8" width="32" height="8" rx="1.5" fill="#2f5d8a" /><rect x="-13" y="-16" width="28" height="8" rx="1.5" fill="#b9553c" /><rect x="-15" y="-23" width="27" height="7" rx="1.5" fill="#d8c27a" />
    <path d="M-12 -4 h20 M-9 -12 h20" stroke="rgba(255,255,255,.4)" strokeWidth="1" />
  </g>
)
const Blanket = () => (
  <g>
    {sh}
    <path d="M-26 0 L-22 -14 Q0 -22 24 -14 L28 0Z" fill="#b8473a" />
    <path d="M-24 -7 Q0 -14 26 -7 M-22 -12 Q0 -18 24 -12" stroke="#f0d9b5" strokeWidth="1.6" fill="none" />
    <path d="M-10 -15 v15 M8 -15 v15" stroke="#f0d9b5" strokeWidth="1.2" opacity=".7" />
  </g>
)
const Mug = () => (
  <g>
    <ellipse cx="2" cy="1" rx="12" ry="4" fill="rgba(20,28,44,.2)" />
    <rect x="-8" y="-16" width="16" height="16" rx="3" fill="#f2efe6" /><path d="M8 -12 q8 0 8 6 q0 6 -8 6" stroke="#f2efe6" strokeWidth="3" fill="none" />
    <ellipse cx="0" cy="-16" rx="8" ry="2.4" fill="#5b3a29" />
    <path className="w-steam" d="M-3 -22 q-3 -5 0 -9 q3 -4 0 -9" stroke="rgba(255,255,255,.7)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </g>
)
const Popcorn = () => (
  <g>
    {sh}
    <path d="M-14 -22 L-11 0 H11 L14 -22Z" fill="#fff" /><path d="M-9 -22 L-7 0 M-2 -22 V0 M5 -22 L4 0 M10 -22 L8 0" stroke="#d1362f" strokeWidth="3.4" />
    <g fill="#fff6d6" stroke="#e8d28b" strokeWidth="0.8">{[[-9, -26], [-2, -29], [6, -27], [11, -24], [-5, -22], [2, -24]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="4.6" />)}</g>
  </g>
)
const Cake = () => (
  <g>
    {sh}
    <rect x="-20" y="-16" width="40" height="16" rx="3" fill="#f6d6e0" /><rect x="-14" y="-28" width="28" height="12" rx="3" fill="#fff3ec" />
    <path d="M-20 -16 q5 6 10 0 q5 6 10 0 q5 6 10 0 q5 6 10 0" fill="#e86a9a" /><rect x="-1.5" y="-38" width="3" height="10" fill="#4ca0e0" />
    <ellipse className="w-flame" cx="0" cy="-41" rx="2.6" ry="4" fill="#ffcf5a" />
  </g>
)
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
const Tree = () => (
  <g>
    {sh}
    <rect x="-3" y="-8" width="6" height="8" fill="#6b4a2c" />
    <polygon points="0,-78 -20,-40 20,-40" fill="#2e7a4a" /><polygon points="0,-60 -26,-18 26,-18" fill="#2a6c42" /><polygon points="0,-40 -32,-6 32,-6" fill="#265f3a" />
    {[[-8, -50, '#ffcf5a'], [8, -34, '#ff7a6a'], [-14, -22, '#7ad0ff'], [10, -18, '#ffcf5a'], [0, -66, '#ff7a6a']].map(([a, b, c], i) => <circle key={i} className="w-bulb" style={{ animationDelay: `${-i * 0.5}s` }} cx={a} cy={b} r="2.6" fill={c} />)}
    <path d="M0 -84 l2 5 5 .5 -4 3.5 1.2 5 -4.2 -2.8 -4.2 2.8 1.2 -5 -4 -3.5 5 -.5Z" fill="#ffd95a" />
  </g>
)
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
const Plant = () => (
  <g>
    {sh}
    <path d="M-10 -14 H10 L8 0 H-8Z" fill="#b8613f" />
    <g fill="#4f9a4a">{[[-8, -24, -30], [0, -30, 0], [8, -24, 30]].map(([a, b, r], i) => <ellipse key={i} cx={a} cy={b} rx="5" ry="11" transform={`rotate(${r} ${a} ${b + 8})`} />)}</g>
  </g>
)
const Bike = () => (<g>{sh}<circle cx="-14" cy="-10" r="10" fill="none" stroke="#2b3138" strokeWidth="2.4" /><circle cx="14" cy="-10" r="10" fill="none" stroke="#2b3138" strokeWidth="2.4" /><path d="M-14 -10 L-2 -26 H8 L14 -10 M-2 -26 L2 -10 H-14 M8 -26 l-2 -6 h6" stroke="#3b8fd9" strokeWidth="2.6" fill="none" /></g>)

export const PROPS = {
  duffel: Duffel, shoes: Shoes, headgear: Headgear, bench: Bench, luggage: Luggage, camping: Camping, toolbox: Toolbox,
  books: Books, blanket: Blanket, mug: Mug, popcorn: Popcorn, cake: Cake, presents: Presents, balloons: Balloons,
  pumpkin: Pumpkin, tree: Tree, bunting: Bunting, ladder: Ladder, paintCans: PaintCans, wateringCan: WateringCan,
  groceries: Groceries, bins: Bins, lantern: Lantern, chair: Chair, plant: Plant, bike: Bike,
}

// Plain-words names, for the screen-reader description of the world
export const PROP_NAMES = {
  duffel: 'wrestling bag', shoes: 'wrestling shoes', headgear: 'headgear', bench: 'porch bench', luggage: 'luggage', camping: 'camping gear',
  toolbox: 'tools', books: 'books', blanket: 'blanket', mug: 'coffee', popcorn: 'popcorn', cake: 'birthday cake',
  presents: 'presents', balloons: 'balloons', pumpkin: 'pumpkins', tree: 'holiday tree', bunting: 'bunting',
  ladder: 'ladder', paintCans: 'paint cans', wateringCan: 'watering can', groceries: 'groceries', bins: 'bins',
  lantern: 'lantern', chair: 'chair', plant: 'plant', bike: 'bike',
}
