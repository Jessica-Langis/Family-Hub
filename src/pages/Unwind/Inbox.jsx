import { useEffect, useMemo, useRef, useState } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import Icon from '../../components/Icon/Icon'
import useHubTable from '../../api/useHubTable'
import useFamilyData, { announceChange } from '../../family/useFamilyData'
import { collectTournaments } from '../../utils/wrestling'
import { appNow } from '../../scene/sky'
import { addGrocery } from './quickAdd'
import { parseInbox, defaultChecked, KIND_LABEL } from './inboxRules'

// ── The Inbox: a processing station, not a place to keep things ───────
// Hand Home Base something (paste a message, a schedule or a link, or drop
// in a text file) and it reads what it can, matches it to what the family
// already has, and proposes updates. You tick what's right; it files each
// piece where it belongs (a tournament's weigh-in and packing list, the
// shopping list, Household Reference), and the original is archived.
//
// What it does NOT do: read anyone's email or accounts (it only ever sees
// what is handed to it), call an outside service (the reading is plain
// rules on this device), or change the family calendar (it opens Google
// Calendar with the details filled in; saving there is your approval).
// PDFs and photos can't be read without OCR: keep them with a note and a
// link, or paste their text. Nothing is guessed: a detail that isn't in
// the text is listed as missing.
const MAX_TEXT = 40000
const TEXT_FILE = /\.(txt|ics|csv|eml|md|html?)$/i
const STATUS_LABEL = { new: 'New', duplicate: 'Already have', conflict: 'Differs' }

export default function Inbox({ onReview }) {
  const inbox = useHubTable('inbox')
  const [view, setView] = useState('review')
  const [reviewing, setReviewing] = useState(null)
  const rows = inbox.rows
  const open = rows.filter(r => !/^(done|archived)$/i.test(r.status || '')).sort((a, b) => String(b.received).localeCompare(String(a.received)))
  const done = rows.filter(r => /^(done|archived)$/i.test(r.status || '')).sort((a, b) => String(b.received).localeCompare(String(a.received)))
  useEffect(() => { onReview?.(open.length) }, [open.length]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Panel className="as-panel as-inbox">
      <PanelHeader title="Inbox" badge={open.length ? `${open.length} to review` : null} note={<AsOf source="inbox" at={inbox.loadedAt} />} />
      <Capture inbox={inbox} />
      <div className="as-filters" role="group" aria-label="Show">
        <button className={`as-chip${view === 'review' ? ' is-on' : ''}`} onClick={() => setView('review')}>To review ({open.length})</button>
        <button className={`as-chip${view === 'archive' ? ' is-on' : ''}`} onClick={() => setView('archive')}>Archive ({done.length})</button>
      </div>
      <div className="as-scroll" data-fit-scroll>
        {inbox.status === 'loading' && <div className="as-empty">Loading…</div>}
        {inbox.status === 'error' && rows.length === 0 && <div className="as-empty" role="alert">Couldn’t load the Inbox. <button className="gl-link-btn" onClick={inbox.reload}>Try again</button></div>}
        {view === 'review' && inbox.status === 'ok' && open.length === 0 && (
          <div className="rf-intro"><b>All clear.</b><span>Paste a tournament announcement, a schedule, a shopping list, or a product label above. Home Base reads it, shows what it found, and files it once you say so.</span></div>
        )}
        {view === 'review' && open.map(r => (
          <article key={r.rowId || r.id} className="ib-item">
            <header><b>{r.title || 'Untitled'}</b><span className="ib-meta">{r.kind} · {when(r.received)}</span></header>
            <p className="ib-excerpt">{excerpt(r)}</p>
            <footer>
              <button className="gl-btn is-primary" disabled={r.pending} onClick={() => setReviewing(r)}><Icon name="check" size="1em" /> Review</button>
              <button className="gl-btn" disabled={r.pending} onClick={() => inbox.update(r, { status: 'Archived', routed: 'Archived without changes' })}>Archive</button>
            </footer>
          </article>
        ))}
        {view === 'archive' && done.length === 0 && <div className="as-empty">Nothing processed yet.</div>}
        {view === 'archive' && done.map(r => <ArchiveItem key={r.rowId || r.id} r={r} />)}
      </div>
      {reviewing && <Review item={reviewing} inbox={inbox} onClose={() => setReviewing(null)} />}
    </Panel>
  )
}

const when = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
const excerpt = r => String(r.source || r.link || '').replace(/\s+/g, ' ').slice(0, 220)

function ArchiveItem({ r }) {
  const [open, setOpen] = useState(false)
  return (
    <article className="ib-item is-done">
      <header><b>{r.title || 'Untitled'}</b><span className="ib-meta">{when(r.received)}</span></header>
      {r.routed && <p className="ib-routed"><Icon name="check" size="0.95em" /> {r.routed}</p>}
      <button className="gl-link-btn" onClick={() => setOpen(o => !o)}>{open ? 'Hide the original' : 'Show the original'}</button>
      {open && <pre className="ib-source">{r.source || r.link}</pre>}
    </article>
  )
}

