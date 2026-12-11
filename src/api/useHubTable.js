import { useState, useEffect, useCallback, useRef } from 'react'
import { SCRIPTS, apiFetch, requestId } from './scripts'

// ── One hub table (see HUB_TABLES in the GAS script) ───────────────────
// Loads the rows and changes them. Changes show on screen right away and
// are sent one at a time, in order; once the last one is saved the table
// reloads from the sheet so every device ends up showing the same thing.
//
// Every row has a permanent ID (rowId, from the script), and changes find
// their row by it — never just by position. A row added here is `pending`
// until the sheet has it: it shows, but can't be edited, removed or voted
// on yet (there's nothing to point at). Adds carry a one-time request ID
// so a retry never adds twice. If the sheet refuses a change (the row was
// changed or removed on another device), saveError says so and the table
// reloads.
//
// Options:
//   key       — field upsert() finds a row by (e.g. the calendar event key)
//   identity  — fields that also pick a row out (sent as `expect`, for a
//               script from before row IDs)
//   refreshMs — also reload on this interval (the kiosk screen)
export default function useHubTable(type, { key, identity = [], refreshMs } = {}) {
  const [rows, setRows]         = useState([])
  const [status, setStatus]     = useState('loading') // loading | ok | error
  const [saveError, setSaveError] = useState('') // '' or what went wrong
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
      .then(res => { setSaveError(''); return res })
      .catch(e => {
        console.warn(`${type} ${action}`, e.message)
        setSaveError(/another device/i.test(e.message) ? e.message : "Couldn't save — check the connection and try again")
        return { error: e.message }
      })
      .finally(() => { if (--pending.current === 0) load() })
    queue.current = p
    return p
  }, [type, load])

  const expectOf = useCallback(row => JSON.stringify(Object.fromEntries(
    identityKey.split(',').filter(Boolean).map(f => [f, row[f] ?? ''])
  )), [identityKey])

  // How a change says which row: its ID, plus the old way for a script
  // from before row IDs
  const target = useCallback(row => ({ rowId: row.rowId || '', idx: row.id, expect: expectOf(row) }), [expectOf])
  // A row still being added can't be changed yet
  const notYet = row => {
    if (!row?.pending) return null
    console.warn(`${type}: still saving that one — try again in a moment`)
    return Promise.resolve({ error: 'pending' })
  }

  const add = useCallback(fields => {
    setRows(rs => [...rs, { id: -Date.now(), pending: true, ...fields }])
    return send('add', { ...fields, rid: requestId() })
  }, [send])

  const addMany = useCallback(list => {
    setRows(rs => [...rs, ...list.map((f, i) => ({ id: -Date.now() - i, pending: true, ...f }))])
    return send('add_many', { rows: JSON.stringify(list), rid: requestId() })
  }, [send])

  const update = useCallback((row, fields) => {
    if (row?.pending) return notYet(row)
    setRows(rs => rs.map(r => (r.id === row.id ? { ...r, ...fields } : r)))
    return send('update', { ...target(row), ...fields })
  }, [send, target]) // eslint-disable-line react-hooks/exhaustive-deps

  const remove = useCallback(row => {
    if (row?.pending) return notYet(row)
    setRows(rs => rs.filter(r => r.id !== row.id))
    return send('delete', target(row))
  }, [send, target]) // eslint-disable-line react-hooks/exhaustive-deps

  // Create or change the row whose `key` field matches fields[key] (safe
  // on a row still being added: it's found by its key)
  const upsert = useCallback(fields => {
    setRows(rs => rs.some(r => r[key] === fields[key])
      ? rs.map(r => (r[key] === fields[key] ? { ...r, ...fields } : r))
      : [...rs, { id: -Date.now(), pending: true, ...fields }])
    return send('upsert', { ...fields, rid: requestId() })
  }, [send, key])

  // Add or take away one name in a list field ("Tori;Nova"). The sheet
  // does it inside its lock, so two people tapping at once both count
  // (an update() of the whole list would let the last save win).
  const toggleMember = useCallback((row, field, member, on) => {
    const next = list => {
      const names = String(list || '').split(';').map(s => s.trim()).filter(n => n && n !== member)
      return (on ? [...names, member] : names).join(';')
    }
    if (row?.pending) return notYet(row)
    setRows(rs => rs.map(r => (r.id === row.id ? { ...r, [field]: next(r[field]) } : r)))
    return send('toggle_member', { ...target(row), field, member, on: on ? 'true' : 'false' })
  }, [send, target]) // eslint-disable-line react-hooks/exhaustive-deps

  // One person's vote in a poll (choice: the option's number, or null to
  // take it back). Counted by the sheet, so votes cast at the same time
  // all count.
  const vote = useCallback((row, voter, choice) => {
    if (row?.pending) return notYet(row)
    const next = votes => {
      const v = Object.fromEntries(String(votes || '').split(';').map(x => x.split('=')).filter(([n, c]) => n && c !== undefined && c !== ''))
      if (choice == null) delete v[voter]; else v[voter] = String(choice)
      return Object.entries(v).map(([n, c]) => `${n}=${c}`).join(';')
    }
    setRows(rs => rs.map(r => (r.id === row.id ? { ...r, votes: next(r.votes) } : r)))
    return send('vote', { ...target(row), voter, choice: choice == null ? '' : String(choice) })
  }, [send, target]) // eslint-disable-line react-hooks/exhaustive-deps

  return { rows, status, saveError, reload: load, add, addMany, update, remove, upsert, toggleMember, vote }
}
