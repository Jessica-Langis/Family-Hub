import { getMe } from '../../family/device'
import { PEOPLE } from '../../family/household'
import { useEffect, useMemo, useState } from 'react'
import Icon from '../../components/Icon/Icon'
import FitList from '../../components/FitList/FitList'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import PersonTag from '../../components/PersonTag/PersonTag'
import { SCRIPTS, getList, requestId } from '../../api/scripts'
import { postForm, saveMessage, reportSaveFailure } from '../../api/saving'
import { removeLater, useHidden } from '../../api/undo'
import useLoader from '../../api/useLoader'
import AsOf from '../../components/AsOf/AsOf'
import { oldest } from '../../utils/freshness'
import useHubTable from '../../api/useHubTable'
import { announceChange } from '../../family/useFamilyData'
import { dateParts } from '../../utils/calendar'
import { useIntent } from '../../utils/intents'
import { onSaved as onSavedElsewhere } from '../../api/saved'
import { Card, tapProps } from './glanceShared'

// ── Bulletin Board: the family's fridge door ──────────────────────────
// Notes with an optional type (note, question, announcement, suggestion,
// something good), pinned ones on top. A note can have an "until" date —
// after it, it leaves the board on its own — or be dismissed (it stays in
// the sheet, off the board). Notes can be edited. Family votes live here
// too: a question, two to four choices, everyone taps theirs, someone
// closes it. Not a chat — no replies, no notifications.
//
// Notes: the Bulletin tab (A–D as before, E Type, F Pinned, G Expires,
// H Dismissed). Votes: the Polls tab (a hub table).

export const NOTE_KINDS = [
  { value: 'Note', icon: 'pin' },
  { value: 'Question', icon: 'question' },
  { value: 'Announcement', icon: 'megaphone' },
  { value: 'Suggestion', icon: 'bulb' },
  { value: 'Something Good', icon: 'heart' },
]
const kindIcon = k => (NOTE_KINDS.find(n => n.value === k) || NOTE_KINDS[0]).icon
const yes = v => /^(yes|true|1)$/i.test(String(v || ''))
const VOTER_KEY = 'fh_voter'
const lastVoter = () => { try { return localStorage.getItem(VOTER_KEY) || '' } catch { return '' } }
// Whoever this device belongs to; on a shared one, whoever acted last
const me = () => getMe() || lastVoter()
const rememberVoter = v => { try { localStorage.setItem(VOTER_KEY, v) } catch { /* private mode */ } }

// Votes are stored as "Ava=2;Mia=0" (name = option number)
export const parseVotes = s => Object.fromEntries(String(s || '').split(';').map(x => x.split('=')).filter(([n, v]) => n && v !== undefined && v !== '').map(([n, v]) => [n.trim(), Number(v)]))
export const pollOptions = p => String(p.options || '').split('|').map(s => s.trim()).filter(Boolean)
export function pollLeader(p) {
  const opts = pollOptions(p), votes = parseVotes(p.votes)
  const counts = opts.map((_, i) => Object.values(votes).filter(v => v === i).length)
  const top = Math.max(0, ...counts)
  const leaders = opts.filter((_, i) => counts[i] === top && top > 0)
  return { counts, top, leaders, total: Object.keys(votes).length }
}

// Which note a change is for: its ID (the script refuses a change without one)
const whichNote = n => ({ uid: n.uid || '' })

// Throws (a SaveError) if the sheet refused it or it couldn't be sent
const postBulletin = async fields => {
  const out = await postForm({ type: 'bulletin', ...fields })
  announceChange('bulletin')
  return out
}
const fetchNotes = () => getList(`${SCRIPTS.CHORES}?type=bulletin`)

