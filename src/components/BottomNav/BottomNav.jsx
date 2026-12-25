import TabArt from './TabArt'
import Icon from '../Icon/Icon'
import { PLACES, ROUTES } from '../../tabs'
import './BottomNav.css'

// Four places, with Add in the middle where a thumb finds it
export default function BottomNav({ route, onOpen, onAdd }) {
  const place = ROUTES[route].place
  const tab = p => (
    <button
      key={p.id}
      className={`nav-tab ${place === p.id ? 'active' : ''}`}
      aria-current={place === p.id ? 'page' : undefined}
      data-tab={p.id}
      onClick={() => onOpen(p.route)}
    >
      <TabArt id={p.art} />
      <span className="nav-label">{p.label}</span>
    </button>
  )
  return (
    <nav className="bottom-nav" aria-label="Main">
      {PLACES.slice(0, 2).map(tab)}
      <button type="button" className="nav-add" onClick={onAdd}>
        <Icon name="plus" size="1.3em" />
        <span className="nav-label">Add</span>
      </button>
      {PLACES.slice(2).map(tab)}
    </nav>
  )
}
