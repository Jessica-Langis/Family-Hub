import { useState } from 'react'
import Panel, { PanelHeader } from '../Panel/Panel'
import FitList from '../FitList/FitList'
import EmptyState from '../EmptyState/EmptyState'
import Icon from '../Icon/Icon'
import PersonTag from '../PersonTag/PersonTag'
import Modal, { Field } from '../Modal/Modal'
import Chips from '../Chips/Chips'
import useHubTable from '../../api/useHubTable'
import { EVENT_PEOPLE, dateParts, getDayDiff, normalizeDate } from '../../utils/calendar'
import './CraftQueue.css'

// ── Craft requests — "can you make me…" for the embroidery machine and
// the vinyl cutter ─────────────────────────────────────────────────────
// Anyone adds a request; it starts as Requested. Approve or decline it,
// then mark it done once it's made. Open shows what's waiting (requests
// needing a yes or no first); Finished shows done and declined ones.
// Saved in the CraftRequests sheet tab.
const MACHINES = ['Embroidery', 'Vinyl cutter', 'Not sure']
const STATUSES = ['Requested', 'Approved', 'Done', 'Declined']
const isOpen = r => !r.status || r.status === 'Requested' || r.status === 'Approved'
const ORDER = { Requested: 0, '': 0, Approved: 1, Done: 2, Declined: 3 }
const mmdd = ds => { const d = normalizeDate(ds); return d ? `${d.getMonth() + 1}/${d.getDate()}` : '' }

function byQueue(a, b) {
  return (ORDER[a.status] ?? 0) - (ORDER[b.status] ?? 0)
    // Soonest "needed by" first; no date goes after any date
    || (a.neededBy || '9999').localeCompare(b.neededBy || '9999')
    || (a.requested || '').localeCompare(b.requested || '')
}

export default function CraftQueue() {
  const table = useHubTable('crafts', { identity: ['item', 'who', 'requested'] })
  const [view, setView] = useState('Open')
  const [editing, setEditing] = useState(null) // a request, or {} for a new one
  const open = table.rows.filter(isOpen)
  const list = (view === 'Open' ? open : table.rows.filter(r => !isOpen(r))).sort(byQueue)
  const waiting = open.filter(r => !r.status || r.status === 'Requested').length
  const setStatus = (r, status) => table.update(r, { status })

  return (
    <Panel className="craft-panel">
      <PanelHeader
        title="Craft Requests"
        badge={table.saveError
          ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span>
          : waiting ? `${waiting} to answer` : null}
        actions={<>
          <Chips label="Show" options={['Open', 'Finished']} value={view} onChange={v => setView(v || view)} />
          <button className="add-btn" onClick={() => setEditing({})}><Icon name="plus" size="1em" /> Ask</button>
        </>}
      />
      {table.status === 'loading' ? (
        <div className="reminder-empty">Loading…</div>
      ) : table.status === 'error' && table.rows.length === 0 ? (
        <div className="reminder-empty">Unavailable</div>
      ) : list.length === 0 ? (
        <EmptyState icon="scissors">
          {view === 'Open' ? 'No requests waiting. Tap Ask to request a shirt, decal or gift.' : 'Nothing finished yet'}
        </EmptyState>
      ) : (
        <FitList className="craft-list" title={view === 'Open' ? 'Craft requests' : 'Finished crafts'}>
          {list.map(r => {
            const days = getDayDiff(r.neededBy)
            return (
              <div key={r.id} className="craft-row" data-status={(r.status || 'Requested').toLowerCase()}>
                <PersonTag name={r.who} />
                <button type="button" className="craft-body" onClick={() => setEditing(r)}>
                  <span className="craft-item">{r.item}</span>
                  <span className="craft-meta">
                    {r.machine || 'Not sure'}
                    {r.neededBy && (
                      <span className={isOpen(r) && days <= 3 ? 'craft-due is-soon' : 'craft-due'}> · by {mmdd(r.neededBy)}</span>
                    )}
                  </span>
                </button>
                <div className="craft-actions">
                  {(!r.status || r.status === 'Requested') && (
                    <>
                      <button className="craft-btn is-yes" onClick={() => setStatus(r, 'Approved')} aria-label={`Approve ${r.item}`} title="Approve">
                        <Icon name="check" />
                      </button>
                      <button className="craft-btn is-no" onClick={() => setStatus(r, 'Declined')} aria-label={`Decline ${r.item}`} title="Decline">
                        <Icon name="x" />
                      </button>
                    </>
                  )}
                  {r.status === 'Approved' && (
                    <button className="craft-btn is-done" onClick={() => setStatus(r, 'Done')}>Made it</button>
                  )}
                  {!isOpen(r) && <span className="craft-pill">{r.status}</span>}
                </div>
              </div>
            )
          })}
        </FitList>
      )}
      {editing && (
        <CraftForm
          request={editing}
          onSave={fields => (editing.id
            ? table.update(editing, fields)
            : table.add({ ...fields, status: 'Requested', requested: dateParts(new Date()) }))}
          onDelete={() => table.remove(editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </Panel>
  )
}

function CraftForm({ request, onSave, onDelete, onClose }) {
  const isNew = !request.id
  const [f, setF] = useState({
    who: request.who || '',
    item: request.item || '',
    machine: request.machine || '',
    details: request.details || '',
    neededBy: request.neededBy || '',
    status: request.status || 'Requested',
  })
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }))
  const pick = k => v => setF(s => ({ ...s, [k]: v }))
  const ok = f.item.trim() && f.who

  function save() {
    if (!ok) return
    const { status, ...rest } = f
    onSave({ ...rest, item: f.item.trim(), ...(isNew ? {} : { status: status || 'Requested' }) })
    onClose()
  }

  return (
    <Modal
      title={isNew ? 'Ask for a craft' : 'Craft request'}
      onClose={onClose}
      actions={<>
        {!isNew && (
          <button className="overlay-btn danger" onClick={() => { onDelete(); onClose() }}>
            <Icon name="trash" size="1em" /> Delete
          </button>
        )}
        <button className="overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="overlay-btn submit" onClick={save} disabled={!ok}>{isNew ? 'Send request' : 'Save'}</button>
      </>}
    >
      <Field label="Who's asking" group>
        <Chips label="Who's asking" people options={EVENT_PEOPLE} value={f.who} onChange={pick('who')} />
      </Field>
      <Field label="What should be made">
        <input className="overlay-input" value={f.item} autoFocus={isNew} onChange={set('item')}
          placeholder="e.g. Team decal for my water bottle" />
      </Field>
      <Field label="Machine" group>
        <Chips label="Machine" options={MACHINES} value={f.machine} onChange={pick('machine')} />
      </Field>
      <Field label="Details">
        <textarea className="overlay-input hub-textarea" rows={2} value={f.details} onChange={set('details')}
          placeholder="Colors, size, wording, which shirt…" />
      </Field>
      <Field label="Needed by (optional)">
        <input type="date" className="overlay-input" value={f.neededBy} onChange={set('neededBy')} />
      </Field>
      {!isNew && (
        <Field label="Status" group>
          <Chips label="Status" options={STATUSES} value={f.status} onChange={v => setF(s => ({ ...s, status: v || s.status }))} />
        </Field>
      )}
    </Modal>
  )
}
