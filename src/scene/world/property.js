// ── The property: everything that makes it THIS home ──────────────────
// A provisional Central Washington property (house, attached garage,
// driveway, porch, orchard behind, mountains beyond). The drawing code
// (assets.jsx, Backdrop.jsx) reads only this file, so matching the real
// home is a matter of editing numbers here and, later, swapping an asset.
// See "Replacing the provisional property" in docs/home-base-overview.md.
//
// Units: the ground grid (see iso.jsx): x runs down-right, y runs down-left,
// one unit is 32 px across; heights (wallH, rise, deck) are pixels.

// ── Colors of each building ("looks"), as plain RGB ──
// Lit by the environment like everything else (scene/environment.js), so
// they stay recognizable by day, at night, in snow and in rain.
//   home  our house: light green siding, dark navy trim
//   gray  the neighbor to the left: gray siding, turquoise trim
// The rest are quiet, varied neighbors. Add a look here, then give a
// building `look: 'name'` below.
export const LOOKS = {
  home: { wall: [166, 204, 150], trim: [30, 46, 92], roof: [82, 90, 108], door: [238, 230, 210] },
  gray: { wall: [150, 156, 164], trim: [42, 178, 176], roof: [84, 80, 82], door: [42, 178, 176] },
  tan:  { wall: [224, 206, 172], trim: [250, 246, 238], roof: [112, 88, 74], door: [128, 72, 58] },
  sky:  { wall: [176, 194, 208], trim: [250, 246, 238], roof: [88, 92, 102], door: [118, 82, 66] },
}

// ── The three views, each its own camera ──
// The same grid, seen three ways (see iso.jsx's makeCam):
//   neighborhood  looking down from above: the street, the lots, the hills
//   property      a lower three-quarter view of our whole lot
//   porch         nearly head-on and close, so the door and the porch
//                 furniture and belongings are the subject
// `focal` is the grid point that lands on `at` (of the 1600×900 picture);
// `horizon` is where flat ground ends and the hills begin; `mt` scales the
// mountains; `boost` makes belongings read at that distance.
export const CAMS = {
  neighborhood: { ax: 30, ay: 12.5, bx: -30, by: 13, zs: 1.0, focal: [11.5, 10, 0], at: [800, 470], horizon: 250, mt: 1, boost: 1.45, detail: 'far' },
  property: { ax: 56, ay: 8, bx: -24, by: 19, zs: 1.45, focal: [13, 10.5, 0], at: [830, 540], horizon: 190, mt: 0.9, boost: 1.0, detail: 'mid' },
  porch: { ax: 110, ay: 5, bx: -36, by: 26, zs: 3.2, focal: [12.0, 13.4, 0], at: [800, 575], horizon: 130, mt: 0.7, boost: 0.62, detail: 'near' },
}

