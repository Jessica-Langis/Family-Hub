import { useState, useMemo, useRef } from 'react'
import { useIntent, goTo } from '../../utils/intents'
import useFamilyContext from '../../family/useFamilyContext'
import { prepTimeline } from '../../family/intelligence'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import FitList from '../../components/FitList/FitList'
import EmptyState from '../../components/EmptyState/EmptyState'
import Icon from '../../components/Icon/Icon'
import PersonTag from '../../components/PersonTag/PersonTag'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import useHubTable from '../../api/useHubTable'
import useCalendarDays from '../../hooks/useCalendarDays'
import { countdownLabel, DAY_ABBR, normalizeDate } from '../../utils/calendar'
import {
  KIDS, PARENTS, PACKING_STARTER, collectTournaments, findDetails, kidsFor, packedFor,
  clock, leaveBy, directionsUrl,
} from '../../utils/wrestling'
import {
  SECTIONS, SECTION_HINT, TRIPS, FAMILY_LIBRARY, KID_SUGGESTIONS, tripSet, sectionOrder, cleanItem, matches,
} from '../../utils/packing'
import './Wrestling.css'

// ── Wrestling — the season on one screen ─────────────────────────────
// Left: every tournament on the family calendar for the next five months.
// Right: the one picked (the next one, until someone taps another) — when
// to leave, weigh-in, start time, drive, who's driving and bringing
// snacks, and the checklists: the Family list (prep, food, packing,
// locking up the house), made per trip from a trip-type set or the last
// trip's list, and each wrestler's own list, which stays the same from
// trip to trip. Check marks start fresh for every tournament. Dates,
// times and places come from the calendar; everything else is saved in
// the Wrestling and WrestlingPacking sheet tabs.
const FAMILY = 'Family'
const SEASON_DAYS = 150

