// ── The property: everything that makes it THIS home ──────────────────
// A provisional Central Washington property (house, attached garage,
// driveway, porch, orchard behind, mountains beyond). The drawing code
// (assets.jsx, Backdrop.jsx) reads only this file, so matching the real
// home is a matter of editing numbers here and, later, swapping an asset.
// See "Replacing the provisional property" in docs/home-base-overview.md.
//
// Units: the ground grid (see iso.jsx): x runs down-right, y runs down-left,
// one unit is 32 px across; heights (wallH, rise, deck) are pixels.

export const PROPERTY = {
  name: 'Provisional property',
  house: { x: 7, y: 6, w: 8, d: 6, wallH: 92, roofRise: 56 },
  garage: { x: 15, y: 7, w: 5, d: 5, wallH: 70, roofRise: 38, door: 3.6 },
  porch: { x: 9.5, w: 4, depth: 2.2, deck: 10 },
  driveway: { x: 15.5, y0: 12, y1: 17, w: 4 },
  walkway: { x: 11.0, w: 1.0, y0: 14.4, y1: 16.6 },
  street: { y0: 17, y1: 20.2 },
  mailbox: { x: 14.2, y: 16.4 },
  truck: { x: 16.5, y: 12.9 },
  neighbors: [
    { x: -0.4, y: 7.6, w: 5, d: 4.4, wallH: 66, roofRise: 38 },
    { x: 22.4, y: 7.4, w: 5, d: 4.2, wallH: 70, roofRise: 40 },
    { x: 1.2, y: 21.6, w: 5, d: 4, wallH: 64, roofRise: 36 },
    { x: 17.5, y: 22.2, w: 5.4, d: 4, wallH: 68, roofRise: 38 },
  ],
  // Trees on the lot: kind, grid x/y, size
  trees: [
    { kind: 'round', x: 5.2, y: 13.4, s: 1.15 }, { kind: 'round', x: 22.6, y: 14.2, s: 1.05 },
    { kind: 'round', x: 6, y: 4.2, s: 1.0 }, { kind: 'pine', x: 21.2, y: 5.2, s: 1.15 },
    { kind: 'round', x: -1.2, y: 14.4, s: 1.0 }, { kind: 'pine', x: 25.5, y: 5.4, s: 1.0 },
    { kind: 'round', x: 12.5, y: 4.2, s: 0.95 },
    { kind: 'round', x: 4, y: 24.4, s: 1.0 }, { kind: 'pine', x: 14.2, y: 25.6, s: 1.05 },
    { kind: 'round', x: 25, y: 25.2, s: 1.1 },
  ],
  fence: [{ x0: 14.9, y0: 12.2, x1: 14.9, y1: 5, n: 5 }, { x0: 4.8, y0: 12.2, x1: 4.8, y1: 5, n: 5 }],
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
