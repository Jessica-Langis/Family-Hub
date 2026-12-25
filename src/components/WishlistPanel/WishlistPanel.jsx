import { useState, useCallback, useEffect } from 'react'
import Panel, { PanelHeader } from '../Panel/Panel'
import AsOf from '../AsOf/AsOf'
import { SCRIPTS, getList, requestId } from '../../api/scripts'
import { postForm, saveMessage, reportSaveFailure } from '../../api/saving'
import useLoader from '../../api/useLoader'
import './WishlistPanel.css'
import Icon from '../Icon/Icon'
import FitList from '../FitList/FitList'
import EmptyState from '../EmptyState/EmptyState'

// ── Wishlist tile — open-ended list, backed by the ava_wishlist /
// mia_wishlist / mom_wishlist / dad_wishlist types on the shared CHORES
// script (one sheet tab per person). Full add / edit / delete.
// `person` (e.g. "Ava") titles the tile and colors it via data-person.
export default function WishlistPanel({ type, person, autoAdd = false, onAutoAdded }) {
  const title = person ? `${person}'s Wishlist` : 'Wishlist'
  // A failed load keeps the list showing (never "nothing on the list")
  const fetchItems = useCallback(() => getList(`${SCRIPTS.CHORES}?type=${type}`), [type])
  const { data: items, setData: setItems, status, loadedAt, reload: load } = useLoader(fetchItems, [])
  const [showAdd, setShowAdd] = useState(false)
  const [addVal, setAddVal]   = useState('')
  const [editItem, setEditItem] = useState(null) // { id, text } | null
  const [editVal, setEditVal] = useState('')
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  // One request ID per wish being added: Add pressed twice, or a retry
  // after a slow save, adds it once
  const [addRid, setAddRid]   = useState(requestId)

  useEffect(() => {
    if (!autoAdd) return
    setShowAdd(true)
    onAutoAdded?.()
  }, [autoAdd, onAutoAdded])

  // Sends one change; throws (a SaveError) if the sheet refused it or it
  // couldn't be sent
  const post = fields => postForm({ type, ...fields })
  // Which wish: its ID (the script refuses a change without one)
  const which = item => ({ uid: item.uid || '' })
  const failed = e => setError(saveMessage(e))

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
    const send = () => post({ action: 'delete', ...which(item) }).finally(load)
    send().catch(e => reportSaveFailure(e, send))
  }

  return (
    <>
      <Panel className="wishlist-panel" data-person={person?.toLowerCase()}>
        <PanelHeader
          title={<><span className="wl-initial" aria-hidden="true">{person?.[0]}</span>{title}</>}
          badge={status === 'ok' && items.length > 0 ? String(items.length) : null}
          note={<AsOf source="wishlists" at={loadedAt} />}
          actions={<button className="add-btn" onClick={() => setShowAdd(true)}><Icon name="plus" size="1em" /> Add</button>}
        />

        {status === 'loading'
          ? <div className="reminder-empty">Loading…</div>
          : status === 'error'
            ? <div className="reminder-empty" role="alert">Couldn't load the list — <button className="gl-link-btn" onClick={load}>try again</button></div>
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
