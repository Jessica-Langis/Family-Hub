import { useState, useEffect, useCallback } from 'react'
import Panel, { PanelHeader } from '../Panel/Panel'
import { SCRIPTS, apiFetch, toArr, requestId } from '../../api/scripts'
import './WishlistPanel.css'
import Icon from '../Icon/Icon'
import FitList from '../FitList/FitList'
import EmptyState from '../EmptyState/EmptyState'

// ── Wishlist tile — open-ended list, backed by the tori_wishlist /
// nova_wishlist / mom_wishlist / dad_wishlist types on the shared CHORES
// script (one sheet tab per person). Full add / edit / delete.
// `person` (e.g. "Tori") titles the tile and colors it via data-person.
export default function WishlistPanel({ type, person }) {
  const title = person ? `${person}'s Wishlist` : 'Wishlist'
  const [items, setItems]     = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [addVal, setAddVal]   = useState('')
  const [editItem, setEditItem] = useState(null) // { id, text } | null
  const [editVal, setEditVal] = useState('')
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  // One request ID per wish being added: Add pressed twice, or a retry
  // after a slow save, adds it once
  const [addRid, setAddRid]   = useState(requestId)

  const load = useCallback(async () => {
    try {
      const res  = await apiFetch(`${SCRIPTS.CHORES}?type=${type}`)
      const data = await res.json()
      setItems(toArr(data))
    } catch (e) { console.error('wishlist load', e) }
    finally { setLoading(false) }
  }, [type])

  useEffect(() => { load() }, [load])

  // Sends one change; throws with the sheet's reason if it was refused
  // (the wish was changed or removed on another device)
  async function post(fields) {
    const fd = new FormData()
    fd.append('type', type)
    Object.entries(fields).forEach(([k, v]) => fd.append(k, v ?? ''))
    const res = await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd }).then(r => r.json())
    if (res?.error) throw new Error(res.error)
  }
  const which = item => ({ uid: item.uid || '', idx: String(item.id), expectText: item.text })
  const failed = e => setError(/another device/i.test(e.message) ? e.message : "Couldn't save — try again")

  async function addItem() {
    const trimmed = addVal.trim()
    if (!trimmed || saving) return
    setSaving(true); setError('')
    try {
      await post({ action: 'add', rid: addRid, text: trimmed })
      setAddVal('')
      setAddRid(requestId())
      setShowAdd(false)
      load()
    } catch (e) { failed(e) }
    finally { setSaving(false) }
  }

  function openEdit(item) {
    setEditVal(item.text)
    setError('')
    setEditItem(item)
  }

  async function saveEdit() {
    const trimmed = editVal.trim()
    if (!trimmed || !editItem || saving) return
    setSaving(true); setError('')
    try {
      await post({ action: 'update', ...which(editItem), text: trimmed })
      setEditItem(null)
      load()
    } catch (e) { failed(e); load() }
    finally { setSaving(false) }
  }

  async function deleteItem(item) {
    setItems(items => items.filter(i => i.id !== item.id))
    try { await post({ action: 'delete', ...which(item) }) }
    catch (e) { console.warn('wishlist delete', e.message) }
    finally { load() }
  }

  return (
    <>
      <Panel className="wishlist-panel" data-person={person?.toLowerCase()}>
        <PanelHeader
          title={title}
          actions={<button className="add-btn" onClick={() => setShowAdd(true)}><Icon name="plus" size="1em" /> Add</button>}
        />

        {loading
          ? <div className="reminder-empty">Loading…</div>
          : items.length === 0
            ? <EmptyState icon="gift">Nothing on the list yet — tap Add</EmptyState>
            : <FitList className="reminder-list" title={title}>
                {items.map(item => (
                  <div key={item.id} className="reminder-item">
                    <span className="reminder-dot" />
                    <span className="reminder-text">{item.text}</span>
                    <button className="reminder-edit" onClick={() => openEdit(item)} title="Edit" aria-label="Edit"><Icon name="pencil" /></button>
                    <button className="reminder-delete" onClick={() => deleteItem(item)} title="Remove" aria-label="Remove"><Icon name="x" /></button>
                  </div>
                ))}
              </FitList>
        }
      </Panel>

      {showAdd && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && setShowAdd(false)}>
          <div className="overlay-box">
            <div className="overlay-title">Add to {title}</div>
            <input
              className="overlay-input"
              placeholder="What do you want?"
              value={addVal}
              autoFocus
              onChange={e => setAddVal(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addItem()}
            />
            {error && <div className="gl-error" role="alert">{error}</div>}
            <div className="overlay-actions">
              <button className="overlay-btn cancel" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="overlay-btn submit" onClick={addItem} disabled={saving || !addVal.trim()}>
                {saving ? 'Saving…' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editItem && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && setEditItem(null)}>
          <div className="overlay-box">
            <div className="overlay-title">Edit Wishlist Item</div>
            <input
              className="overlay-input"
              value={editVal}
              autoFocus
              onChange={e => setEditVal(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveEdit()}
            />
            {error && <div className="gl-error" role="alert">{error}</div>}
            <div className="overlay-actions">
              <button className="overlay-btn cancel" onClick={() => setEditItem(null)}>Cancel</button>
              <button className="overlay-btn submit" onClick={saveEdit} disabled={saving || !editVal.trim()}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