const mmdd = ds => { const d = normalizeDate(ds); return d ? `${d.getMonth() + 1}/${d.getDate()}` : '' }
const dayAbbr = ds => { const d = normalizeDate(ds); return d ? DAY_ABBR[d.getDay()] : '' }
const longDate = ds => new Date(ds + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
const dateSpan = t => t.endDate !== t.date ? `${longDate(t.date)} – ${longDate(t.endDate)}` : longDate(t.date)
const leaveText = l => l ? `${l.estimated ? '~' : ''}${l.time}` : ''

// ── Left: the season ──────────────────────────────────────────────────
function SeasonList({ tournaments, detailRows, selectedKey, onSelect, loaded, failed, freshness }) {
  return (
    <Panel className="wr-season">
      <PanelHeader title="Season" badge={tournaments.length ? `${tournaments.length} coming up` : null} note={<AsOf parts={freshness} />} />
      {!loaded ? (
        <div className="reminder-empty">{failed ? "Couldn't load the calendar" : 'Loading calendar…'}</div>
      ) : tournaments.length === 0 ? (
        <EmptyState icon="medal">
          No tournaments on the calendar. Events with wrestling, tournament, dual or districts in the title show up here.
        </EmptyState>
      ) : (
        <FitList className="wr-list" title="Season" closeOnPick>
          {tournaments.map(t => {
            const d = findDetails(detailRows, t)
            const leave = leaveBy(t, d)
            return (
              <button
                key={t.key}
                type="button"
                className={`wr-row${t.key === selectedKey ? ' is-selected' : ''}`}
                aria-pressed={t.key === selectedKey}
                onClick={() => onSelect(t.key)}
              >
                <span className="wr-row-date">
                  <span className="wr-row-day">{dayAbbr(t.date)}</span>
                  <span className="wr-row-num">{mmdd(t.date)}</span>
                </span>
                <span className="wr-row-main">
                  <span className="wr-row-title">
                    {kidsFor(t, d).map(k => <PersonTag key={k} name={k} />)}
                    <span>{t.title}</span>
                  </span>
                  <span className="wr-row-sub">
                    {leave ? `Leave ${leaveText(leave)}` : t.time ? `Starts ${t.time}` : 'All day'}
                    {t.location && ` · ${t.location}`}
                  </span>
                </span>
                <span className="wr-row-when">{countdownLabel(t.date)}</span>
              </button>
            )
          })}
        </FitList>
      )}
    </Panel>
  )
}

// ── Packing lists ─────────────────────────────────────────────────────
// Rows in the WrestlingPacking tab. A wrestler's rows (kid = Ava/Mia,
// no event) are their gear list for every trip. Family rows (kid =
// Family) belong to one tournament (event = its key) and have a section.
const familyRowsFor = (rows, key) => rows
  .filter(r => r.kid === FAMILY && r.event === key)
  .sort((a, b) => sectionOrder(a.section) - sectionOrder(b.section))
const kidRowsFor = (rows, kid) => rows.filter(r => r.kid === kid && !r.event)
const listRows = (rows, list, key) => list === FAMILY ? familyRowsFor(rows, key) : kidRowsFor(rows, list)
const sectionOf = r => (SECTIONS.includes(r.section) ? r.section : 'Pack')

// The family list from the most recent other trip, for "Copy last trip"
function lastFamilyTrip(rows, key, detailRows) {
  const past = rows.filter(r => r.kid === FAMILY && r.event && r.event !== key && r.id > 0)
  if (!past.length) return null
  const event = past.reduce((a, b) => (b.id > a.id ? b : a)).event
  const d = detailRows.find(r => r.key === event)
  const label = d?.title ? `${d.title.replace(/^.*?\s[-–]\s/, '')} ${mmdd(d.date)}` : 'last trip'
  return { label, rows: past.filter(r => r.event === event) }
}

// ── The checklists on the tournament: Family, then each wrestler ──────
function Packing({ t, d, kids, rows, status, onRetry, lastTrip, onToggle, onEditList, onAddStarter, onAddFamily }) {
  const lists = [FAMILY, ...kids]
  const [pick, setPick] = useState(FAMILY)
  const cur = lists.includes(pick) ? pick : FAMILY
  const counts = Object.fromEntries(lists.map(l => {
    const items = listRows(rows, l, t.key).map(r => r.item)
    const packed = packedFor(d, l)
    return [l, { done: items.filter(i => packed.includes(i)).length, total: items.length }]
  }))
  const curRows = listRows(rows, cur, t.key)
  const packed = packedFor(d, cur)
  const title = cur === FAMILY ? 'Family list' : `What to Pack · ${cur}`

  const item = r => {
    const on = packed.includes(r.item)
    return (
      <button
        key={`${r.section || ''}|${r.item}`}
        type="button"
        className={`wr-pack-item${on ? ' is-packed' : ''}`}
        aria-pressed={on}
        onClick={() => onToggle(cur, r.item)}
      >
        <span className="wr-pack-box">{on && <Icon name="check" />}</span>
        <span className="wr-pack-name">{r.item}</span>
      </button>
    )
  }
  // Family items under a heading per section
  const familyChildren = () => {
    const out = []
    let last = null
    for (const r of curRows) {
      const s = sectionOf(r)
      if (s !== last) {
        const inSec = curRows.filter(x => sectionOf(x) === s)
        const done = inSec.filter(x => packed.includes(x.item)).length
        out.push(
          <div key={`h-${s}`} className="wr-pack-section">
            {s} <span className={`wr-pack-section-count${done === inSec.length ? ' is-done' : ''}`}>{done}/{inSec.length}</span>
          </div>
        )
        last = s
      }
      out.push(item(r))
    }
    return out
  }

  return (
    <div className="wr-pack" data-person={cur.toLowerCase()}>
      <div className="wr-pack-head">
        <div className="wr-pack-tabs" role="tablist" aria-label="Checklists">
          {lists.map(l => {
            const c = counts[l]
            return (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={l === cur}
                className="wr-pack-tab"
                style={c.total ? { '--packed': `${100 * c.done / c.total}%` } : undefined}
                data-person={l.toLowerCase()}
                onClick={() => setPick(l)}
              >
                {l === FAMILY ? <Icon name="house" size="1em" /> : <Icon name="backpack" size="1em" />}
                {l}
                {c.total > 0 && <span className={`wr-pack-count${c.done === c.total ? ' is-done' : ''}`}>{c.done}/{c.total}</span>}
              </button>
            )
          })}
        </div>
        <button className="add-btn" onClick={() => onEditList(cur)} aria-label={cur === FAMILY ? 'Change the family list' : `Change ${cur}'s packing list`}>
          <Icon name="pencil" size="1em" /> Edit
        </button>
      </div>
      {status !== 'ok' && curRows.length === 0 ? (
        // Never offer to start a list that just didn't load
        status === 'loading'
          ? <div className="hub-muted">Loading…</div>
          : <div className="hub-muted" role="alert">Couldn't load the packing lists — <button className="gl-link-btn" onClick={onRetry}>try again</button></div>
      ) : curRows.length === 0 ? (
        cur === FAMILY ? (
          <div className="wr-pack-start">
            <span className="hub-muted">Start this trip's list with everything you usually need:</span>
            <div className="hub-chips">
              {TRIPS.map(trip => (
                <button key={trip.id} type="button" className="wr-pack-starter" onClick={() => onAddFamily(tripSet(trip.id))}>
                  <Icon name="plus" size="1em" /> {trip.label}
                </button>
              ))}
              {lastTrip && (
                <button type="button" className="wr-pack-starter" onClick={() => onAddFamily(lastTrip.rows)}>
                  <Icon name="plus" size="1em" /> Copy {lastTrip.label}
                </button>
              )}
              <button type="button" className="wr-pack-starter" onClick={() => onEditList(FAMILY)}>
                <Icon name="pencil" size="1em" /> Pick items
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="wr-pack-starter wr-pack-starter-solo" onClick={() => onAddStarter(cur)}>
            <Icon name="plus" size="1em" /> Add the usual list
          </button>
        )
      ) : (
        <FitList className="wr-pack-list" title={title}>
          {cur === FAMILY ? familyChildren() : curRows.map(item)}
        </FitList>
      )}
    </div>
  )
}

// ── What's left to do before this tournament, worked back from it ──
// The same preparation timeline At a Glance's planning sheet shows
// (family/intelligence.js), for this one tournament. Missing details are
// flagged; tap one to fill it in. Announcements go through the Inbox.
function PrepStrip({ t, onEdit }) {
  const { ctx } = useFamilyContext()
  const g = prepTimeline(ctx, { horizon: 60 }).find(x => x.key === t.key)
  if (!g) return null
  return (
    <div className="wr-prep" aria-label="Getting ready">
      <span className="wr-prep-label"><Icon name="clock" size="1em" /> Getting ready</span>
      <div className="wr-prep-steps">
        {/* The times, driver and packing counts are already on this card:
            list only what nobody has filled in yet */}
        {g.open.length === 0 && <span className="wr-prep-step is-done"><Icon name="check" size="0.95em" /> All set</span>}
        {g.open.filter(s => s.missing).map(s => (
          <button key={s.id} type="button" className="wr-prep-step is-missing" onClick={onEdit}>
            <Icon name="question" size="0.95em" /> {s.label}
          </button>
        ))}
        {g.steps.filter(s => s.shortcut).map(s => (
          <button key={s.id} type="button" className="wr-prep-step" onClick={() => goTo(s.link.tab, s.link.intent)}>
            <Icon name="basket" size="0.95em" /> {s.label}
          </button>
        ))}
        <button type="button" className="wr-prep-step is-inbox" onClick={() => goTo('unwind', 'inbox')}><Icon name="inbox" size="0.95em" /> Add an announcement</button>
      </div>
    </div>
  )
}

// ── Right: the picked tournament ──────────────────────────────────────
function TournamentDetail({ t, d, saveError, onSave, onEdit, children }) {
  const leave = leaveBy(t, d)
  const facts = [
    { label: 'Leave by', value: leaveText(leave), hint: leave?.estimated ? 'estimate' : '', main: true },
    { label: 'Weigh-in', value: clock(d?.weighIn) },
    { label: 'Starts',   value: t.time || 'All day' },
    { label: 'Drive',    value: d?.drive ? `${d.drive} min` : '' },
  ]

  return (
    <Panel className="wr-detail">
      <PanelHeader
        title={t.title}
        badge={saveError ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span> : countdownLabel(t.date)}
        actions={<button className="add-btn" onClick={onEdit}><Icon name="pencil" size="1em" /> Details</button>}
      />
      <div className="wr-detail-body">
        <div className="wr-when">
          <span className="wr-when-date"><Icon name="calendar" size="1em" /> {dateSpan(t)}</span>
          {t.location && (
            <a className="wr-directions" href={directionsUrl(t.location)} target="_blank" rel="noreferrer">
              <Icon name="pin" size="1em" /> {t.location} <Icon name="external" size="0.85em" />
            </a>
          )}
        </div>

        <div className="wr-facts">
          {facts.map(f => (
            <button
              key={f.label}
              type="button"
              className={`wr-fact${f.main ? ' is-main' : ''}${f.value ? '' : ' is-empty'}`}
              onClick={onEdit}
            >
              <span className="wr-fact-label">{f.label}{f.hint && <span className="wr-fact-hint"> · {f.hint}</span>}</span>
              <span className="wr-fact-value">{f.value || 'Add'}</span>
            </button>
          ))}
        </div>

        <PrepStrip t={t} onEdit={onEdit} />

        <div className="wr-duties">
          <div className="wr-duty">
            <span className="wr-duty-label"><Icon name="car" /> Driving</span>
            <Chips label="Driving" people multi options={PARENTS} value={d?.driver} onChange={v => onSave({ driver: v })} />
          </div>
          <div className="wr-duty">
            <span className="wr-duty-label"><Icon name="basket" /> Snacks</span>
            <Chips label="Snacks" people multi options={PARENTS} value={d?.snacks} onChange={v => onSave({ snacks: v })} />
          </div>
        </div>

        {d?.notes && <div className="wr-notes"><Icon name="note" size="1em" /> {d.notes}</div>}

        {children}
      </div>
    </Panel>
  )
}

// ── Pop-up: the details the calendar doesn't have ─────────────────────
function DetailsForm({ t, d, onSave, onClose }) {
  const [f, setF] = useState({
    kids: kidsFor(t, d).join(','),
    weighIn: d?.weighIn || '',
    depart: d?.depart || '',
    drive: d?.drive || '',
    notes: d?.notes || '',
  })
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }))
  const estimate = leaveBy(t, { ...f, depart: '' })

  function save() {
    onSave({ ...f, drive: String(f.drive).replace(/\D/g, '') })
    onClose()
  }

  return (
    <Modal
      title={t.title}
      onClose={onClose}
      actions={<>
        <button className="overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="overlay-btn submit" onClick={save}>Save</button>
      </>}
    >
      <Field label="Who's wrestling" group>
        <Chips label="Who's wrestling" people multi options={KIDS} value={f.kids} onChange={v => setF(s => ({ ...s, kids: v }))} />
      </Field>
      <div className="hub-field-row">
        <Field label="Weigh-in">
          <input type="time" className="overlay-input" value={f.weighIn} onChange={set('weighIn')} />
        </Field>
        <Field label="Drive (minutes)">
          <input type="number" inputMode="numeric" min="0" className="overlay-input" value={f.drive} onChange={set('drive')} />
        </Field>
      </div>
      <Field
        label="Leave by"
        hint={f.depart ? 'Clear it to have it worked out from weigh-in and drive time'
          : estimate ? `Blank uses ~${estimate.time}: weigh-in minus the drive and 15 minutes`
          : 'Blank works it out from weigh-in (or start time) and the drive'}
      >
        <input type="time" className="overlay-input" value={f.depart} onChange={set('depart')} />
      </Field>
      <Field label="Notes">
        <textarea className="overlay-input hub-textarea" rows={3} value={f.notes} onChange={set('notes')}
          placeholder="Gym entrance, parking, what to eat before weigh-in…" />
      </Field>
    </Modal>
  )
}