// ── Handing something over ──
function Capture({ inbox }) {
  const [text, setText] = useState('')
  const [link, setLink] = useState('')
  const [file, setFile] = useState(null) // { name, text } | { name, unreadable }
  const [title, setTitle] = useState('')
  const [said, setSaid] = useState('')
  const [err, setErr] = useState('')
  const fileRef = useRef(null)

  async function pickFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (TEXT_FILE.test(f.name) || /^text\//.test(f.type)) {
      const body = (await f.text()).slice(0, MAX_TEXT)
      setFile({ name: f.name, text: body })
    } else setFile({ name: f.name, unreadable: true })
  }
  const ready = text.trim() || link.trim() || file
  async function submit(e) {
    e.preventDefault()
    if (!ready) return
    const source = [text.trim(), file?.text].filter(Boolean).join('\n\n').slice(0, MAX_TEXT)
    const kind = file ? 'File' : link.trim() && !text.trim() ? 'Link' : 'Text'
    const first = (source.split('\n').find(l => l.trim()) || file?.name || link.trim() || 'Untitled').trim().slice(0, 80)
    const note = file?.unreadable ? `[${file.name}: kept by name only. Home Base can’t read PDFs or photos; paste the text to have it filed.]` : ''
    setErr('')
    const res = await inbox.add({ title: title.trim() || first, kind, source: [source, note].filter(Boolean).join('\n\n'), link: link.trim(), received: new Date().toISOString(), status: 'New' })
    if (res?.error) { setErr('Couldn’t save that. Your text is still here; try again.'); return }
    setText(''); setLink(''); setFile(null); setTitle(''); if (fileRef.current) fileRef.current.value = ''
    setSaid('Added to the Inbox'); setTimeout(() => setSaid(''), 2500)
  }
  return (
    <form className="ib-capture" onSubmit={submit}>
      <textarea className="overlay-input" rows={3} value={text} onChange={e => setText(e.target.value)} aria-label="Paste text here"
        placeholder="Paste a message, schedule, announcement, list or label…" />
      <div className="ib-capture-row">
        <input className="overlay-input" value={link} onChange={e => setLink(e.target.value)} placeholder="…or a link" aria-label="Link" inputMode="url" />
        <label className="as-chip ib-file"><Icon name="file" size="0.95em" /> {file ? file.name : 'Add a file'}
          <input ref={fileRef} type="file" hidden accept=".txt,.ics,.csv,.eml,.md,.html,.htm,.pdf,image/*" onChange={pickFile} /></label>
        <button type="submit" className="gl-btn is-primary" disabled={!ready}><Icon name="inbox" size="1em" /> Add to Inbox</button>
      </div>
      <p className="ib-hint">Home Base reads pasted text, links and text files, on this device only, and shows what it found for you to approve. It can’t read PDFs or photos, and it never reads email or accounts.</p>
      {file?.unreadable && <p className="ib-warn">Home Base can’t read PDFs or photos by itself. It will keep the name; paste the text above (or add a link to where it’s saved) to have it filed.</p>}
      {text.trim() && <input className="overlay-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Name it (optional)" aria-label="Name" />}
      {err && <p className="gl-error" role="alert">{err}</p>}
      {said && <p className="ib-said" role="status"><Icon name="check" size="1em" /> {said}</p>}
    </form>
  )
}

