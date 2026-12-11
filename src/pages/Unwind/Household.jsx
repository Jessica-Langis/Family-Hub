import { useState, useEffect, useCallback, useMemo } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import Icon from '../../components/Icon/Icon'
import PersonTag from '../../components/PersonTag/PersonTag'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import { SCRIPTS, apiFetch, toArr, requestId } from '../../api/scripts'
import { announceChange } from '../../family/useFamilyData'
import { useIntent } from '../../utils/intents'
import { appNow } from '../../scene/sky'
import {
  CATEGORIES, inferCategory, categoryOf, SCENE_TAGS, sceneOf, FREQUENCIES, SEASONS,
  parseSubtasks, encodeSubtasks, groupTasks, isDoneNow,
} from './householdRules'
import { Section } from './unwindShared'

// ── Household: the family's to-do list, sorted for you ─────────────────
// Type a task and press Enter — that's all it takes. Open one for the
// rest (who, a date, a repeat, a season, a category, steps, what it shows
// in the neighborhood). Tasks sort themselves into Due Soon, Upcoming,
// Someday, Recurring and Completed (see householdRules.js).
const PEOPLE = ['Mom', 'Dad', 'Tori', 'Nova']
const FILTERS = ['Everyone', ...PEOPLE, 'Anyone']

// Throws if the sheet refused it (the task was changed or removed on
// another device) or it couldn't be sent
async function postChore(fields) {
  const fd = new FormData()
  fd.append('type', 'chores')
  Object.entries(fields).forEach(([k, v]) => fd.append(k, v ?? ''))
  const res = await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd }).then(r => r.json()).catch(() => ({ error: "Couldn't save — check the connection and try again" }))
  if (res?.error) throw new Error(res.error)
  return res
}
// Which task a change is for: its ID, plus the row and name for a script
// from before task IDs
const which = t => ({ uid: t.uid || '', idx: t.id, expectName: t.name })
const full = t => ({ name: t.name, who: t.who || '', frequency: t.frequency || '', dueDate: t.dueDate || '', notes: t.notes || '', category: t.category || '', season: t.season || '', subtasks: t.subtasks || '', scene: t.scene || '' })

export default function Household() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [who, setWho] = useState('Everyone')
  const [quick, setQuick] = useState('')
  const [editing, setEditing] = useState(null) // a task, or {} for a new one
  const now = appNow()

  const load = useCallback(async () => {
    try {
      const data = await apiFetch(`${SCRIPTS.CHORES}?type=chores`).then(r => r.json())
      setTasks(toArr(data))
    } catch (e) { console.error('chores load', e) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  const changed = () => { load(); announceChange('chores') }

  // "Add a Task" from At a Glance
  useIntent('unwind', intent => { if (intent !== 'add-task') return false; setEditing({}); return true })

  const groups = useMemo(() => groupTasks(tasks, now, who === 'Everyone' ? '' : who),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, who, Math.floor(now.getTime() / 60000)])

  async function addQuick(e) {
    e.preventDefault()
    const name = quick.trim()
    if (!name) return
    setQuick('')
    // Shows straight away, marked as saving until the sheet has it
    const t = { id: -Date.now(), pending: true, name, who: PEOPLE.includes(who) ? who : '', category: inferCategory(name) }
    setTasks(ts => [...ts, t])
    try { await postChore({ action: 'add', rid: requestId(), ...full(t) }) }
    catch (err) { console.warn('chores add', err.message) }
    finally { changed() }
  }

  async function toggle(t) {
    if (t.pending) return // still being added
    const doneNow = isDoneNow(t, now)
    setTasks(ts => ts.map(x => (x.id === t.id ? { ...x, done: !doneNow, completedAt: !doneNow ? new Date().toISOString() : '' } : x)))
    try { await postChore({ action: 'toggle', ...which(t), done: String(!doneNow) }) }
    catch (err) { console.warn('chores toggle', err.message) }
    finally { changed() }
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
      <PanelHeader title="Household" actions={<button className="add-btn" onClick={() => setEditing({})}><Icon name="plus" size="1em" /> Task</button>} />
      <div className="as-filters" role="group" aria-label="Whose tasks">
        {FILTERS.map(f => <button key={f} className={`as-chip${who === f ? ' is-on' : ''}`} data-person={PEOPLE.includes(f) ? f.toLowerCase() : undefined} onClick={() => setWho(f)}>{f}</button>)}
      </div>
      <form className="as-quick" onSubmit={addQuick}>
        <Icon name="plus" size="1em" />
        <input className="as-input" placeholder="Add a task and press Enter" value={quick} onChange={e => setQuick(e.target.value)} aria-label="New task" />
      </form>
      <div className="as-scroll" data-fit-scroll>
        {loading && <div className="as-empty">Loading…</div>}
        <Section id="hh-due" title="Due Soon" count={groups.dueSoon.length} tone="accent" empty="Nothing pressing">{groups.dueSoon.map(row)}</Section>
        <Section id="hh-upcoming" title="Upcoming" count={groups.upcoming.length} empty="Nothing scheduled">{groups.upcoming.map(row)}</Section>
        <Section id="hh-someday" title="Someday" count={groups.someday.length} empty="Projects and ideas without a date go here">{groups.someday.map(row)}</Section>
        <Section id="hh-recurring" title="Recurring" count={groups.recurring.length} defaultOpen={false} empty="No repeating tasks">{groups.recurring.map(row)}</Section>
        <Section id="hh-done" title="Completed" count={groups.completed.length} defaultOpen={false} empty="Nothing finished yet">{groups.completed.slice(0, 40).map(row)}</Section>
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
    catch (err) { setError(/another device/i.test(err.message) ? err.message : "Couldn't save — try again"); setBusy(false) }
  }
  const remove = () => attempt(() => postChore({ action: 'delete', ...which(task) }))
  const reopen = () => attempt(() => postChore({ action: 'toggle', ...which(task), done: 'false' }))

  return (
    <Modal title={isNew ? 'New task' : 'Task'} onClose={onClose}
      actions={<>
        {!isNew && (confirm
          ? <button className="overlay-btn danger" onClick={remove} disabled={busy}>Delete for good</button>
          : <button className="overlay-btn cancel" style={{ color: '#e07070' }} onClick={() => setConfirm(true)}>Delete</button>)}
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