// ── Quick-add chips: tap one to put it on the list ─────────────────────
function Suggestions({ items, onPick, showSection, empty }) {
  if (!items.length) return empty ? <div className="hub-muted">{empty}</div> : null
  return (
    <div className="hub-chips wr-suggest">
      {items.map(s => (
        <button key={s.item} type="button" className="hub-chip" onClick={() => onPick(s)}>
          <Icon name="plus" size="0.85em" /> {s.item}
          {showSection && <span className="wr-suggest-section"> · {s.section}</span>}
        </button>
      ))}
    </div>
  )
}

const SUGGEST_MAX = 30

// ── Pop-up: change one wrestler's packing list ─────────────────────────
function PackingEditor({ kid, packing, onClose }) {
  const [val, setVal] = useState('')
  const rows = kidRowsFor(packing.rows, kid)
  const other = KIDS.find(k => k !== kid)
  const otherItems = kidRowsFor(packing.rows, other).map(r => r.item)
  const have = new Set(rows.map(r => r.item.toLowerCase()))
  const q = val.trim()

  // Everything either wrestler has had on a list, plus the usual gear
  const pool = [...new Map([...PACKING_STARTER, ...KID_SUGGESTIONS, ...otherItems]
    .map(i => [i.toLowerCase(), { item: i }])).values()]
  const suggestions = pool
    .filter(s => !have.has(s.item.toLowerCase()) && (!q || matches(s.item, q)))
    .slice(0, SUGGEST_MAX)

  function add(raw) {
    const item = cleanItem(raw)
    setVal('')
    if (!item || have.has(item.toLowerCase())) return
    packing.add({ kid, item })
  }
  const addAll = list => {
    const fresh = list.filter(i => !have.has(i.toLowerCase()))
    if (fresh.length) packing.addMany(fresh.map(item => ({ kid, item })))
  }

  return (
    <Modal title={`${kid}'s packing list`} onClose={onClose}
      actions={<button className="overlay-btn submit" onClick={onClose}>Done</button>}>
      {rows.length === 0 && <div className="hub-muted">Nothing on the list yet.</div>}
      <div className="hub-edit-list" data-person={kid.toLowerCase()}>
        {rows.map(r => (
          <div key={r.id} className="reminder-item">
            <span className="reminder-dot" />
            <span className="reminder-text">{r.item}</span>
            <button className="reminder-delete" onClick={() => packing.remove(r)} aria-label={`Remove ${r.item}`}><Icon name="x" /></button>
          </div>
        ))}
      </div>
      <div className="hub-add-row">
        <input className="overlay-input" placeholder="Type to add or search" value={val}
          onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === 'Enter' && add(val)} />
        <button className="overlay-btn submit" onClick={() => add(val)} disabled={!q}>Add</button>
      </div>
      <Field label={q ? 'Matches' : 'Quick add'} group>
        <Suggestions items={suggestions} onPick={s => add(s.item)}
          empty={q ? 'Nothing like that yet. Tap Add to put it on the list.' : 'Everything suggested is on the list.'} />
      </Field>
      <div className="hub-chips">
        <button type="button" className="hub-chip" onClick={() => addAll(PACKING_STARTER)}>Add the usual items</button>
        {otherItems.length > 0 && (
          <button type="button" className="hub-chip" onClick={() => addAll(otherItems)}>Copy {other}'s list</button>
        )}
      </div>
    </Modal>
  )
}

