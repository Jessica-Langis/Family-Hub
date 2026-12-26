import { getMe } from '../../family/device'
import { PEOPLE } from '../../family/household'
import { useState, useCallback, useMemo, useEffect } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import Icon from '../../components/Icon/Icon'
import PersonTag from '../../components/PersonTag/PersonTag'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import { SCRIPTS, getList, requestId } from '../../api/scripts'
import { postForm, saveMessage, reportSaveFailure } from '../../api/saving'
import { removeLater, useHidden } from '../../api/undo'
import useLoader from '../../api/useLoader'
import { onSaved as onSavedElsewhere, announceSaved } from '../../api/saved'
import { announceChange } from '../../family/useFamilyData'
import { useIntent } from '../../utils/intents'
import { appNow } from '../../scene/sky'
import useCompact from '../../hooks/useCompact'
import {
  CATEGORIES, inferCategory, categoryOf, SCENE_TAGS, sceneOf, FREQUENCIES, SEASONS,
  parseSubtasks, encodeSubtasks, groupTasks, isDoneNow, LENSES, lensOf, roomOf,
} from './householdRules'
import { Section } from './unwindShared'

// ── Household: the family's to-do list, sorted for you ─────────────────
// Type a task and press Enter — that's all it takes. Open one for the
// rest (who, a date, a repeat, a season, a category, steps, what it shows
// in the neighborhood). Tasks sort themselves into Due Soon, Upcoming,
// Someday, Recurring and Completed (see householdRules.js).

// Throws (a SaveError) if the sheet refused it or it couldn't be sent
const postChore = fields => postForm({ type: 'chores', ...fields })
// Which task a change is for: its ID (the script refuses a change without one)
const which = t => ({ uid: t.uid || '' })
const full = t => ({ name: t.name, who: t.who || '', frequency: t.frequency || '', dueDate: t.dueDate || '', notes: t.notes || '', category: t.category || '', season: t.season || '', subtasks: t.subtasks || '', scene: t.scene || '' })

