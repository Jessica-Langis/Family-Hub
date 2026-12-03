import { useState, useEffect, useCallback, useRef } from 'react'
import { SCRIPTS, apiFetch } from './scripts'

// ── One hub table (see HUB_TABLES in the GAS script) ───────────────────
// Loads the rows and changes them. Changes show on screen right away and
// are sent one at a time, in order; once the last one is saved the table
// reloads from the sheet so every device ends up showing the same thing.
//
// Options:
//   key       — field upsert() finds a row by (e.g. the calendar event key)
//   identity  — fields that pick a row out (sent as `expect`, so an edit or
//               delete still hits the right row if rows moved since load)
//   refreshMs — also reload on this interval (the kiosk screen)
export default function useHubTable(type, { key, identity = [], refreshMs } = {}) {
  const [rows, setRows]         = useState([])
  const [status, setStatus]     = useState('loading') // loading | ok | error
  const [saveError, setSaveError] = useState(false)
  const queue   = useRef(Promise.resolve())
  const pending = useRef(0)
  const identityKey = identity.join(',')

  const load = useCallback(async () => {
    try {
      const data = await apiFetch(`${SCRIPTS.CHORES}?type=${type}`).then(r => r.json())
      if (!Array.isArray(data)) throw new Error(data?.error || 'unexpected response')
      // A change made while this was loading would be undone by it
      if (pending.current === 0) setRows(data)
      setStatus('ok')
    } catch (e) {
      console.error(`${type} load`, e)
      setStatus(s => (s === 'ok' ? 'ok' : 'error'))
    }
  }, [type])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!refreshMs) return
    const id = setInterval(load, refreshMs)
    return () => clearInterval(id)
  }, [load, refreshMs])

  const send = useCallback((action, fields) => {
    pending.current++
    const run = async () => {
      const fd = new FormData()
      fd.append('type', type)
      fd.append('action', action)
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v == null ? '' : String(v)))
      const res = await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd }).then(r => r.json())
      if (res?.error) throw new Error(res.error)
      return res
    }
    const p = queue.current.then(run, run)
      .then(res => { setSaveError(false); return res })
      .catch(e => { console.error(`${type} ${action}`, e); setSaveError(true) })
      .finally(() => { if (--pending.current === 0) load() })
    queue.current = p
    return p
  }, [type, load])

  const expectOf = useCallback(row => JSON.stringify(Object.fromEntries(
    identityKey.split(',').filter(Boolean).map(f => [f, row[f] ?? ''])
  )), [identityKey])

  const add = useCallback(fields => {
    setRows(rs => [...rs, { id: -Date.now(), ...fields }])
    return send('add', fields)
  }, [send])

  const addMany = useCallback(list => {
    setRows(rs => [...rs, ...list.map((f, i) => ({ id: -Date.now() - i, ...f }))])
    return send('add_many', { rows: JSON.stringify(list) })
  }, [send])

  const update = useCallback((row, fields) => {
    setRows(rs => rs.map(r => (r.id === row.id ? { ...r, ...fields } : r)))
    return send('update', { idx: row.id, expect: expectOf(row), ...fields })
  }, [send, expectOf])

  const remove = useCallback(row => {
    setRows(rs => rs.filter(r => r.id !== row.id))
    return send('delete', { idx: row.id, expect: expectOf(row) })
  }, [send, expectOf])

  // Create or change the row whose `key` field matches fields[key]
  const upsert = useCallback(fields => {
    setRows(rs => rs.some(r => r[key] === fields[key])
      ? rs.map(r => (r[key] === fields[key] ? { ...r, ...fields } : r))
      : [...rs, { id: -Date.now(), ...fields }])
    return send('upsert', fields)
  }, [send, key])

  // Add or take away one name in a list field ("Tori;Nova"). The sheet
  // does it inside its lock, so two people tapping at once both count
  // (an update() of the whole list would let the last save win).
  const toggleMember = useCallback((row, field, member, on) => {
    const next = list => {
      const names = String(list || '').split(';').map(s => s.trim()).filter(n => n && n !== member)
      return (on ? [...names, member] : names).join(';')
    }
    setRows(rs => rs.map(r => (r.id === row.id ? { ...r, [field]: next(r[field]) } : r)))
    return send('toggle_member', { idx: row.id, expect: expectOf(row), field, member, on: on ? 'true' : 'false' })
  }, [send, expectOf])

  return { rows, status, saveError, reload: load, add, addMany, update, remove, upsert, toggleMember }
}