// ── Pop-up: this trip's Family list ────────────────────────────────────
// Type to search everything the family has packed before (the usual
// list plus anything typed on earlier trips), or browse a section's
// suggestions, or add a whole trip-type set at once.
function FamilyEditor({ t, packing, lastTrip, onAddMany, onClose }) {
  const [val, setVal] = useState('')
  const [section, setSection] = useState('Pack')
  const rows = familyRowsFor(packing.rows, t.key)
  const have = new Set(rows.map(r => r.item.toLowerCase()))
  const q = val.trim()

  // The usual list, then anything else typed on an earlier trip
  const pool = useMemo(() => {
    const m = new Map(FAMILY_LIBRARY.map(s => [s.item.toLowerCase(), s]))
    for (const r of packing.rows) {
      if (r.kid !== FAMILY || !r.item) continue
      const k = r.item.toLowerCase()
      if (!m.has(k)) m.set(k, { item: r.item, section: sectionOf(r) })
    }
    return [...m.values()]
  }, [packing.rows])
  const fresh = s => !have.has(s.item.toLowerCase())
  const suggestions = q
    ? pool.filter(s => fresh(s) && matches(s.item, q)).slice(0, SUGGEST_MAX)
    : pool.filter(s => fresh(s) && s.section === section)

  function add(raw, sec) {
    const item = cleanItem(raw)
    setVal('')
    if (!item || have.has(item.toLowerCase())) return
    // Something typed that's been on a list before keeps its section
    const known = pool.find(s => s.item.toLowerCase() === item.toLowerCase())
    const s = sec || known?.section || section
    packing.add({ kid: FAMILY, event: t.key, section: s, item: known?.item || item })
  }

  const grouped = SECTIONS.map(s => ({ s, rows: rows.filter(r => sectionOf(r) === s) })).filter(g => g.rows.length)

  return (
    <Modal title={`Family list · ${t.title}`} onClose={onClose}
      actions={<button className="overlay-btn submit" onClick={onClose}>Done</button>}>
      <div className="hub-add-row">
        <input className="overlay-input" placeholder="Type to add or search past lists" value={val}
          onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === 'Enter' && add(val)} />
        <button className="overlay-btn submit" onClick={() => add(val)} disabled={!q}>Add</button>
      </div>
      {!q && (
        <Field label="Section" hint={SECTION_HINT[section]} group>
          <Chips label="Section" options={SECTIONS} value={section} onChange={v => v && setSection(v)} />
        </Field>
      )}
      <Field label={q ? 'Matches from past lists' : `Quick add · ${section}`} group>
        <Suggestions items={suggestions} showSection={!!q} onPick={s => add(s.item, s.section)}
          empty={q ? `Nothing like that yet. Tap Add to put it under ${section}.` : `Everything usual for ${section} is on the list.`} />
      </Field>
      <Field label="Add a whole set" group>
        <div className="hub-chips">
          {TRIPS.map(trip => {
            const n = tripSet(trip.id).filter(fresh).length
            return (
              <button key={trip.id} type="button" className="hub-chip" disabled={!n}
                onClick={() => onAddMany(tripSet(trip.id))}>
                {trip.label}{n ? ` +${n}` : ' ✓'}
              </button>
            )
          })}
          {lastTrip && (
            <button type="button" className="hub-chip" onClick={() => onAddMany(lastTrip.rows)}>Copy {lastTrip.label}</button>
          )}
        </div>
      </Field>
      <div className="hub-field-label">On this trip's list ({rows.length})</div>
      {rows.length === 0 && <div className="hub-muted">Nothing yet.</div>}
      {grouped.map(g => (
        <div key={g.s} className="hub-edit-list wr-edit-section" data-person="family">
          <div className="wr-pack-section">{g.s}</div>
          {g.rows.map(r => (
            <div key={r.id} className="reminder-item">
              <span className="reminder-dot" />
              <span className="reminder-text">{r.item}</span>
              <button className="reminder-delete" onClick={() => packing.remove(r)} aria-label={`Remove ${r.item}`}><Icon name="x" /></button>
            </div>
          ))}
        </div>
      ))}
    </Modal>
  )
}

