import { ROUTES, SECTIONS, placeLabel } from '../../tabs'
import './SectionBar.css'

// The screens inside a place (Week, Family) or Settings
export default function SectionBar({ route, onOpen, counts = {} }) {
  const place = ROUTES[route].place
  const list = SECTIONS[place]
  if (!list) return null
  return (
    <nav className="section-bar" aria-label={`${placeLabel(place)} screens`}>
      {list.map(id => (
        <button key={id} type="button" className={`section-btn${id === route ? ' is-on' : ''}`} aria-current={id === route ? 'page' : undefined} onClick={() => onOpen(id)}>
          {ROUTES[id].label}
          {counts[id] > 0 && <span className="as-count" aria-label={`${counts[id]} waiting`}>{counts[id]}</span>}
        </button>
      ))}
    </nav>
  )
}
