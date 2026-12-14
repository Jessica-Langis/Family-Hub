import sheet from '../../assets/collections.webp'

// Decorative editorial illustrations, never a substitute for a personal photo.
const frames = {
  chili: '4 4 618 406', pasta: '632 4 618 406',
  lake: '4 421 618 407', village: '632 421 618 407',
  trail: '4 841 618 407', cinema: '632 841 618 407',
}

export function dishArt(name) {
  if (/\b(chili|bean soup|tortilla soup)\b/i.test(name)) return 'chili'
  if (/\b(chicken parm|spaghetti(?! squash)|penne|lasagna|pasta)/i.test(name)) return 'pasta'
}

export function outingArt(name, category) {
  const subject = name + ' ' + category
  if (/lake|beach|river|kayak|paddle|water/i.test(subject)) return 'lake'
  if (/town|market|village|leavenworth|shop|festival|museum|food/i.test(subject)) return 'village'
  if (/trail|hike|hiking|mountain|outdoor|park|valley|nature|scenic/i.test(subject)) return 'trail'
}

export default function CollectionArt({ scene, children }) {
  if (!frames[scene]) return children ?? null
  return (
    <svg className="collection-art" viewBox={frames[scene]} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <image href={sheet} width="1254" height="1254" />
    </svg>
  )
}
