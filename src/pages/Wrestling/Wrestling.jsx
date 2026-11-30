import { useState, useMemo, useRef } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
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
import './Wrestling.css'

// ── Wrestling — the season on one screen ─────────────────────────────
// Left: every tournament on the family calendar for the next five months.
// Right: the one picked (the next one, until someone taps another) — when
// to leave, weigh-in, start time, drive, who's driving and bringing
// snacks, and each wrestler's packing checklist, which starts fresh for
// every tournament. Dates, times and places come from the calendar;
// everything else is saved in the Wrestling sheet tab.
const SEASON_DAYS = 150

const mmdd = ds => { const d = normalizeDate(ds); return d ? `${d.getMonth() + 1}/${d.getDate()}` : '' }
const dayAbbr = ds => { const d = normalizeDate(ds); return d ? DAY_ABBR[d.getDay()] : '' }
const longDate = ds => new Date(ds + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
const dateSpan = t => t.endDate !== t.date ? `${longDate(t.date)} – ${longDate(t.endDate)}` : longDate(t.date)
const leaveText = l => l ? `${l.estimated ? '~' : ''}${l.time}` : ''

// ── Left: the season ──────────────────────────────────────────────────
function SeasonList({ tournaments, detailRows, selectedKey, onSelect, loaded, failed }) {
  return (
    <Panel className="wr-season">
      <PanelHeader title="Season" badge={tournaments.length ? `${tournaments.length} coming up` : null} />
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

// ── One wrestler's packing checklist ──────────────────────────────────
// Titled "What to Pack"; when both kids go, each list names its wrestler.
function PackingList({ kid, showKid, items, packed, onToggle, onEditList, onAddStarter }) {
  const done = items.filter(i => packed.includes(i)).length
  const title = showKid ? `What to Pack · ${kid}` : 'What to Pack'
  return (
    <div className="wr-pack" data-person={kid.toLowerCase()}>
      <div className="wr-pack-head">
        <span className="wr-pack-title"><Icon name="backpack" /> {title}</span>
        {items.length > 0 && (
          <span className={`wr-pack-count${done === items.length ? ' is-done' : ''}`}>{done}/{items.length}</span>
        )}
        <button className="add-btn" onClick={onEditList} aria-label={`Change ${kid}'s packing list`}>
          <Icon name="pencil" size="1em" />
        </button>
      </div>
      {items.length === 0 ? (
        <button type="button" className="wr-pack-starter" onClick={onAddStarter}>
          <Icon name="plus" size="1em" /> Add the usual list
        </button>
      ) : (
        <FitList className="wr-pack-list" title={title}>
          {items.map(item => {
            const on = packed.includes(item)
            return (
              <button
                key={item}
                type="button"
                className={`wr-pack-item${on ? ' is-packed' : ''}`}
                aria-pressed={on}
                onClick={() => onToggle(item)}
              >
                <span className="wr-pack-box">{on && <Icon name="check" />}</span>
                <span className="wr-pack-name">{item}</span>
              </button>
            )
          })}
        </FitList>
      )}
    </div>
  )
}

// ── Right: the picked tournament ──────────────────────────────────────
function TournamentDetail({ t, d, packingRows, saveError, onSave, onEdit, onEditList, onAddStarter }) {
  const kids = kidsFor(t, d)
  const leave = leaveBy(t, d)
  const facts = [
    { label: 'Leave by', value: leaveText(leave), hint: leave?.estimated ? 'estimate' : '', main: true },
    { label: 'Weigh-in', value: clock(d?.weighIn) },
    { label: 'Starts',   value: t.time || 'All day' },
    { label: 'Drive',    value: d?.drive ? `${d.drive} min` : '' },
  ]

  function toggle(kid, item) {
    const items = packingRows.filter(r => r.kid === kid).map(r => r.item)
    const was = packedFor(d, kid)
    const next = was.includes(item) ? was.filter(i => i !== item) : [...was, item]
    // Saved in list order, dropping anything no longer on the list
    onSave({ [`packed${kid}`]: items.filter(i => next.includes(i)).join('|') })
  }

  return (
    <Panel className="wr-detail">
      <PanelHeader
        title={t.title}
        badge={saveError ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span> : countdownLabel(t.date)}
        actions={<button className="add-btn" onClick={onEdit}><Icon name="pencil" size="1em" /> Details</button>}
      />
      <div className="wr-detail-body">
        <div className="wr-when">
          <span className="wr-when-date">{dateSpan(t)}</span>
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

        <div className="wr-packing" data-count={kids.length}>
          {kids.map(kid => (
            <PackingList
              key={kid}
              kid={kid}
              showKid={kids.length > 1}
              items={packingRows.filter(r => r.kid === kid).map(r => r.item)}
              packed={packedFor(d, kid)}
              onToggle={item => toggle(kid, item)}
              onEditList={() => onEditList(kid)}
              onAddStarter={() => onAddStarter(kid)}
            />
          ))}
        </div>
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

// ── Pop-up: change one wrestler's packing list ─────────────────────────
function PackingEditor({ kid, packing, onClose }) {
  const [val, setVal] = useState('')
  const rows = packing.rows.filter(r => r.kid === kid)
  const other = KIDS.find(k => k !== kid)
  const otherItems = packing.rows.filter(r => r.kid === other).map(r => r.item)
  const have = new Set(rows.map(r => r.item.toLowerCase()))

  function add() {
    // "|" separates packed items in the sheet, so it can't be in a name
    const item = val.replace(/\|/g, '/').trim()
    if (!item || have.has(item.toLowerCase())) { setVal(''); return }
    packing.add({ kid, item })
    setVal('')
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
        <input className="overlay-input" placeholder="Add an item" value={val}
          onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
        <button className="overlay-btn submit" onClick={add} disabled={!val.trim()}>Add</button>
      </div>
      <div className="hub-chips">
        <button type="button" className="hub-chip" onClick={() => addAll(PACKING_STARTER)}>Add the usual items</button>
        {otherItems.length > 0 && (
          <button type="button" className="hub-chip" onClick={() => addAll(otherItems)}>Copy {other}'s list</button>
        )}
      </div>
    </Modal>
  )
}

// ── Page ──────────────────────────────────────────────────────────────
export default function Wrestling() {
  const { calDays, loaded, failed } = useCalendarDays(SEASON_DAYS)
  const details = useHubTable('wrestling', { key: 'key' })
  const packing = useHubTable('wrestling_packing', { identity: ['kid', 'item'] })
  const tournaments = useMemo(() => collectTournaments(calDays), [calDays])
  const [selKey, setSelKey] = useState(null)
  const [editing, setEditing] = useState(false)
  const [listKid, setListKid] = useState(null)
  const detailRef = useRef(null)

  const t = tournaments.find(x => x.key === selKey) || tournaments[0] || null
  const d = findDetails(details.rows, t)

  // Details saved under an older key (date + title) stay under that key
  const save = fields => details.upsert({ key: d?.key || t.key, date: t.date, title: t.summary, ...fields })
  const addStarter = kid => packing.addMany(PACKING_STARTER.map(item => ({ kid, item })))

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
        />
      </div>
      <div className="wr-col-detail" ref={detailRef}>
        {t ? (
          <TournamentDetail
            t={t}
            d={d}
            packingRows={packing.rows}
            saveError={details.saveError || packing.saveError}
            onSave={save}
            onEdit={() => setEditing(true)}
            onEditList={setListKid}
            onAddStarter={addStarter}
          />
        ) : (
          <Panel className="wr-detail">
            <EmptyState icon="backpack">
              {loaded ? 'Pick a tournament to see when to leave, who’s driving and what to pack' : 'Loading…'}
            </EmptyState>
          </Panel>
        )}
      </div>

      {editing && t && <DetailsForm t={t} d={d} onSave={save} onClose={() => setEditing(false)} />}
      {listKid && <PackingEditor kid={listKid} packing={packing} onClose={() => setListKid(null)} />}
    </div>
  )
}
