import { useCam } from './iso'

// A high veil, scattered cumulus and the low banks that gather in wet weather.
const forms = [
  'M-155 3Q-96 1 -60 -8T25 -13Q56 -14 82 -6L153 -1Q116 4 49 3Q-75 10 -155 3 M-83 11Q-18 7 38 9L-30 13Z',
  'M-134 6Q-119 -2 -83 -2Q-67 -16 -41 -13Q-24 -39 3 -33Q27 -32 38 -16Q62 -21 76 -7Q105 -9 125 4Q23 15 -134 6 M92 10L151 8Q134 13 92 10Z',
  'M-165 1L-121 -4Q-95 -16 -69 -12Q-44 -31 -10 -20Q14 -22 24 -12Q69 -14 79 -5L164 2Q51 12 -165 1 M-108 11L-50 8L10 12Z',
]
const layers = [
  // form, height as a fraction of the horizon, scale, seconds, resting x
  [0, .52, 1.25, 330, 320], [1, .47, .84, 255, 1170], [2, .34, .92, 295, 710],
  [1, .54, 1.26, 230, 1500], [2, .46, 1.9, 285, 110], [0, .39, 2.1, 310, 950],
]
const count = { clear: 3, wind: 4, cloudy: 6, rain: 6, snow: 6, fog: 3 }

export function Clouds({ uid, weather, epoch }) {
  const { horizon } = useCam()
  return (
    <g>
      <defs>
        <linearGradient id={`w-cloud-${uid}`} x2="0" y2="1">
          <stop style={{ stopColor: 'var(--w-cloud)' }} />
          <stop offset="1" style={{ stopColor: 'var(--w-cloud2)' }} />
        </linearGradient>
      </defs>
      {layers.slice(0, count[weather] ?? 3).map(([form, y, scale, period, x], i) => (
        <g key={i} className="w-cloud" opacity={form === 0 ? .48 : .82}
          style={{ '--rest-x': `${x}px`, animationDuration: `${period}s`, animationDelay: `${-(epoch % period)}s` }}>
          <path d={forms[form]} transform={`translate(0 ${horizon * y}) scale(${scale})`} fill={`url(#w-cloud-${uid})`} />
        </g>
      ))}
    </g>
  )
}

// A brief flyover, with the birds alternating wingbeats and gliding.
export function Flock({ epoch }) {
  return (
    <g className="w-flock" fill="#14263c" style={{ animationDelay: `${-(epoch % 150)}s` }}>
      {[[0, 0], [-24, -10], [-47, -18], [-28, 9], [-56, 17]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${1 - i * .045})`}>
          <path d="M-5 0Q-3 2 2 1L6 0Q6 -1 4 -1L0 0Z" />
          <path className="w-wings" style={{ animationDelay: `${-i * .34}s` }}
            d="M0 1Q-3 -4 -10 -5Q-3 -6 0 -2Q3 -6 9 -5Q3 -4 0 1" />
        </g>
      ))}
    </g>
  )
}

// Local to the mailbox, keeping the same landing spot in both street views.
export function Magpie({ epoch }) {
  return (
    <g transform="translate(-2 -40)">
      <g className="w-magpie" fill="#162433" style={{ animationDelay: `${-(epoch % 180)}s` }}>
        <path d="M-3 -6L-3 0H0M2 -5V0H5" fill="none" stroke="#263342" strokeWidth="1.2" />
        <path d="M-6 -10L-29 -4L-30 -1L-7 -5Z" fill="#194352" />
        <path d="M-11 -8Q-3 -18 7 -13Q12 -5 3 -3Q-4 -2 -11 -8" />
        <path d="M-7 -7Q0 -12 5 -4Q-2 -1 -7 -7" fill="#f8f6ea" />
        <g className="w-peek" style={{ animationDelay: 'inherit' }}>
          <circle cx="6" cy="-13" r="5" />
          <path d="M9 -15L17 -12L9 -12Z" />
          <circle cx="8" cy="-14" r=".85" fill="white" />
        </g>
        <path d="M2 -11Q-3 -15 -14 -6Q-1 -7 2 -11" fill="#387890" />
        <path d="M1 -12Q-2 -15 -8 -10L-2 -10Z" fill="white" />
        <g className="w-flight" style={{ animationDelay: 'inherit' }}>
          <path d="M1 -10Q-2 -23 -21 -27L-16 -22L-20 -23Q-10 -7 1 -10" />
          <path d="M0 -11L-9 -21L-13 -20L-5 -11Z" fill="#fff" />
        </g>
      </g>
    </g>
  )
}