export default function Household() {
  const fetchTasks = useCallback(() => getList(`${SCRIPTS.CHORES}?type=chores`), [])
  const { data: allTasks, setData: setTasks, status, loadedAt, reload: load } = useLoader(fetchTasks, [])
  const [who, setWho] = useState(() => getMe() || 'Everyone') // whoever this screen belongs to
  const [lens, setLens] = useState('')
  const [room, setRoom] = useState('')
  const [quick, setQuick] = useState('')
  const [editing, setEditing] = useState(null) // a task, or {} for a new one
  // A phone keeps the kind and room filters behind one button
  const compact = useCompact()
  const [filtering, setFiltering] = useState(false)
  const now = appNow()
  const hidden = useHidden()
  const tasks = useMemo(() => (hidden.size ? allTasks.filter(t => !hidden.has(`chores:${t.uid}`)) : allTasks), [allTasks, hidden])

  const changed = () => { load(); announceChange('chores') }
  useEffect(() => onSavedElsewhere('chores', load), [load])

  // "Add a Task" from At a Glance
  useIntent('unwind', intent => { if (intent !== 'add-task') return false; setEditing({}); return true })

  // Four kinds of work (Responsibilities, Projects, Maintenance, Someday),
  // and the room a task is about, are read from the tasks themselves
  const lensCounts = useMemo(() => Object.fromEntries(LENSES.map(l => [l, tasks.filter(t => !isDoneNow(t, now) && lensOf(t) === l).length])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, Math.floor(now.getTime() / 60000)])
  const rooms = useMemo(() => [...new Set(tasks.map(roomOf).filter(Boolean))].sort(), [tasks])
  const groups = useMemo(() => groupTasks(tasks.filter(t => (!lens || lensOf(t) === lens) && (!room || roomOf(t) === room)), now, who === 'Everyone' ? '' : who),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, who, lens, room, Math.floor(now.getTime() / 60000)])

  async function addQuick(e) {
    e.preventDefault()
    const name = quick.trim()
    if (!name) return
    setQuick('')
    // Shows straight away, marked as saving until the sheet has it
    const t = { id: -Date.now(), pending: true, name, who: PEOPLE.includes(who) ? who : '', category: inferCategory(name) }
    setTasks(ts => [...ts, t])
    // Retry sends the same request ID, so it can't add the task twice
    const rid = requestId()
    const send = () => postChore({ action: 'add', rid, ...full(t) }).finally(changed)
    send().catch(err => reportSaveFailure(err, send))
  }

  async function toggle(t) {
    if (t.pending) return // still being added
    const doneNow = isDoneNow(t, now)
    setTasks(ts => ts.map(x => (x.id === t.id ? { ...x, done: !doneNow, completedAt: !doneNow ? new Date().toISOString() : '' } : x)))
    const send = () => postChore({ action: 'toggle', ...which(t), done: String(!doneNow) }).finally(changed)
    send().catch(err => reportSaveFailure(err, send))
  }

  const row = t => {
    const subs = parseSubtasks(t.subtasks)
    return (
      <div key={t.id} className={`hh-task${t.doneNow ? ' is-done' : ''}${t.late ? ' is-late' : ''}${t.pending ? ' is-pending' : ''}`}>
        <button className="hh-check" aria-label={t.doneNow ? `Reopen ${t.name}` : `Done: ${t.name}`} aria-pressed={!!t.doneNow} onClick={() => toggle(t)} disabled={t.pending}>
          {t.doneNow && <Icon name="check" size="0.9em" />}
        </button>
        <button className="hh-task-body" onClick={() => setEditing(t)} disabled={t.pending} title={t.pending ? 'Saving…' : undefined}>
          <span className="hh-task-name">{t.name}</span>
          <span className="hh-task-meta">
            {t.who ? String(t.who).split(/\s*(?:,|&|and)\s*/).filter(Boolean).map(w => <PersonTag key={w} name={w} />) : <span className="hh-anyone">Anyone</span>}
            {t.when && <span className={`hh-when${t.late ? ' is-late' : ''}`}>{t.when}</span>}
            {subs.length > 0 && <span className="hh-subcount">{subs.filter(s => s.done).length}/{subs.length} steps</span>}
            <span className="hh-cat">{categoryOf(t)}</span>
          </span>
        </button>
      </div>
    )
  }

  return (
    <Panel className="as-panel as-household">
      <PanelHeader title="To-dos" note={<AsOf source="chores" at={loadedAt} />} actions={<>
        {compact && <button className="add-btn" aria-expanded={filtering} onClick={() => setFiltering(f => !f)}><Icon name="list" size="1em" /> {[lens, room].filter(Boolean).join(' · ') || 'Filter'}</button>}
        <button className="add-btn" onClick={() => setEditing({})}><Icon name="plus" size="1em" /> Task</button>
      </>} />
      <div className="as-filters" role="group" aria-label="Whose tasks">
        {['Everyone', ...PEOPLE, 'Anyone'].map(f => <button key={f} className={`as-chip${who === f ? ' is-on' : ''}`} data-person={PEOPLE.includes(f) ? f.toLowerCase() : undefined} onClick={() => setWho(f)}>{f}</button>)}
      </div>
      {(!compact || filtering) && <div className="as-filters" role="group" aria-label="Kind of work">
        <button className={`as-chip${!lens ? ' is-on' : ''}`} onClick={() => setLens('')}>All</button>
        {LENSES.map(l => <button key={l} className={`as-chip${lens === l ? ' is-on' : ''}`} onClick={() => setLens(lens === l ? '' : l)}>{l}{lensCounts[l] ? ` (${lensCounts[l]})` : ''}</button>)}
        {rooms.length > 0 && (
          <select className="as-select" value={room} onChange={e => setRoom(e.target.value)} aria-label="Room">
            <option value="">Any room</option>{rooms.map(r => <option key={r}>{r}</option>)}
          </select>
        )}
      </div>}
      <form className="as-quick" onSubmit={addQuick}>
        <Icon name="plus" size="1em" />
        <input className="as-input" placeholder="Add a task and press Enter" value={quick} onChange={e => setQuick(e.target.value)} aria-label="New task" />
      </form>
      <div className="as-scroll" data-fit-scroll>
        {status === 'loading' && <div className="as-empty">Loading…</div>}
        {status === 'error' && <div className="as-empty" role="alert">Couldn't load the tasks — <button className="gl-link-btn" onClick={load}>try again</button></div>}
        {(status !== 'error' || tasks.length > 0) && <>
        <Section id="hh-due" title="Due Soon" count={groups.dueSoon.length} tone="accent" empty="Nothing pressing">{groups.dueSoon.map(row)}</Section>
        {(!compact || groups.upcoming.length > 0) && <Section id="hh-upcoming" title="Upcoming" count={groups.upcoming.length} empty="Nothing scheduled">{groups.upcoming.map(row)}</Section>}
        {(!compact || groups.someday.length > 0) && <Section id="hh-someday" title="Someday" count={groups.someday.length} empty="Projects and ideas without a date go here">{groups.someday.map(row)}</Section>}
        <Section id="hh-recurring" title="Recurring" count={groups.recurring.length} defaultOpen={false} empty="No repeating tasks">{groups.recurring.map(row)}</Section>
        <Section id="hh-done" title="Completed" count={groups.completed.length} defaultOpen={false} empty="Nothing finished yet">{groups.completed.slice(0, 40).map(row)}</Section>
        </>}
      </div>
      {editing && <TaskForm task={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed() }} />}
    </Panel>
  )
}

