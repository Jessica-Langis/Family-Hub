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

export const PROPERTY = {
  name: 'Provisional property',
  looks: LOOKS,
  house: { x: 7, y: 6, w: 8, d: 6, wallH: 92, roofRise: 54, look: 'home' },
  garage: { x: 15, y: 7.6, w: 5, d: 4.4, wallH: 66, roofRise: 34, door: 3.6, look: 'home' },
  porch: { x: 9.5, w: 4, depth: 2.2, deck: 10 },
  driveway: { x: 15.6, y0: 12, y1: 17, w: 3.8 },
  walkway: { x: 11.0, w: 1.0, y0: 14.4, y1: 16.6 },
  street: { y0: 17.3, y1: 20.5 },
  mailbox: { x: 14.0, y: 16.2 },
  truck: { x: 16.6, y: 12.9 },
  // The lots: where each lawn starts and stops (x), and how far back (y0) and forward (y1) it goes
  lots: [
    { x0: -6, x1: 6.5, y0: 5.4, y1: 16.2, tone: 'grass2' },
    { x0: 6.5, x1: 21.2, y0: 5.4, y1: 16.2, tone: 'grass' },
    { x0: 21.2, x1: 34, y0: 5.4, y1: 16.2, tone: 'grass2' },
  ],
  neighbors: [
    { x: -0.8, y: 7.8, w: 5, d: 4.4, wallH: 66, roofRise: 36, look: 'gray' },   // the one to our left
    { x: 22.4, y: 7.4, w: 5, d: 4.4, wallH: 68, roofRise: 38, look: 'tan' },
    { x: 1.2, y: 22.4, w: 5, d: 4, wallH: 64, roofRise: 34, look: 'sky' },
    { x: 17.5, y: 23, w: 5.4, d: 4, wallH: 66, roofRise: 36, look: 'tan' },
  ],
  // Trees on the lots: kind, grid x/y, size
  trees: [
    { kind: 'round', x: 4.6, y: 14.6, s: 1.1 }, { kind: 'round', x: 23.4, y: 14.4, s: 1.05 },
    { kind: 'pine', x: 20.9, y: 5.6, s: 1.1 }, { kind: 'pine', x: 30.4, y: 6.2, s: 1.0 },
    { kind: 'round', x: 8.6, y: 5.5, s: 1.0 }, { kind: 'round', x: 13, y: 5.4, s: 0.95 },
    { kind: 'round', x: -2.2, y: 9.4, s: 1.0 },
    { kind: 'round', x: 5.2, y: 26.4, s: 1.0 }, { kind: 'pine', x: 13.2, y: 25.8, s: 1.05 },
    { kind: 'round', x: 26.6, y: 25.6, s: 1.1 },
  ],
  // Low shrubs along the house and the lot lines, flower beds by the porch
  shrubs: [
    { x: 7.7, y: 12.55, s: 1 }, { x: 8.9, y: 12.55, s: 0.85 }, { x: 14.0, y: 12.55, s: 0.9 },
    { x: 0.2, y: 12.75, s: 0.9 }, { x: 3.2, y: 12.75, s: 0.8 }, { x: 22.8, y: 12.55, s: 0.9 }, { x: 26.0, y: 12.55, s: 0.85 },
  ],
  beds: [{ x: 9.6, y: 12.35, w: 3.8, d: 0.55 }],
  hedges: [{ x0: 6.5, y0: 6.6, x1: 6.5, y1: 15.6 }, { x0: 21.2, y0: 6.6, x1: 21.2, y1: 15.6 }],
  // Where things go. Each slot is a grid point (and a height, for the deck).
  slots: {
    'porch-door': { x: 11.6, y: 13.1, z: 10 },
    'porch-left': { x: 10.3, y: 13.3, z: 10 },
    'porch-right': { x: 12.9, y: 13.5, z: 10 },
    'porch-far': { x: 10.0, y: 12.7, z: 10 },
    steps: { x: 11.5, y: 15.9, z: 0 },
    'yard-left': { x: 8.2, y: 15.4, z: 0 },
    'yard-right': { x: 13.4, y: 15.6, z: 0 },
    'yard-far': { x: 6.2, y: 14.4, z: 0 },
    'vehicle-side': { x: 15.2, y: 14.4, z: 0 },
    'vehicle-back': { x: 18.7, y: 13.3, z: 0 },
    mailbox: { x: 14.2, y: 16.4, z: 0 },
    garage: { x: 15.8, y: 12.9, z: 0 },
  },
}
