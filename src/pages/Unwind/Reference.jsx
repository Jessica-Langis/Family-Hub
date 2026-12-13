import { useMemo, useState } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import Icon from '../../components/Icon/Icon'
import Modal, { Field } from '../../components/Modal/Modal'
import useHubTable from '../../api/useHubTable'
import { saveMessage } from '../../api/saving'
import { appNow } from '../../scene/sky'
import { addGrocery } from './quickAdd'
import { REF_CATEGORIES, ROOMS, searchReference, warrantyState } from './referenceRules'

// ── Household Reference: the house's memory ───────────────────────────
// Search for anything: a paint color, a model number, the filter size,
// how to reset the water heater. Entries are added when they come up (or
// from the Inbox, from a label or a manual), never as one big project.
// From an entry: put its replacement part on the shopping list.
const fresh = { title: '', category: 'Appliance', room: '', details: '', model: '', serial: '', part: '', link: '', purchased: '', warranty: '', maintenance: '' }

export default function Reference() {
  const table = useHubTable('reference')
  const shopping = useHubTable('shopping', { key: 'item' })
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [editing, setEditing] = useState(null)
  const [said, setSaid] = useState('')
  const today = appNow()
  const rows = table.rows
  const shown = useMemo(() => searchReference(rows.filter(r => !cat || r.category === cat), q), [rows, q, cat])
  const cats = useMemo(() => [...new Set(rows.map(r => r.category).filter(Boolean))].sort(), [rows])

  const buyPart = r => {
    const name = addGrocery(shopping, r.part, { note: `For the ${r.title}${r.model ? ` (${r.model})` : ''}`, category: 'Home & Hardware' })
    setSaid(name ? `Added ${name} to Shopping` : '')
    setTimeout(() => setSaid(''), 3000)
  }

  return (
    <Panel className="as-panel as-reference">
      <PanelHeader title="Household Reference" badge={rows.length ? String(rows.length) : null} note={<AsOf source="reference" at={table.loadedAt} />}
        actions={<button className="add-btn" onClick={() => setEditing({ ...fresh })}><Icon name="plus" size="1em" /> Add</button>} />
      <form className="as-quick" onSubmit={e => e.preventDefault()}>
        <Icon name="search" size="1em" />
        <input className="as-input" placeholder="Search: paint color, model number, how to…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search the household reference" />
      </form>
      {cats.length > 0 && (
        <div className="as-filters" role="group" aria-label="Category">
          <button className={`as-chip${!cat ? ' is-on' : ''}`} onClick={() => setCat('')}>All</button>
          {cats.map(c => <button key={c} className={`as-chip${cat === c ? ' is-on' : ''}`} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>)}
        </div>
      )}
      {said && <div className="rf-said" role="status">{said}</div>}
      <div className="as-scroll" data-fit-scroll>
        {table.status === 'loading' && <div className="as-empty">Loading…</div>}
        {table.status === 'error' && rows.length === 0 && <div className="as-empty" role="alert">Couldn’t load the reference. <button className="gl-link-btn" onClick={table.reload}>Try again</button></div>}
        {table.status === 'ok' && rows.length === 0 && (
          <div className="rf-intro">
            <b>Nothing here yet, and that’s fine.</b>
            <span>Add things as they come up: the paint you used, an appliance’s model number, how to reset the garage door. Or paste a label or manual text into the Inbox and Home Base will offer to file it here.</span>
          </div>
        )}
        {rows.length > 0 && shown.length === 0 && <div className="as-empty">Nothing matches “{q}”.</div>}
        <div className="rf-list">
          {shown.map(r => {
            const w = warrantyState(r, today)
            return (
              <article key={r.rowId || r.id} className="rf-card">
                <header>
                  <button className="rf-title" onClick={() => !r.pending && setEditing(r)} disabled={r.pending}>{r.title || 'Untitled'}</button>
                  <span className="rf-tags">{r.category && <span className="rf-tag">{r.category}</span>}{r.room && <span className="rf-tag is-room">{r.room}</span>}</span>
                </header>
                {r.details && <p className="rf-details">{r.details}</p>}
                <dl className="rf-facts">
                  {r.model && <><dt>Model</dt><dd>{r.model}</dd></>}
                  {r.serial && <><dt>Serial</dt><dd>{r.serial}</dd></>}
                  {r.part && <><dt>Part</dt><dd>{r.part}</dd></>}
                  {r.maintenance && <><dt>Upkeep</dt><dd>{r.maintenance}</dd></>}
                  {w && <><dt>Warranty</dt><dd className={`rf-warranty is-${w.state}`}>{w.state === 'expired' ? `Ended ${r.warranty}` : w.state === 'soon' ? `Ends in ${w.days} days (${r.warranty})` : `Until ${r.warranty}`}</dd></>}
                </dl>
                <footer>
                  {r.part && <button className="as-chip" onClick={() => buyPart(r)}><Icon name="cart" size="0.95em" /> Add part to Shopping</button>}
                  {r.link && <a className="as-chip" href={/^https?:\/\//i.test(r.link) ? r.link : undefined} target="_blank" rel="noopener noreferrer"><Icon name="link" size="0.95em" /> Open link</a>}
                </footer>
              </article>
            )
          })}
        </div>
      </div>
      {editing && <RefForm entry={editing} table={table} onClose={() => setEditing(null)} />}
    </Panel>
  )
}

function RefForm({ entry, table, onClose }) {
  const isNew = !entry.id
  const [f, setF] = useState(() => ({ ...fresh, ...entry }))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const run = async fn => {
    setBusy(true); setError('')
    const res = await fn()
    if (res?.error) { setError(saveMessage(res)); setBusy(false) } else onClose()
  }
  const fields = () => Object.fromEntries(Object.keys(fresh).map(k => [k, String(f[k] || '').trim()]).concat([['updated', new Date().toISOString().slice(0, 10)]]))
  const save = () => f.title.trim() && run(() => (isNew ? table.add(fields()) : table.update(entry, fields())))
  const remove = () => run(() => table.remove(entry))
  return (
    <Modal title={isNew ? 'New reference' : 'Reference'} onClose={onClose}
      actions={<>
        {!isNew && (confirm
          ? <button className="overlay-btn danger" onClick={remove} disabled={busy}>Delete for good</button>
          : <button className="overlay-btn cancel" style={{ color: 'var(--danger)' }} onClick={() => setConfirm(true)}>Delete</button>)}
        <button className="overlay-btn submit" onClick={save} disabled={busy || !f.title.trim()}>{isNew ? 'Add' : 'Save'}</button>
      </>}>
      {error && <div className="gl-error" role="alert">{error}</div>}
      <Field label="What is it"><input className="overlay-input" autoFocus value={f.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Dishwasher, Living room paint" /></Field>
      <div className="as-form-row">
        <Field label="Kind"><select className="overlay-input" value={f.category} onChange={e => set('category', e.target.value)}>{REF_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Room"><input className="overlay-input" list="rf-rooms" value={f.room} onChange={e => set('room', e.target.value)} /><datalist id="rf-rooms">{ROOMS.map(r => <option key={r} value={r} />)}</datalist></Field>
      </div>
      <Field label="Details"><textarea className="overlay-input" rows={3} value={f.details} onChange={e => set('details', e.target.value)} placeholder="Color name and code, measurements, how-to steps…" style={{ resize: 'vertical' }} /></Field>
      <div className="as-form-row">
        <Field label="Model"><input className="overlay-input" value={f.model} onChange={e => set('model', e.target.value)} /></Field>
        <Field label="Serial"><input className="overlay-input" value={f.serial} onChange={e => set('serial', e.target.value)} /></Field>
      </div>
      <Field label="Replacement part" hint="Adds to Shopping in one tap"><input className="overlay-input" value={f.part} onChange={e => set('part', e.target.value)} placeholder="e.g. Water filter WD-1" /></Field>
      <div className="as-form-row">
        <Field label="Warranty until"><input className="overlay-input" type="date" value={f.warranty} onChange={e => set('warranty', e.target.value)} /></Field>
        <Field label="Upkeep"><input className="overlay-input" value={f.maintenance} onChange={e => set('maintenance', e.target.value)} placeholder="e.g. Every 3 months" /></Field>
      </div>
      <Field label="Link (manual, receipt, photo)"><input className="overlay-input" value={f.link} onChange={e => set('link', e.target.value)} placeholder="https://…" /></Field>
    </Modal>
  )
}