// ── Add or edit a task: just a name is enough; everything else optional ──
function TaskForm({ task, onClose, onSaved }) {
  const isNew = !task.id
  // One request ID while the form is open: pressing Add again after a
  // slow or failed save can't add the task twice
  const [rid] = useState(requestId)
  const [error, setError] = useState('')
  const [f, setF] = useState(() => ({ ...full({ name: '', ...task }), steps: parseSubtasks(task.subtasks) }))
  const [more, setMore] = useState(!isNew)
  const [step, setStep] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const auto = inferCategory(f.name)

  async function save() {
    if (!f.name.trim()) return
    setBusy(true); setError('')
    const fields = { ...full({ ...f, name: f.name.trim(), category: f.category || auto }), subtasks: encodeSubtasks(f.steps) }
    // An edit sends only what changed, so someone else's change to another
    // part of the task isn't undone
    const was = { ...full(task), subtasks: task.subtasks || '' }
    const changedFields = Object.fromEntries(Object.entries(fields).filter(([k, v]) => String(v ?? '') !== String(was[k] ?? '')))
    if (!isNew && !Object.keys(changedFields).length) { onClose(); return }
    await attempt(() => postChore(isNew ? { action: 'add', rid, ...fields } : { action: 'update', ...which(task), ...changedFields }))
  }
  async function attempt(run) {
    setBusy(true); setError('')
    try { await run(); onSaved() }
    catch (err) { setError(saveMessage(err)); setBusy(false) }
  }
  const remove = () => {
    const fields = { action: 'delete', ...which(task) }
    const send = () => postChore(fields).then(() => { announceSaved('chores'); announceChange('chores') })
    removeLater({ keys: [`chores:${task.uid}`], label: `Removed ${task.name}`, commit: () => send().catch(e => reportSaveFailure(e, send)) })
    onClose()
  }
  const reopen = () => attempt(() => postChore({ action: 'toggle', ...which(task), done: 'false' }))

  return (
    <Modal title={isNew ? 'New task' : 'Task'} onClose={onClose}
      actions={<>
        {!isNew && (confirm
          ? <button className="overlay-btn danger" onClick={remove} disabled={busy}>Yes, remove</button>
          : <button className="overlay-btn cancel" style={{ color: 'var(--danger)' }} onClick={() => setConfirm(true)}>Delete</button>)}
        {!isNew && task.doneNow && <button className="overlay-btn cancel" onClick={reopen} disabled={busy}>Reopen</button>}
        <button className="overlay-btn submit" onClick={save} disabled={busy || !f.name.trim()}>{isNew ? 'Add' : 'Save'}</button>
      </>}>
      {error && <div className="gl-error" role="alert">{error}</div>}
      <Field label="Task"><input className="overlay-input" autoFocus value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Clean out the gutters" onKeyDown={e => e.key === 'Enter' && save()} /></Field>
      <Field label="Who" group hint="None picked = anyone can claim it"><Chips options={PEOPLE} people multi value={String(f.who).split(/\s*(?:,|&)\s*/).filter(Boolean).join(',')} onChange={v => set('who', v.split(',').filter(Boolean).join(', '))} label="Who" /></Field>
      <div className="as-form-row">
        <Field label="Due (optional)"><input className="overlay-input" type="date" value={f.dueDate} onChange={e => set('dueDate', e.target.value)} /></Field>
        <Field label="Repeats">
          <select className="overlay-input" value={f.frequency} onChange={e => set('frequency', e.target.value)}>
            {FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      {!more ? (
        <button type="button" className="gl-link-btn" onClick={() => setMore(true)}><Icon name="plus" size="1em" /> Notes, season, category, steps</button>
      ) : (
        <>
          <Field label="Notes"><textarea className="overlay-input" rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} style={{ resize: 'none' }} /></Field>
          <Field label="Season (comes back each year)" group><Chips options={SEASONS} value={f.season} onChange={v => set('season', v)} label="Season" /></Field>
          <Field label={`Category${!f.category && auto ? ` (looks like ${auto})` : ''}`} group><Chips options={CATEGORIES} value={f.category} onChange={v => set('category', v)} label="Category" /></Field>
          <Field label="Steps">
            {f.steps.map((s, i) => (
              <label key={i} className="as-step">
                <input type="checkbox" checked={s.done} onChange={e => set('steps', f.steps.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))} />
                <span className={s.done ? 'is-done' : ''}>{s.text}</span>
                <button type="button" className="as-x" aria-label={`Remove ${s.text}`} onClick={() => set('steps', f.steps.filter((_, j) => j !== i))}><Icon name="x" size="0.9em" /></button>
              </label>
            ))}
            <input className="overlay-input" placeholder="Add a step and press Enter" value={step} onChange={e => setStep(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && step.trim()) { e.preventDefault(); set('steps', [...f.steps, { done: false, text: step.trim() }]); setStep('') } }} />
          </Field>
          <Field label={`In the neighborhood${!f.scene && sceneOf(f) ? ` (looks like: ${SCENE_TAGS.find(s => s[0] === sceneOf(f))?.[1]})` : ''}`}>
            <select className="overlay-input" value={f.scene} onChange={e => set('scene', e.target.value)}>
              <option value="">{sceneOf({ name: f.name }) ? 'Automatic' : 'Nothing'}</option>
              {SCENE_TAGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
        </>
      )}
    </Modal>
  )
}