export const PROPERTY = {
  name: 'Provisional property',
  looks: LOOKS,
  house: { x: 7, y: 6, w: 8, d: 6, wallH: 128, roofRise: 30, look: 'home' },
  garage: { x: 15, y: 7.4, w: 5, d: 4.6, wallH: 78, roofRise: 30, door: 3.6, look: 'home' },
  porch: { x: 9.5, w: 4.4, depth: 2.4, deck: 9 },
  door: { x: 12.0 },
  driveway: { x: 15.6, y0: 12, y1: 17, w: 3.8 },
  walkway: { x: 11.4, w: 1.0, y0: 14.4, y1: 16.6 },
  street: { y0: 17.3, y1: 20.5 },
  mailbox: { x: 14.0, y: 16.0 },
  truck: { x: 16.5, y: 12.8 },
  // The lots: where each lawn starts and stops (x), and how far back (y0) and forward (y1) it goes
  lots: [
    { x0: -8, x1: 6.5, y0: 5.4, y1: 16.2, tone: 'grass2' },
    { x0: 6.5, x1: 21.2, y0: 5.4, y1: 16.2, tone: 'grass' },
    { x0: 21.2, x1: 36, y0: 5.4, y1: 16.2, tone: 'grass2' },
  ],
  neighbors: [
    { x: -0.8, y: 7.8, w: 5, d: 4.4, wallH: 80, roofRise: 28, look: 'gray', gable: true },   // the one to our left
    { x: 22.6, y: 7.4, w: 5, d: 4.4, wallH: 82, roofRise: 28, look: 'tan' },
    { x: 1.2, y: 22.4, w: 5, d: 4, wallH: 78, roofRise: 28, look: 'sky' },
    { x: 17.5, y: 23, w: 5.4, d: 4, wallH: 80, roofRise: 28, look: 'tan' },
  ],
  // Trees: kind (round | pine), grid x/y, size. A mix of ages and kinds,
  // grouped so the lots feel planted rather than scattered.
  trees: [
    { kind: 'round', x: 4.4, y: 14.2, s: 1.15 }, { kind: 'round', x: 23.8, y: 14.6, s: 1.1 }, { kind: 'round', x: 21.9, y: 11.0, s: 0.8 },
    { kind: 'round', x: -3.8, y: 11.6, s: 1.2 }, { kind: 'pine', x: -5.4, y: 8.4, s: 1.2 }, { kind: 'pine', x: 5.9, y: 5.9, s: 1.05 },
    { kind: 'pine', x: 20.7, y: 5.8, s: 1.2 }, { kind: 'pine', x: 31.0, y: 6.4, s: 1.1 }, { kind: 'round', x: 27.8, y: 13.6, s: 1.0 },
    { kind: 'round', x: 9.4, y: 5.6, s: 0.95 }, { kind: 'round', x: 14.6, y: 5.4, s: 1.0 }, { kind: 'pine', x: 17.8, y: 5.6, s: 0.95 },
    { kind: 'round', x: 4.8, y: 26.2, s: 1.0 }, { kind: 'pine', x: 13.4, y: 26.4, s: 1.1 }, { kind: 'round', x: 26.6, y: 26.0, s: 1.1 },
    { kind: 'round', x: -2.4, y: 25.4, s: 1.0 }, { kind: 'pine', x: 30.4, y: 24.4, s: 1.0 },
  ],
  // A belt of trees behind the lots, between the fences and the hills
  backTrees: Array.from({ length: 16 }, (_, i) => ({ kind: i % 3 === 1 ? 'pine' : 'round', x: -8 + i * 2.7, y: 2.6 + ((i * 5) % 3) * 0.9, s: 0.9 + ((i * 7) % 5) * 0.06 })),
  // Rounded shrubs: along the house, around the corners, in the beds
  shrubs: [
    { x: 7.6, y: 12.6, s: 1.1 }, { x: 14.3, y: 12.65, s: 1.05 }, { x: 20.4, y: 12.55, s: 0.9 }, { x: 0.2, y: 12.7, s: 0.95 },
    { x: 3.4, y: 12.7, s: 0.8 }, { x: 23.2, y: 12.7, s: 0.95 }, { x: 26.4, y: 12.7, s: 0.85 }, { x: 7.1, y: 15.2, s: 0.8 },
  ],
  // Garden beds: a mulch bed with stone edging and flowers (colors by name)
  beds: [
    { x: 8.2, y: 12.4, w: 1.3, d: 0.9, flowers: ['white', 'white', 'purple'], stones: true },
    { x: 13.8, y: 12.4, w: 1.6, d: 0.9, flowers: ['purple', 'pink', 'yellow'], stones: true },
    { x: 9.6, y: 14.8, w: 4.2, d: 0.7, flowers: ['pink', 'purple', 'white', 'yellow'], stones: true, front: true },
    { x: 19.8, y: 13.6, w: 1.2, d: 1.8, flowers: ['yellow', 'pink'], stones: true },
    { x: 1.6, y: 12.5, w: 2.6, d: 0.8, flowers: ['pink', 'purple'], stones: true },
  ],
  hedges: [{ x0: 6.5, y0: 6.6, x1: 6.5, y1: 15.6 }, { x0: 20.7, y0: 13.0, x1: 20.7, y1: 15.6 }],
  // Wooden fences: back of the lots, and the line to the right of ours
  fences: [{ x0: 6.5, y0: 5.6, x1: 30, y1: 5.6 }, { x0: 21.3, y0: 5.8, x1: 21.3, y1: 12.2 }],
  // Where things go. Each slot is a grid point (and a height, for the deck).
  slots: {
    'porch-door': { x: 11.9, y: 13.9, z: 9 },
    'porch-left': { x: 10.5, y: 13.7, z: 9 },
    'porch-right': { x: 13.0, y: 13.7, z: 9 },
    'porch-far': { x: 13.0, y: 13.0, z: 9 },
    'porch-bench': { x: 10.6, y: 12.65, z: 9 },
    'porch-plant': { x: 13.4, y: 12.75, z: 9 },
    steps: { x: 11.9, y: 15.7, z: 0 },
    'yard-left': { x: 8.0, y: 15.6, z: 0 },
    'yard-right': { x: 14.0, y: 15.5, z: 0 },
    'yard-far': { x: 6.4, y: 14.6, z: 0 },
    'vehicle-side': { x: 15.1, y: 14.2, z: 0 },
    'vehicle-back': { x: 19.7, y: 14.8, z: 0 },
    mailbox: { x: 14.0, y: 16.0, z: 0 },
    garage: { x: 16.2, y: 12.7, z: 0 },
  },
}
