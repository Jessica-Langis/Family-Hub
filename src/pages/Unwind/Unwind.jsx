import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import { useIntent } from '../../utils/intents'
import Household from './Household'
import Shopping from './Shopping'
import UnwindPanel from './UnwindPanel'
import './Unwind.css'

// ── And Stuff — looking after everyday life, and enjoying it ───────────
// Three columns on a wider screen: Household (the to-do list, sorted for
// you), Shopping (the family's list, beyond groceries) and Unwind (what
// sounds fun tonight). On a phone, one at a time, picked from the bar at
// the top. Calendar events live on At a Glance and Wrestling, so this tab
// no longer repeats them; reading lists moved out of the Family Hub (the
// Books sheet is untouched).
const SECTIONS = [
  { id: 'household', label: 'Household', icon: 'check' },
  { id: 'shopping', label: 'Shopping', icon: 'basket' },
  { id: 'unwind', label: 'Unwind', icon: 'film' },
]
const readSection = () => { try { return localStorage.getItem('as_section') || 'household' } catch { return 'household' } }

export default function Unwind() {
  const [section, setSection] = useState(readSection)
  const pick = id => { setSection(id); try { localStorage.setItem('as_section', id) } catch { /* private mode */ } }
  // On a phone, a quick action brings up the right section
  useIntent('unwind', intent => {
    const to = { 'add-task': 'household', 'add-grocery': 'shopping', watch: 'unwind' }[intent]
    if (to) pick(to)
    return false // the section itself still handles it
  })
  return (
    <div className="as-page" data-section={section}>
      <nav className="as-switch" aria-label="And Stuff sections">
        {SECTIONS.map(s => (
          <button key={s.id} className={`as-switch-btn${section === s.id ? ' is-on' : ''}`} aria-pressed={section === s.id} onClick={() => pick(s.id)}>
            <Icon name={s.icon} size="1.05em" /> {s.label}
          </button>
        ))}
      </nav>
      <div className="as-col as-col-household"><Household /></div>
      <div className="as-col as-col-shopping"><Shopping /></div>
      <div className="as-col as-col-unwind"><UnwindPanel /></div>
    </div>
  )
}
