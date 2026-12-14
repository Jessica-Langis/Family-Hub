import { memo } from 'react'
import Illustration from './Illustration'
import { fill, useCam } from './iso'

// Breaks between plantings leave the foothills visible. Use the same trees
// in every season, including their size, lean and position on the slope.
export function Orchard({ season }) {
  return Array.from({ length: 36 }, (_, i) => {
    if ([3, 4, 12, 20, 26, 27, 32].includes(i)) return null
    const x = i * 46 + Math.sin(i * 5) * 8
    const y = 39 + Math.sin(i / 4) * 16 + Math.cos(i * 2) * 5
    const fir = [5, 6, 14, 23, 30, 31].includes(i)
    const scale = .8 + (i * 7 % 11) * .04
    const blossom = season === 'spring' && i % 3 !== 1
    const name = fir ? 'fir' : season === 'winter' ? 'bare' : 'maple'
    return (
      <g key={i} transform={`translate(${x} ${y}) scale(${scale})`}>
        <ellipse cx="5" cy="1" rx="23" ry="4" style={fill('shadow')} />
        <g transform={i % 2 ? 'scale(-1 1)' : undefined}>
          <Illustration name={name} width={fir ? 48 : 46} height={fir ? 58 : 34}
            className={fir ? 'w-art' : `w-art w-maple orchard-${i % 3}`} />
          {!fir && blossom && <path fill="none" stroke="var(--w-snow)" strokeOpacity=".78"
            strokeWidth="3" strokeLinecap="round" strokeDasharray="1 5"
            d="M-17 -20Q-13 -28 0 -29T16 -20M-12 -18Q-1 -25 11 -19" />}
        </g>
      </g>
    )
  })
}

// Scatter small marks in ground coordinates so they stay put across cameras.
// Batch each color into one path rather than mounting individual particles.
export const Lawn = memo(function Lawn({ season, snow }) {
  const { p, s } = useCam()
  const color = snow ? ['shadow', 'snow'] : season === 'fall' ? ['leaf2', 'leaf3', 'bloom'] : ['leaf2', 'snow', 'bloom']
  const paths = color.map(() => '')
  for (const [x, y] of [[-2,15],[2,14],[4,15.8],[6,13.8],[8.6,15],[10,15.8],[13.7,15.5],[20.6,15],[23,14.5],[26,15.8]]) {
    for (let i = 0; i < 19; i++) {
      const angle = i * 2.4 + x
      const [u,v] = p(x + Math.sin(angle) * i * .068, y + Math.cos(angle) * i * .037)
      const size = s * (1 + i % 4 * .22)
      const w = size * (snow ? 4 : season === 'fall' ? 2.8 : 1.2)
      const h = size * (snow ? .66 : 1)
      const dy = h * Math.sin(angle)
      paths[i % color.length] += `M${u},${v}q${w * .55},${dy - h * 2} ${w},${dy}q${-w * .55},${dy + h} ${-w},${-dy}Z`
    }
  }
  return <g opacity={snow ? .52 : .86}>{paths.map((d,i) => <path key={i} d={d} style={fill(color[i])} />)}</g>
})

export function Puddles() {
  const { p, s } = useCam()
  return [[1,17.8,1.3],[5.6,18.1,.8],[9,17.7,1],[13,19.6,1.3],[16.8,16.7,.7],[21,17.8,1.2]].map(([x,y,k],i) => (
    <g key={x} transform={`translate(${p(x,y)}) scale(${s * k})`}>
      <path d="M-40 -4 Q-26 -9 -6 -7 T28 -4 Q43 -3 25 1 L36 3 Q16 8 -3 4 T-28 0 L-19 -2Z" style={fill('sky-bot')} opacity=".38" />
      <path d="M-28 -5h19l6 1h-16ZM6 2h23l-8 1H9Z" style={fill('cloud')} opacity=".7" />
      <ellipse className="w-ripple" rx="9" ry="2.5" stroke="var(--w-cloud)" fill="none" style={{ animationDelay: `${-i * .83}s` }} />
    </g>
  ))
}
