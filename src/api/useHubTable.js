import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { removeLater, useHidden, cancelRemoval } from './undo'
import { SCRIPTS, getList, requestId } from './scripts'
import { postForm, saveMessage, reportSaveFailure, trackSave } from './saving'
import useStaleRefresh from './useStaleRefresh'
import { onSaved, announceSaved } from './saved'
import { announceChange } from '../family/useFamilyData'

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
// A failed save also shows the shared "Couldn't save" bar, with Retry
// when sending it again can help (api/saving), and the caller's promise
// resolves { error, code }. A failed load keeps the rows already showing;
// loadedAt is the last load that worked, loadFailed whether the latest
// one didn't (for the "as of" note — utils/freshness). Only the newest
// load's answer is used, so a slow older one can't overwrite it.
//
// Options:
//   key       — field upsert() finds a row by (e.g. the calendar event key)
//   refreshMs — also reload on this interval (the kiosk screen)
export default function useHubTable(type, { key, refreshMs } = {}) {
  const [rows, setRows]         = useState([])
  const [status, setStatus]     = useState('loading') // loading | ok | error
  const [saveError, setSaveError] = useState('') // '' or what went wrong
  const [loadedAt, setLoadedAt] = useState(0)    // last load that worked
  const [loadFailed, setLoadFailed] = useState(false)
  const queue   = useRef(Promise.resolve())
  const pending = useRef(0)
  const loadSeq = useRef(0)

  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    try {
      const data = await getList(`${SCRIPTS.CHORES}?type=${type}`)
      if (seq !== loadSeq.current) return // a newer load has started
      // A change made while this was loading would be undone by it
      if (pending.current === 0) setRows(data)
      setStatus('ok')
      setLoadedAt(Date.now())
      setLoadFailed(false)
    } catch (e) {
      console.warn(`${type} load failed:`, e.message)
      if (seq !== loadSeq.current) return
      setLoadFailed(true)
      setStatus(s => (s === 'ok' ? 'ok' : 'error'))
    }
  }, [type])

  useEffect(() => { load() }, [load])
  useEffect(() => onSaved(type, load), [type, load])
  useStaleRefresh(load, loadedAt)
  useEffect(() => {
    if (!refreshMs) return
    const id = setInterval(load, refreshMs)
    return () => clearInterval(id)
  }, [load, refreshMs])

  const send = useCallback(function send(action, fields) {
    pending.current++
    const endTrack = trackSave() // queued saves count as pending for the automatic update too
    const run = () => postForm({ type, action, ...fields })
    const p = queue.current.then(run, run)
      .then(res => { setSaveError(''); return res })
      .catch(e => {
        setSaveError(saveMessage(e))
        // Same fields again (an add keeps its request ID, so it can't add twice)
        reportSaveFailure(e, () => send(action, fields))
        return { error: e.message, code: e.code }
      })
      .finally(() => { endTrack(); if (--pending.current === 0) load() })
    queue.current = p
    return p
  }, [type, load])

  // How a change says which row: its ID, and nothing else (since Phase
  // 0.4 the script refuses a change without one, rather than guess)
  const target = useCallback(row => ({ rowId: row.rowId || '' }), [])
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

  // Hidden now, deleted when the Undo time is up (api/undo)
  const remove = useCallback(row => {
    if (row?.pending) return notYet(row)
    const label = row.item || row.title || row.name || row.question || 'item'
    removeLater({
      keys: [`${type}:${row.rowId}`],
      label: `Removed ${label}`,
      commit: async () => {
        setRows(rs => rs.filter(r => r.rowId !== row.rowId))
        await send('delete', target(row))
        announceSaved(type)
        announceChange(type)
      },
    })
    return Promise.resolve({})
  }, [send, target, type]) // eslint-disable-line react-hooks/exhaustive-deps

  // Create or change the row whose `key` field matches fields[key] (safe
  // on a row still being added: it's found by its key)
  const upsert = useCallback(fields => {
    cancelRemoval(`${type}:${fields[key]}`)
    setRows(rs => rs.some(r => r[key] === fields[key])
      ? rs.map(r => (r[key] === fields[key] ? { ...r, ...fields } : r))
      : [...rs, { id: -Date.now(), pending: true, ...fields }])
    return send('upsert', { ...fields, rid: requestId() })
  }, [send, key, type])

  // Add or take away one name in a list field ("Ava;Mia"). The sheet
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

  const hidden = useHidden()
  const shown = useMemo(() => (hidden.size ? rows.filter(r => !hidden.has(`${type}:${r.rowId}`)) : rows), [rows, hidden, type])

  return { rows: shown, status, loadedAt, loadFailed, saveError, reload: load, add, addMany, update, remove, upsert, toggleMember, vote }
}
