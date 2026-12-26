import { useState } from 'react'
import Modal, { Field } from '../Modal/Modal'
import Chips from '../Chips/Chips'
import Icon from '../Icon/Icon'
import useHubTable from '../../api/useHubTable'
import { announceSaved } from '../../api/saved'
import useFamilyData, { announceChange } from '../../family/useFamilyData'
import { goTo } from '../../utils/intents'
import { addGrocery, addTask } from '../../pages/Unwind/quickAdd'
import { inferCategory } from '../../pages/Unwind/householdRules'
import { categorize } from '../../pages/Unwind/shoppingRules'
import { NoteForm, PollForm } from '../../pages/Glance/Bulletin'
import { PickRecipeModal } from '../../pages/Recipes/WeekPlanner'
import { todayStr, addDays, dayName } from '../../pages/Recipes/dinnerPlan'
import { categoryOf, typeIcon, DINNER_TYPES } from '../../pages/Recipes/recipeCategories'
import { formatTime, str } from '../../pages/Recipes/recipeFields'
import { PEOPLE } from '../../family/household'
import { kindFor } from '../../family/add'
import { getMe } from '../../family/device'
import { viewedDay } from '../../family/viewing'
import { dayShort, dayDate } from '../../pages/Recipes/dinnerPlan'
import EventForm from './EventForm'
import './AddSheet.css'

// ── One way to add anything ───────────────────────────────────────────
// Five everyday things up front; the occasional ones behind "Something
// else". It opens on the one that fits the screen it was opened from, on
// the day being looked at, and for whoever this device belongs to.
// Every save is the one the screen for that thing already uses.
const KINDS = [
  { id: 'grocery', label: 'Grocery', icon: 'cart' },
  { id: 'todo', label: 'To-do', icon: 'check' },
  { id: 'event', label: 'Event', icon: 'calendar' },
  { id: 'dinner', label: 'Dinner', icon: 'utensils' },
  { id: 'note', label: 'Note', icon: 'pin' },
]

const lastList = () => { try { return localStorage.getItem('as_section') } catch { return null } }
export default function AddSheet({ route, date = '', onClose }) {
  // A day picked on screen, or the week being looked at. Past days don't
  // carry over: new things are for today or later.
  const [day] = useState(() => { const d = date || viewedDay(route); return d >= todayStr() ? d : '' })
  const [kind, setKind] = useState(() => kindFor(route, { lastList: lastList(), day: date }))
  // From Wishlists, the wishlist idea is what's wanted: don't make it a hunt
  const [other, setOther] = useState(route === 'wishlists')
  const [form, setForm] = useState('') // '' | 'note' | 'vote' | dinner date
  const shopping = useHubTable('shopping', { key: 'item' })
  const polls = useHubTable('polls')

  if (form === 'note') return <NoteForm note={{}} onClose={onClose} onSaved={() => { announceSaved('bulletin'); onClose() }} />
  if (form === 'vote') {
    return <PollForm onClose={onClose} onSave={p => { polls.add(p)?.then?.(() => { announceSaved('polls'); announceChange('polls') }); onClose() }} />
  }
  if (form) return <Dinner day={form} onClose={onClose} />

  const go = (tab, intent) => { onClose(); goTo(tab, intent) }
  return (
    <Modal title="Add" onClose={onClose} className="add-sheet">
      <div className="add-kinds" role="group" aria-label="What to add">
        {KINDS.map(k => (
          <button key={k.id} type="button" className="add-kind" aria-pressed={kind === k.id} onClick={() => { setKind(k.id); if (k.id === 'note') setForm('note') }}>
            <Icon name={k.icon} size="1.25em" /> {k.label}
          </button>
        ))}
      </div>
      {kind === 'grocery' && <Grocery table={shopping} />}
      {kind === 'todo' && <Todo day={day} onDone={onClose} />}
      {kind === 'event' && <EventForm day={day} onDone={onClose} />}
      {kind === 'dinner' && <DinnerDay day={day} onPick={setForm} />}
      {kind === 'note' && <button type="button" className="overlay-btn submit add-next" onClick={() => setForm('note')}>Write a note</button>}
      {!other ? (
        <button type="button" className="gl-link-btn add-other" onClick={() => setOther(true)}>Something else…</button>
      ) : (
        <div className="add-more" role="group" aria-label="Something else">
          <button type="button" className="hub-chip" onClick={() => setForm('vote')}>Family vote</button>
          <button type="button" className="hub-chip" onClick={() => go('wishlists', PEOPLE.includes(getMe()) ? 'add' : null)}>Wishlist idea</button>
          <button type="button" className="hub-chip" onClick={() => go('unwind', 'inbox')}>Paste something to file</button>
        </div>
      )}
    </Modal>
  )
}

