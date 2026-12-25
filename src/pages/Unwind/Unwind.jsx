import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import { useIntent, goTo } from '../../utils/intents'
import useFamilyContext from '../../family/useFamilyContext'
import Inbox from './Inbox'
import Household from './Household'
import Shopping from './Shopping'
import Reference from './Reference'
import UnwindPanel from './UnwindPanel'
import './Unwind.css'

// ── The household's panels ────────────────────────────────────────────
// One page serves four screens (tabs.js):
//   lists      To-dos and Shopping, switched at the top
//   watch      what to watch or do tonight (Family)
//   inbox      hand Home Base something; it files it (Settings)
//   reference  the house's memory (Settings)
// Every panel stays mounted (hidden), so switching is instant and a quick
// action from elsewhere can still reach its dialog. The last list open is
// remembered on this device.
const LISTS = [
  { id: 'household', label: 'To-dos', icon: 'check' },
  { id: 'shopping', label: 'Shopping', icon: 'basket' },
]
const readList = () => { try { return localStorage.getItem('as_section') === 'shopping' ? 'shopping' : 'household' } catch { return 'household' } }
const PANEL = { watch: 'unwind', inbox: 'inbox', reference: 'reference' }

export default function Unwind({ view = 'lists', onWaiting }) {
  const [list, setList] = useState(readList)
  const { ctx } = useFamilyContext()
  const pick = id => { setList(id); try { localStorage.setItem('as_section', id) } catch { /* private mode */ } }
  useIntent('unwind', intent => {
    const to = intent?.startsWith('from-recipe:') ? 'shopping' : { 'add-task': 'household', 'add-grocery': 'shopping' }[intent]
    if (to) pick(to)
    return false // the section itself still handles it
  })
  const section = PANEL[view] || list
  return (
    <div className="as-page" data-section={section}>
      {view === 'lists' && (
        <nav className="as-switch is-lists" aria-label="Lists">
          {LISTS.map(s => (
            <button key={s.id} className={`as-switch-btn${section === s.id ? ' is-on' : ''}`} aria-pressed={section === s.id} onClick={() => pick(s.id)}>
              <Icon name={s.icon} size="1.05em" /> {s.label}
            </button>
          ))}
          {ctx.tourney && ctx.tourney.state !== 'after' && (
            <button className="as-switch-btn" onClick={() => goTo('wrestling', `prep:${ctx.tourney.t.key}`)}>
              <Icon name="backpack" size="1.05em" /> Packing
            </button>
          )}
        </nav>
      )}
      <div className="as-col as-col-inbox"><Inbox onReview={onWaiting} /></div>
      <div className="as-col as-col-household"><Household /></div>
      <div className="as-col as-col-shopping"><Shopping /></div>
      <div className="as-col as-col-reference"><Reference /></div>
      <div className="as-col as-col-unwind"><UnwindPanel /></div>
    </div>
  )
}
