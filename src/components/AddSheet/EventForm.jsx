import { useState } from 'react'
import { Field } from '../Modal/Modal'
import Chips from '../Chips/Chips'
import { postForm, saveMessage } from '../../api/saving'
import { requestId } from '../../api/scripts'
import { announceSaved } from '../../api/saved'
import useFamilyData, { announceChange } from '../../family/useFamilyData'
import { eventTitle, pastEvents } from '../../family/add'
import { getMe } from '../../family/device'
import { PEOPLE } from '../../family/household'
import { todayStr } from '../../pages/Recipes/dinnerPlan'

// A calendar event. It isn't shown as added until the calendar has it;
// if that fails, what was typed stays.
export default function EventForm({ day, onDone }) {
  const { data } = useFamilyData()
  const before = pastEvents(data?.calDays, PEOPLE)
  const me = PEOPLE.includes(getMe()) ? getMe() : ''
  const [f, setF] = useState({ title: '', who: me, date: day || todayStr(), start: '', end: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rid] = useState(requestId)
  const set = changes => { setF(s => ({ ...s, ...changes })); setError('') }
  // Choosing an earlier event brings its time and person, where none is set
  function setTitle(title) {
    const old = before.find(e => e.title === title)
    set({ title, ...(old?.start && !f.start ? { start: old.start } : {}), ...(old?.who && f.who === me ? { who: old.who } : {}) })
  }
  const badEnd = f.start && f.end && f.end <= f.start
  const people = f.who.split(',').filter(Boolean)
  async function submit(e) {
    e.preventDefault()
    if (!f.title.trim() || !f.date || badEnd || busy) return
    setBusy(true); setError('')
    try {
      await postForm({ type: 'calendar_event', action: 'add', rid, title: eventTitle(f.title, people), date: f.date, start: f.start, end: f.start ? f.end : '' })
      announceSaved('calendar'); announceChange('calDays')
      onDone()
    } catch (err) {
      setError(/^unhandled: calendar_event/.test(err.message) ? 'Events need the updated Apps Script first' : saveMessage(err))
      setBusy(false)
    }
  }
  return (
    <form className="add-form" onSubmit={submit}>
      <div className="add-row">
        <input className="overlay-input" autoFocus list="add-events" value={f.title} onChange={e => setTitle(e.target.value)} placeholder="What’s happening?" aria-label="Event" enterKeyHint="done" />
        <datalist id="add-events">{before.map(e => <option key={e.title} value={e.title} />)}</datalist>
        <button type="submit" className="overlay-btn submit" disabled={!f.title.trim() || !f.date || badEnd || busy}>{busy ? '…' : 'Add'}</button>
      </div>
      <Field label="Who" group><Chips options={PEOPLE} people multi value={f.who} onChange={v => set({ who: v })} label="Who" /></Field>
      <div className="add-when">
        <Field label="Date"><input className="overlay-input" type="date" value={f.date} onChange={e => set({ date: e.target.value })} /></Field>
        <Field label="Starts"><input className="overlay-input" type="time" value={f.start} onChange={e => set({ start: e.target.value })} /></Field>
        {f.start && <Field label="Ends"><input className="overlay-input" type="time" value={f.end} onChange={e => set({ end: e.target.value })} /></Field>}
      </div>
      {badEnd && <span className="gl-error" role="alert">The end must be after the start</span>}
      {error && <span className="gl-error" role="alert">{error}</span>}
      <span className="hub-field-hint">{`Goes to the family calendar · ${f.start ? (f.end ? 'as timed' : 'one hour') : 'all day'}`}</span>
    </form>
  )
}
