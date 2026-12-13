import Icon from '../Icon/Icon'
const symbols = { glance: 'house', recipes: 'chefHat', unwind: 'inbox', outings: 'mountain', wishlists: 'gift', wrestling: 'medal' }
import { TABS } from '../../tabs'
import './BottomNav.css'

export default function BottomNav({ activeTab, onTabChange }) {
  return (
    <nav className="bottom-nav">
      {TABS.map(tab => (
        <button
          key={tab.id}
          className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
          data-tab={tab.id}
          onClick={() => onTabChange(tab.id)}
        >
          <Icon name={symbols[tab.id]} size="1.42em" strokeWidth={1.8} />
          <span className="nav-label">{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