export default function Bulletin() {
  // A failed load keeps the notes showing
  const { data: notes, loadedAt: notesAt, reload: load } = useLoader(fetchNotes, [])
  const [opened, setOpened] = useState(null)     // a note
  const [editing, setEditing] = useState(null)   // a note, or {} for a new one
  const [poll, setPoll] = useState(null)         // a poll to vote on
  const [newPoll, setNewPoll] = useState(false)
  const polls = useHubTable('polls', { refreshMs: 15 * 60 * 1000 })

  useEffect(() => {
    const id = setInterval(load, 15 * 60 * 1000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => onSavedElsewhere('bulletin', load), [load])

  // "Post a Note" / "Start a Vote" from the quick actions
  useIntent('family', intent => {
    if (intent === 'post-note') setEditing({})
    else if (intent === 'start-vote') setNewPoll(true)
    else return false
    return true
  })

  const today = dateParts(new Date())
  const hidden = useHidden()
  const board = useMemo(() => notes
    .filter(n => !hidden.has(`bulletin:${n.uid}`) && !yes(n.dismissed) && !(n.expires && String(n.expires).slice(0, 10) < today))
    .sort((a, b) => (yes(b.pinned) - yes(a.pinned)) || (b.row - a.row)), [notes, today, hidden])
  // Open votes, and closed ones for a day after (so the result's seen)
  const activePolls = polls.rows.filter(p => !/closed/i.test(p.status) || (p.closes && p.closes >= dateParts(new Date(Date.now() - 864e5))))

  const savePollChange = (p, fields) => { polls.update(p, fields); setTimeout(() => announceChange('polls'), 1500) }

  return (
    <Card className="gl-bulletin paper" label="Family Bulletin" icon="pin"
      note={<AsOf source="bulletin" at={oldest(notesAt, polls.loadedAt)} />}
      actions={<>
        <button className="add-btn" onClick={() => setNewPoll(true)} title="Start a family vote"><Icon name="vote" size="1em" /> Vote</button>
        <button className="add-btn" onClick={() => setEditing({})}><Icon name="plus" size="1em" /> Post</button>
      </>}>
      <FitList className="gl-board" title="Bulletin Board">
        {activePolls.map(p => {
          const { leaders, total } = pollLeader(p)
          const closed = /closed/i.test(p.status)
          return (
            <div key={`poll-${p.id}`} className={`gl-note is-poll glance-tappable${closed ? ' is-closed' : ''}`} {...tapProps(() => setPoll(p))}>
              <Icon name="vote" size="1em" className="gl-note-icon" />
              <span className="gl-note-body">
                <span className="gl-note-text">{p.question}</span>
                <span className="gl-note-meta">{closed ? `Decided: ${leaders.join(' / ') || 'no votes'}` : total ? `${total} vote${total > 1 ? 's' : ''} · ${leaders.length === 1 ? `${leaders[0]} leads` : 'tied'}` : 'Tap to vote'}</span>
              </span>
            </div>
          )
        })}
        {board.map(n => (
          <div key={n.row} className={`gl-note glance-tappable${yes(n.pinned) ? ' is-pinned' : ''}`} data-kind={(n.kind || 'Note').toLowerCase().replace(/\s+/g, '-')} {...tapProps(() => setOpened(n))}>
            <Icon name={yes(n.pinned) ? 'pin' : kindIcon(n.kind)} size="1em" className="gl-note-icon" />
            <span className="gl-note-body">
              <span className="gl-note-text">{n.text}</span>
              <span className="gl-note-meta"><PersonTag name={n.who || 'Someone'} />{n.kind && n.kind !== 'Note' ? ` ${n.kind}` : ''}</span>
            </span>
          </div>
        ))}
        {board.length === 0 && activePolls.length === 0 && <div className="gl-muted">Nothing posted yet — be the first!</div>}
      </FitList>

      {opened && (
        <NoteModal note={opened} onClose={() => setOpened(null)}
          onEdit={() => { setEditing(opened); setOpened(null) }}
          onChanged={() => { setOpened(null); load() }} />
      )}
      {editing && <NoteForm note={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
      {newPoll && <PollForm onClose={() => setNewPoll(false)} onSave={p => { polls.add(p); setNewPoll(false); setTimeout(() => announceChange('polls'), 1500) }} />}
      {poll && (
        <PollModal poll={polls.rows.find(p => (poll.rowId ? p.rowId === poll.rowId : p.id === poll.id)) || poll} onClose={() => setPoll(null)}
          onVote={(p, who, i) => { polls.vote(p, who, i); setTimeout(() => announceChange('polls'), 1500) }}
          onCloseVote={p => { savePollChange(p, { status: 'Closed', closes: dateParts(new Date()) }); setPoll(null) }}
          onDelete={p => { polls.remove(p); setPoll(null); setTimeout(() => announceChange('polls'), 1500) }} />
      )}
    </Card>
  )
}

// ── One note: read it, then edit, pin, dismiss or delete ──
function NoteModal({ note, onClose, onEdit, onChanged }) {
  const [error, setError] = useState('')
  // Delete and Dismiss both leave the board, and both can be undone
  const leave = (action, label) => {
    const send = () => postBulletin({ ...whichNote(note), action }).then(onChanged)
    removeLater({ keys: [`bulletin:${note.uid}`], label, commit: () => send().catch(err => reportSaveFailure(err, send)) })
    onClose()
  }
  const act = async (fields) => {
    try { await postBulletin({ ...whichNote(note), ...fields }); onChanged() }
    catch (err) { setError(saveMessage(err)) }
  }
  return (
    <Modal title={<><Icon name={kindIcon(note.kind)} size="1em" /> {note.kind || 'Note'}</>} onClose={onClose}
      actions={<>
        <button className="fun-overlay-btn cancel" onClick={() => act({ action: 'update', pinned: yes(note.pinned) ? '' : 'Yes' })}>{yes(note.pinned) ? 'Unpin' : 'Pin'}</button>
        <button className="fun-overlay-btn cancel" onClick={onEdit}>Edit</button>
        <button className="fun-overlay-btn cancel" onClick={() => leave('dismiss', 'Note dismissed')} title="Take it off the board (it stays in the sheet)">Dismiss</button>
        <button className="fun-overlay-btn cancel" style={{ color: 'var(--danger)' }} onClick={() => leave('delete', 'Note deleted')}>Delete</button>
      </>}>
      <div className="gl-note-full">{note.text}</div>
      <div className="gl-note-meta"><PersonTag name={note.who || 'Someone'} /> {note.date}{note.expires ? ` · until ${note.expires}` : ''}</div>
      {error && <div className="gl-error" role="alert">{error}</div>}
    </Modal>
  )
}

// ── Post or edit a note ──
export function NoteForm({ note, onClose, onSaved }) {
  const isNew = !note.row
  const [f, setF] = useState({ who: note.who || me(), kind: note.kind || 'Note', text: note.text || '', pinned: yes(note.pinned), expires: note.expires || '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // One request ID while the form is open: a second press of Post after a
  // slow save can't post the note twice
  const [rid] = useState(requestId)
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  async function save() {
    if (!f.text.trim()) return
    setSaving(true); setError('')
    try {
      const fields = { who: f.who.trim() || 'Someone', kind: f.kind, text: f.text.trim(), pinned: f.pinned ? 'Yes' : '', expires: f.expires }
      if (isNew) await postBulletin({ action: 'add', rid, ...fields })
      else await postBulletin({ action: 'update', ...whichNote(note), ...fields })
      if (f.who) rememberVoter(f.who)
      onSaved()
    } catch (err) { setError(saveMessage(err)); setSaving(false) }
  }
  return (
    <Modal title={isNew ? 'Post to the Bulletin' : 'Edit note'} onClose={onClose}
      actions={<>
        <button className="fun-overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="fun-overlay-btn submit" onClick={save} disabled={saving || !f.text.trim()}>{saving ? '…' : isNew ? 'Post' : 'Save'}</button>
      </>}>
      <Field label="From" group><Chips options={PEOPLE} people value={f.who} onChange={v => set('who', v)} label="From" /></Field>
      <Field label="Type" group><Chips options={NOTE_KINDS.map(k => k.value)} value={f.kind} onChange={v => set('kind', v || 'Note')} label="Type" /></Field>
      <Field label="Note">
        <textarea className="fun-overlay-input" rows={3} autoFocus value={f.text} onChange={e => set('text', e.target.value)} placeholder="What's the news?" style={{ resize: 'none' }} />
      </Field>
      <div className="gl-form-row">
        <label className="gl-check"><input type="checkbox" checked={f.pinned} onChange={e => set('pinned', e.target.checked)} /> Pin it to the top</label>
        <Field label="Take it down after (optional)">
          <input className="fun-overlay-input" type="date" value={f.expires} onChange={e => set('expires', e.target.value)} />
        </Field>
      </div>
      {error && <div className="gl-error" role="alert">{error}</div>}
    </Modal>
  )
}

// ── Start a vote ──
const POLL_KINDS = ['Dinner', 'Movie', 'Show', 'Game', 'Activity', 'Outing', 'Restaurant']
// Also used by And Stuff's Unwind (one voting system, shared)
export function PollForm({ onClose, onSave, initial = {} }) {
  const [f, setF] = useState({ question: initial.question || '', kind: initial.kind || '', options: initial.options?.length ? [...initial.options, ...(initial.options.length < 2 ? [''] : [])] : ['', ''], createdBy: me(), closes: '' })
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const opts = f.options.map(o => o.trim()).filter(Boolean)
  const ok = f.question.trim() && opts.length >= 2
  return (
    <Modal title="Start a family vote" onClose={onClose}
      actions={<>
        <button className="fun-overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="fun-overlay-btn submit" disabled={!ok}
          onClick={() => onSave({ question: f.question.trim(), kind: f.kind, options: opts.join('|'), votes: '', status: 'Open', createdBy: f.createdBy, created: dateParts(new Date()), closes: f.closes })}>Start</button>
      </>}>
      <Field label="What's the question?">
        <input className="fun-overlay-input" autoFocus value={f.question} onChange={e => set('question', e.target.value)} placeholder="e.g. Movie for Friday night?" />
      </Field>
      <Field label="About" group><Chips options={POLL_KINDS} value={f.kind} onChange={v => set('kind', v)} label="About" /></Field>
      <Field label="Choices (two to four)" group>
        {f.options.map((o, i) => (
          <input key={i} className="fun-overlay-input" value={o} placeholder={`Choice ${i + 1}`}
            onChange={e => set('options', f.options.map((x, j) => (j === i ? e.target.value.replace(/\|/g, '/') : x)))} />
        ))}
        {f.options.length < 4 && <button type="button" className="gl-link-btn" onClick={() => set('options', [...f.options, ''])}><Icon name="plus" size="1em" /> Another choice</button>}
      </Field>
      <Field label="Started by" group><Chips options={PEOPLE} people value={f.createdBy} onChange={v => set('createdBy', v)} label="Started by" /></Field>
      <Field label="Decide by (optional)"><input className="fun-overlay-input" type="date" value={f.closes} onChange={e => set('closes', e.target.value)} /></Field>
    </Modal>
  )
}

// ── Vote ──
export function PollModal({ poll, onClose, onVote, onCloseVote, onDelete }) {
  const [who, setWho] = useState(me)
  const opts = pollOptions(poll), votes = parseVotes(poll.votes)
  const { counts, leaders } = pollLeader(poll)
  const closed = /closed/i.test(poll.status)
  // Just started on this screen and not saved yet: nothing to vote on
  const saving = !!poll.pending
  return (
    <Modal title={<><Icon name="vote" size="1em" /> {poll.question}</>} onClose={onClose}
      actions={<>
        <button className="fun-overlay-btn cancel" style={{ color: 'var(--danger)' }} disabled={saving} onClick={() => onDelete(poll)}>Delete</button>
        {!closed && <button className="fun-overlay-btn submit" disabled={saving} onClick={() => onCloseVote(poll)}>Close the vote</button>}
      </>}>
      {!closed && <Field label="Who's voting?" group><Chips options={PEOPLE} people value={who} onChange={v => { setWho(v); if (v) rememberVoter(v) }} label="Who's voting" /></Field>}
      <div className="gl-poll-opts">
        {opts.map((o, i) => {
          const voters = Object.entries(votes).filter(([, v]) => v === i).map(([n]) => n)
          const mine = who && votes[who] === i
          return (
            <button key={i} className={`gl-poll-opt${mine ? ' is-mine' : ''}${closed && leaders.includes(o) ? ' is-winner' : ''}`}
              disabled={closed || !who || saving} onClick={() => onVote(poll, who, i)}>
              <span className="gl-poll-name">{o}</span>
              <span className="gl-poll-voters">{voters.map(v => <PersonTag key={v} name={v} />)}</span>
              <span className="gl-poll-count">{counts[i]}</span>
            </button>
          )
        })}
      </div>
      {saving && <div className="gl-muted">Saving the vote — one moment…</div>}
      {!saving && !closed && !who && <div className="gl-muted">Pick who's voting first</div>}
      {closed && <div className="gl-muted">Decided: {leaders.join(' / ') || 'no votes'}</div>}
      {poll.closes && !closed && <div className="gl-muted">Decide by {poll.closes}</div>}
    </Modal>
  )
}
