import { useCam, useWorldState } from './iso'

// The sun follows the same arc as the sky. Diffuse light on wet days
// softens both the directional color and the length of cast shadows.
export function lowSun(e, weather) {
  const direct = { clear: 1, wind: .9, cloudy: .4, snow: .27, rain: .2, fog: .12 }[weather] ?? .6
  return direct * Math.max(0, 1 - Math.abs(e - .06) / (e < .06 ? .23 : .36))
}

export function Daylight({ sun, strength }) {
  const { horizon } = useCam()
  const { uid } = useWorldState()
  if (!strength) return null
  const morning = sun.t < .5
  const x = 260 + sun.t * 1080
  return (
    <g pointerEvents="none" opacity={strength}>
      <defs>
        <radialGradient id={`light-${uid}`} gradientUnits="userSpaceOnUse" cx={x} cy={horizon - 52} r="1070">
          <stop stopColor={morning ? '#ffedbc' : '#ffcb80'} stopOpacity={morning ? .4 : .52} />
          <stop offset=".44" stopColor={morning ? '#ffe1ac' : '#ff9452'} stopOpacity=".22" />
          <stop offset="1" stopColor={morning ? '#627dae' : '#513d75'} stopOpacity=".17" />
        </radialGradient>
        <linearGradient id={`mist-${uid}`} x2="0" y2="1">
          <stop stopColor="#e0efff" stopOpacity="0" />
          <stop offset=".48" stopColor="#e0efff" stopOpacity=".21" />
          <stop offset="1" stopColor="#e0efff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#light-${uid})`} />
      {morning && <rect y={horizon - 65} width="1600" height="180" fill={`url(#mist-${uid})`} />}
    </g>
  )
}

// Warm pools on the steps and drive, placed under the vehicle and props.
export function Lamplight({ property }) {
  const { p, s } = useCam()
  const { uid } = useWorldState()
  const { door, house, porch, garage } = property
  return (
    <g style={{ opacity: 'var(--w-glow)' }} fill={`url(#w-glow-${uid})`}>
      {[[door.x, house.y + house.d + porch.depth + 1.3, 64],
        [garage.x + .35, garage.y + garage.d + .55, 39],
        [garage.x + garage.w - .35, garage.y + garage.d + .55, 39]].map(([x,y,r]) => (
        <ellipse key={x} transform={`translate(${p(x,y)})`} rx={r * s} ry={r * s * .4} opacity=".58" />
      ))}
    </g>
  )
}