// ── Page ──────────────────────────────────────────────────────────────
export default function Wrestling() {
  const { calDays, loaded, loadedAt: calAt, failed } = useCalendarDays(SEASON_DAYS)
  const details = useHubTable('wrestling', { key: 'key' })
  const packing = useHubTable('wrestling_packing')
  const tournaments = useMemo(() => collectTournaments(calDays), [calDays])
  const [selKey, setSelKey] = useState(null)
  const [editing, setEditing] = useState(false)
  const [listName, setListName] = useState(null)
  const detailRef = useRef(null)

  // "Tournament Prep" from At a Glance: that tournament's board
  useIntent('wrestling', intent => {
    if (!intent.startsWith('prep')) return false
    const key = intent.split(':').slice(1).join(':')
    if (key) setSelKey(key)
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    return true
  })

  const t = tournaments.find(x => x.key === selKey) || tournaments[0] || null
  const d = findDetails(details.rows, t)
  const lastTrip = t ? lastFamilyTrip(packing.rows, t.key, details.rows) : null

  // Details saved under an older key (date + title) stay under that key
  const save = fields => details.upsert({ key: d?.key || t.key, date: t.date, title: t.summary, ...fields })
  const addStarter = kid => packing.addMany(PACKING_STARTER.map(item => ({ kid, item })))
  // Family items ({ item, section }) onto this trip's list, skipping repeats
  function addFamily(list) {
    const have = new Set(familyRowsFor(packing.rows, t.key).map(r => r.item.toLowerCase()))
    const fresh = []
    for (const s of list) {
      const k = s.item.toLowerCase()
      if (have.has(k)) continue
      have.add(k)
      fresh.push({ kid: FAMILY, event: t.key, section: sectionOf(s), item: s.item })
    }
    if (fresh.length) packing.addMany(fresh)
  }
  // Check marks are saved in list order, dropping anything no longer on it
  function toggle(list, item) {
    const items = listRows(packing.rows, list, t.key).map(r => r.item)
    const was = packedFor(d, list)
    const next = was.includes(item) ? was.filter(i => i !== item) : [...was, item]
    save({ [`packed${list}`]: items.filter(i => next.includes(i)).join('|') })
  }

  // On a phone the details sit above the list — bring them back into view
  function select(key) {
    setSelKey(key)
    if (window.matchMedia('(max-width: 640px)').matches) {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="wr-content">
      <div className="wr-col-season">
        <SeasonList
          tournaments={tournaments}
          detailRows={details.rows}
          selectedKey={t?.key}
          onSelect={select}
          loaded={loaded}
          failed={failed}
          freshness={[['calendar', calAt], ['wrestling', details.loadedAt], ['wrestling_packing', packing.loadedAt]]}
        />
      </div>
      <div className="wr-col-detail" ref={detailRef}>
        {t ? (
          <TournamentDetail
            t={t}
            d={d}
            saveError={details.saveError || packing.saveError}
            onSave={save}
            onEdit={() => setEditing(true)}
          >
            <Packing
              t={t}
              d={d}
              kids={kidsFor(t, d)}
              rows={packing.rows}
              status={packing.status}
              onRetry={packing.reload}
              lastTrip={lastTrip}
              onToggle={toggle}
              onEditList={setListName}
              onAddStarter={addStarter}
              onAddFamily={addFamily}
            />
          </TournamentDetail>
        ) : (
          <Panel className="wr-detail">
            <EmptyState icon="backpack">
              {loaded ? 'Pick a tournament to see when to leave, who’s driving and what to pack' : 'Loading…'}
            </EmptyState>
          </Panel>
        )}
      </div>

      {editing && t && <DetailsForm t={t} d={d} onSave={save} onClose={() => setEditing(false)} />}
      {listName === FAMILY && t && (
        <FamilyEditor t={t} packing={packing} lastTrip={lastTrip} onAddMany={addFamily} onClose={() => setListName(null)} />
      )}
      {listName && listName !== FAMILY && <PackingEditor kid={listName} packing={packing} onClose={() => setListName(null)} />}
    </div>
  )
}
