import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import { useIntent } from '../../utils/intents'
import Inbox from './Inbox'
import Household from './Household'
import Shopping from './Shopping'
import Reference from './Reference'
import UnwindPanel from './UnwindPanel'
import './Unwind.css'

// ── And Stuff: the household's workspace ──────────────────────────────
// Five workspaces, one open at a time with a compact bar to the others:
//   Inbox       hand Home Base something; it reads it and files it
//   Household   responsibilities, projects, maintenance, someday
//   Shopping    groceries and household purchases (fast capture, store mode)
//   Reference   the house's memory (paint, models, manuals, how-tos)
//   Unwind      what to watch or do tonight
// Every section stays mounted (hidden) so switching is instant and a quick
// action from another tab can still reach its dialog. The last one open is
// remembered on this device; the Inbox opens first when something is
// waiting there.
const SECTIONS = [
  { id: 'inbox', label: 'Inbox', icon: 'inbox' },
  { id: 'household', label: 'Household', icon: 'check' },
  { id: 'shopping', label: 'Shopping', icon: 'basket' },
  { id: 'reference', label: 'Reference', icon: 'book' },
  { id: 'unwind', label: 'Unwind', icon: 'film' },
]
const readSection = () => { try { const s = localStorage.getItem('as_section'); return SECTIONS.some(x => x.id === s) ? s : 'household' } catch { return 'household' } }

export default function Unwind() {
  const [section, setSection] = useState(readSection)
  const [waiting, setWaiting] = useState(0)
  const pick = id => { setSection(id); try { localStorage.setItem('as_section', id) } catch { /* private mode */ } }
  useIntent('unwind', intent => {
    const to = intent?.startsWith('from-recipe:') ? 'shopping' : { 'add-task': 'household', 'add-grocery': 'shopping', watch: 'unwind', inbox: 'inbox', reference: 'reference' }[intent]
    if (to) pick(to)
    return false // the section itself still handles it
  })
  return (
    <div className="as-page" data-section={section}>
      <nav className="as-switch" aria-label="And Stuff sections">
        {SECTIONS.map(s => (
          <button key={s.id} className={`as-switch-btn${section === s.id ? ' is-on' : ''}`} aria-pressed={section === s.id} onClick={() => pick(s.id)}>
            <Icon name={s.icon} size="1.05em" /> {s.label}
            {s.id === 'inbox' && waiting > 0 && <span className="as-count" aria-label={`${waiting} waiting`}>{waiting}</span>}
          </button>
        ))}
      </nav>
      <div className="as-col as-col-inbox"><Inbox onReview={setWaiting} /></div>
      <div className="as-col as-col-household"><Household /></div>
      <div className="as-col as-col-shopping"><Shopping /></div>
      <div className="as-col as-col-reference"><Reference /></div>
      <div className="as-col as-col-unwind"><UnwindPanel /></div>
    </div>
  )
}