// ── Reviewing one thing ──
function Review({ item, inbox, onClose }) {
  const { data } = useFamilyData()
  const details = useHubTable('wrestling', { key: 'key' })
  const packing = useHubTable('wrestling_packing')
  const shopping = useHubTable('shopping', { key: 'item' })
  const reference = useHubTable('reference')
  const text = item.source || item.link || ''
  const parsed = useMemo(() => parseInbox(text, {
    today: appNow(), tournaments: collectTournaments(data?.calDays), wrestling: details.rows, packing: packing.rows,
    onList: (data?.grocery || []), reference: reference.rows,
  }), [text, data?.calDays, data?.grocery, details.rows, packing.rows, reference.rows])
  const ready = [details, packing, reference].every(t => t.status !== 'loading')
  const [pick, setPick] = useState(() => new Set(parsed.suggestions.filter(defaultChecked).map(s => s.id)))
  // What's already saved loads a moment after this opens; until someone has
  // ticked something themselves, the ticks follow what's actually new
  const touched = useRef(false)
  useEffect(() => { if (!touched.current) setPick(new Set(parsed.suggestions.filter(defaultChecked).map(s => s.id))) }, [parsed])
  const [showSource, setShowSource] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const toggle = id => { touched.current = true; setPick(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n }) }
  const acting = parsed.suggestions.filter(s => pick.has(s.id) && !['info', 'keep', 'calendar'].includes(s.type))

  async function apply() {
    setBusy(true); setErr('')
    const routed = []
    try {
      // One write per tournament for its details (weigh-in, notes, …)
      const byEvent = new Map()
      for (const s of acting.filter(x => x.type === 'wrestling')) {
        const key = s.event.key
        byEvent.set(key, { event: s.event, fields: { ...(byEvent.get(key)?.fields || {}), ...s.fields } })
        routed.push(s.label)
      }
      for (const { event, fields } of byEvent.values()) {
        const d = details.rows.find(r => r.key === event.key)
        await check(details.upsert({ key: d?.key || event.key, date: event.date, title: event.summary, ...fields }))
      }
      const packs = acting.filter(x => x.type === 'packing')
      if (packs.length) { await check(packing.addMany(packs.map(s => s.fields))); routed.push(`${packs.length} packing item${packs.length === 1 ? '' : 's'}`) }
      for (const s of acting.filter(x => x.type === 'shopping')) { addGrocery(shopping, s.fields.name); routed.push(`Shopping: ${s.fields.name}`) }
      for (const s of acting.filter(x => x.type === 'reference')) { await check(reference.add({ ...s.fields, updated: new Date().toISOString().slice(0, 10) })); routed.push('Household Reference') }
      const opened = parsed.suggestions.filter(s => s.type === 'calendar' && pick.has(s.id))
      for (const s of opened) { window.open(s.link, '_blank', 'noopener,noreferrer'); routed.push('Opened Google Calendar') }
      await check(inbox.update(item, { status: 'Done', routed: routed.length ? [...new Set(routed)].join('; ') : 'Kept as a note' }))
      announceChange('wrestling', 'packing', 'shopping', 'grocery')
      onClose()
    } catch (e) { setErr(e.message || 'Something didn’t save. Nothing was archived; try again.'); setBusy(false) }
  }
  const check = async p => { const r = await p; if (r?.error) throw new Error(r.error === 'changed' ? 'This changed on another device. Reload and try again.' : 'Something didn’t save. Nothing was archived; try again.'); return r }

  const readable = parsed.suggestions.filter(s => s.type !== 'keep')
  return (
    <div className="overlay hub-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="overlay-box hub-modal ib-review" role="dialog" aria-modal="true" aria-label="Review">
        <button className="overlay-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        <div className="overlay-title">{item.title}</div>
        <div className="hub-modal-body">
          <p className="ib-kind"><b>Looks like:</b> {KIND_LABEL[parsed.kind]}</p>
          {parsed.missing.length > 0 && <p className="ib-warn">Not found in the text: {parsed.missing.join(', ')}.</p>}
          {readable.length === 0 && <p className="as-empty">Nothing to file automatically. You can keep it as a note.</p>}
          <ul className="ib-sugs">
            {readable.map(s => (
              <li key={s.id} className={`ib-sug is-${s.status}`}>
                {s.type === 'info'
                  ? <div className="ib-sug-info"><Icon name={s.status === 'conflict' ? 'alert' : 'check'} size="1em" /> <span>{s.label}{s.detail && <small>{s.detail}</small>}</span></div>
                  : (
                    <label>
                      <input type="checkbox" checked={pick.has(s.id)} onChange={() => toggle(s.id)} />
                      <span className="ib-sug-body">
                        <span>{s.label}{s.current && s.status === 'conflict' && <em> (now {s.current})</em>}</span>
                        {s.detail && <small>{s.detail}</small>}
                        {s.type === 'calendar' && <small>You approve it in Google Calendar; Home Base never edits the calendar itself.</small>}
                      </span>
                      <span className={`ib-chip is-${s.status}`}>{STATUS_LABEL[s.status]}</span>
                    </label>
                  )}
              </li>
            ))}
          </ul>
          <button className="gl-link-btn" onClick={() => setShowSource(v => !v)}>{showSource ? 'Hide the original' : 'Show the original'}</button>
          {showSource && <pre className="ib-source">{text}</pre>}
          {err && <p className="gl-error" role="alert">{err}</p>}
        </div>
        <div className="overlay-actions">
          <button className="overlay-btn cancel" onClick={() => inbox.update(item, { status: 'Archived', routed: 'Archived without changes' }).then?.(() => onClose()) ?? onClose()} disabled={busy}>Archive, no changes</button>
          <button className="overlay-btn submit" onClick={apply} disabled={busy || !ready}>
            {busy ? 'Filing…' : !ready ? 'Checking what’s saved…' : pick.size ? `File ${pick.size} thing${pick.size === 1 ? '' : 's'}` : 'Done'}
          </button>
        </div>
      </div>
    </div>
  )
}
