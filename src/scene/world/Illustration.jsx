import belongings from '../../assets/belongings.webp'
import valley from '../../assets/valley.webp'
import traffic from '../../assets/traffic.webp'
import porch from '../../assets/porch.webp'

import garden from '../../assets/garden.webp'

// Source rectangles in the 1536 × 1024 transparent sheets.
const frames = {
  pack: [belongings, '54 18 417 460'],
  popcorn: [belongings, '545 31 435 445'],
  blanket: [belongings, '1020 92 505 360'],
  bike: [belongings, '17 570 490 440'],
  cake: [belongings, '536 520 435 480'],
  tree: [belongings, '1080 514 391 492'],
  wagon: [traffic, '215 20 1100 532'],
  sedan: [traffic, '235 553 1032 471'],
  flowers: [garden, '10 97 496 332'],
  evergreen: [garden, '518 25 495 429'],
  juniper: [garden, '1034 118 495 300'],
  books: [garden, '17 600 482 391'],
  coffee: [garden, '565 572 425 411'],
  tools: [garden, '1036 551 480 440'],
  cascades: [valley, '10 0 1516 246'],
  maple: [valley, '25 260 510 370'],
  fir: [valley, '595 252 340 378'],
  bare: [valley, '990 255 530 375'],
  cottage: [valley, '555 668 464 346'],
  truck: [valley, '1028 728 507 296'],
  duffel: [porch, '25 48 545 405'],
  shoes: [porch, '580 70 480 370'],
  headgear: [porch, '1110 36 390 412'],
  bench: [porch, '6 584 575 420'],
  plant: [porch, '620 494 466 510'],
  luggage: [porch, '1150 470 300 538'],
}

// The local origin is the point of contact with the ground.
export default function Illustration({ name, width, height, className }) {
  const [href, viewBox] = frames[name]
  return (
    <svg className={className} x={-width / 2} y={-height} width={width} height={height}
      viewBox={viewBox} preserveAspectRatio="none" overflow="hidden">
      <image href={href} width="1536" height="1024" />
    </svg>
  )
}
