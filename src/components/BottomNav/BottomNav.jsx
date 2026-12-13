import TabArt from './TabArt'
import { TABS } from '../../tabs'
import './BottomNav.css'

export default function BottomNav({ activeTab, onTabChange }) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      {TABS.map(tab => (
        <button
          key={tab.id}
          className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
          aria-current={activeTab === tab.id ? 'page' : undefined}
          data-tab={tab.id}
          onClick={() => onTabChange(tab.id)}
        >
          <TabArt id={tab.id} />
          <span className="nav-label">{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