// Stays open, so a few things can be typed one after another
function Grocery({ table }) {
  const [v, setV] = useState('')
  const [said, setSaid] = useState('')
  function submit(e) {
    e.preventDefault()
    const name = addGrocery(table, v)
    if (!name) return
    setV(''); setSaid(`Added ${name} · ${categorize(name)}`)
  }
  // Things bought before and not on the list now
  const before = table.rows.filter(r => !/^yes$/i.test(r.onList || '')).map(r => r.item)
  return (
    <form className="add-form" onSubmit={submit}>
      <div className="add-row">
        <input list="add-bought" className="overlay-input" autoFocus value={v} onChange={e => setV(e.target.value)} placeholder="e.g. 2 milk" aria-label="Grocery item" enterKeyHint="done" />
        <datalist id="add-bought">{before.map(i => <option key={i} value={i} />)}</datalist>
        <button type="submit" className="overlay-btn submit" disabled={!v.trim()}>Add</button>
      </div>
      <span className="hub-field-hint" role="status">{said || 'Goes to Shopping'}</span>
    </form>
  )
}

function Todo({ day, onDone }) {
  const [name, setName] = useState('')
  const [who, setWho] = useState(() => (PEOPLE.includes(getMe()) ? getMe() : ''))
  const tomorrow = addDays(todayStr(), 1)
  const other = day && day !== todayStr() && day !== tomorrow ? `${dayShort(day)} ${dayDate(day)}`.replace(/,/g, '') : ''
  const [when, setWhen] = useState(() => (!day ? '' : day === todayStr() ? 'Today' : day === tomorrow ? 'Tomorrow' : other))
  function submit(e) {
    e.preventDefault()
    if (!name.trim()) return
    const dueDate = when === 'Today' ? todayStr() : when === 'Tomorrow' ? tomorrow : when && when === other ? day : ''
    addTask({ name: name.trim(), who: who.split(',').filter(Boolean).join(', '), dueDate })
    onDone()
  }
  const category = name.trim() && inferCategory(name)
  return (
    <form className="add-form" onSubmit={submit}>
      <div className="add-row">
        <input className="overlay-input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="What needs doing?" aria-label="To-do" enterKeyHint="done" />
        <button type="submit" className="overlay-btn submit" disabled={!name.trim()}>Add</button>
      </div>
      <Field label="Who" group><Chips options={PEOPLE} people multi value={who} onChange={setWho} label="Who" /></Field>
      <Field label="When" group><Chips options={['Today', 'Tomorrow', ...(other ? [other] : [])]} value={when} onChange={setWhen} label="When" /></Field>
      <span className="hub-field-hint">{`Goes to To-dos · ${who || 'anyone'}${category ? ` · ${category}` : ''}`}</span>
    </form>
  )
}

// Which night: tonight, unless it's already late
function DinnerDay({ day, onPick }) {
  const today = todayStr()
  const first = day || (new Date().getHours() >= 20 ? addDays(today, 1) : today)
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i))
  return (
    <div className="add-form">
      <span className="hub-field-label">Which night?</span>
      <div className="add-more" role="group" aria-label="Which night">
        {days.map(d => <button key={d} type="button" className="hub-chip" onClick={() => onPick(d)}>{d === today ? 'Tonight' : d >= addDays(today, 7) ? `${dayName(d)} ${dayDate(d)}` : dayName(d)}</button>)}
      </div>
    </div>
  )
}

function Dinner({ day, onClose }) {
  const { data } = useFamilyData()
  return (
    <PickRecipeModal
      day={day} recipes={data?.recipes || []} dinnerTypes={DINNER_TYPES} categoryOf={categoryOf}
      iconFor={r => typeIcon(r.category)} subFor={r => [categoryOf(r.category), formatTime(r.time), str(r.effort)].filter(Boolean).join(' · ')}
      onClose={onClose}
    />
  )
}
