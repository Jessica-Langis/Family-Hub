import { useState, useMemo } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import FitList from '../../components/FitList/FitList'
import EmptyState from '../../components/EmptyState/EmptyState'
import Icon from '../../components/Icon/Icon'
import PersonTag from '../../components/PersonTag/PersonTag'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import useHubTable from '../../api/useHubTable'
import useCalendarDays from '../../hooks/useCalendarDays'
import { countdownLabel, evSummary, normalizeDate, EVENT_PEOPLE } from '../../utils/calendar'
import { collectTournaments, isTournament, directionsUrl } from '../../utils/wrestling'
import { useIntent } from '../../utils/intents'
import {
  ADVENTURE_KINDS, ADVENTURE_STARTERS, SEASONS, MAX_DRIVE_MIN, seasonOf, inSeason, isBeen, suggestFor,
} from '../../utils/adventures'
import './Outings.css'

// ── Outings — protect Sundays, and keep a list of places to go ────────
// Sundays (left): the next dozen, read from the family calendar. One with
// a wrestling event is taken; every other one is open and gets a
// suggestion from the adventure list (in season, under 90 minutes away,
// places nobody's been yet first). "Plan it" saves the plan in the
// SundayPlans sheet tab. Adventures (right): hikes, paddling spots,
// picnic places… with a been-there check, best season and notes; anyone
// can add one.
const PLAN_DAYS = 91

const mmdd = ds => { const d = normalizeDate(ds); return d ? `${d.getMonth() + 1}/${d.getDate()}` : '' }
const adventureMeta = a => [a.kind, a.drive && `${a.drive} min`, a.seasons ? a.seasons.split(',').join(', ') : 'Any season']
  .filter(Boolean).join(' · ')

// ── Sundays ───────────────────────────────────────────────────────────
function SundayRow({ s, plan, suggestion, onPlan, onShuffle, onEdit, onClear }) {
  const state = plan ? 'planned' : s.open ? 'open' : 'taken'
  return (
    <div className={`sun-row is-${state}`}>
      <div className="sun-date">
        <span className="sun-num">{mmdd(s.date)}</span>
        <span className="sun-countdown">{countdownLabel(s.date)}</span>
      </div>
      <div className="sun-body">
        {state === 'planned' && <span className="sun-status"><Icon name="check" /> {plan}</span>}
        {state === 'taken' && (
          <span className="sun-status">
            <Icon name="medal" /> {s.wrestling.map(t => (t.person ? `${t.person} · ` : '') + t.title).join(', ')}
          </span>
        )}
        {state === 'open' && (
          suggestion ? (
            <span className="sun-status">
              Open · try <b>{suggestion.name}</b>
              <span className="sun-meta"> {adventureMeta(suggestion)}</span>
            </span>
          ) : (
            <span className="sun-status">Open · add places to get ideas</span>
          )
        )}
        {s.other.length > 0 && <span className="sun-also">Also: {s.other.join(', ')}</span>}
      </div>
      <div className="sun-actions">
        {state === 'open' && suggestion && (
          <>
            <button className="sun-btn is-primary" onClick={() => onPlan(suggestion.name)}>Plan it</button>
            <button className="sun-btn" onClick={onShuffle} aria-label="Suggest another place" title="Suggest another place">
              <Icon name="dice" />
            </button>
          </>
        )}
        <button className="sun-btn" onClick={onEdit} aria-label="Plan something else" title="Plan something else">
          <Icon name="pencil" />
        </button>
        {state === 'planned' && (
          <button className="sun-btn" onClick={onClear} aria-label="Clear the plan" title="Clear the plan"><Icon name="x" /></button>
        )}
      </div>
    </div>
  )
}

function SundayPlanner({ sundays, plans, adventures, loaded, failed, saveError, onSetPlan }) {
  const [shuffle, setShuffle] = useState({})
  const [editing, setEditing] = useState(null) // Sunday being planned by hand
  const suggestions = useMemo(() => suggestFor(sundays, adventures, plans, shuffle), [sundays, adventures, plans, shuffle])
  const openCount = sundays.filter(s => s.open).length
  // "Plan Sunday" from At a Glance: the next open Sunday's plan form
  useIntent('outings', intent => {
    if (intent !== 'plan-sunday') return false
    const s = sundays.find(x => x.open && !plans[x.date]) || sundays[0]
    if (s) setEditing(s)
    return true
  })

  return (
    <Panel className="sun-panel">
      <PanelHeader
        title="Sundays"
        badge={saveError
          ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span>
          : sundays.length ? `${openCount} of ${sundays.length} open` : null}
      />
      {!loaded ? (
        <div className="reminder-empty">{failed ? "Couldn't load the calendar" : 'Loading calendar…'}</div>
      ) : (
        <FitList className="sun-list" title="Sundays">
          {sundays.map(s => (
            <SundayRow
              key={s.date}
              s={s}
              plan={plans[s.date]}
              suggestion={suggestions[s.date]}
              onPlan={name => onSetPlan(s.date, name)}
              onShuffle={() => setShuffle(m => ({ ...m, [s.date]: (m[s.date] || 0) + 1 }))}
              onEdit={() => setEditing(s)}
              onClear={() => onSetPlan(s.date, '')}
            />
          ))}
        </FitList>
      )}
      {editing && (
        <PlanForm
          sunday={editing}
          current={plans[editing.date] || ''}
          adventures={adventures}
          onSave={plan => onSetPlan(editing.date, plan)}
          onClose={() => setEditing(null)}
        />
      )}
    </Panel>
  )
}

function PlanForm({ sunday, current, adventures, onSave, onClose }) {
  const [val, setVal] = useState(current)
  const season = seasonOf(new Date(sunday.date + 'T00:00:00'))
  const ideas = adventures.filter(a => inSeason(a, season)).map(a => a.name)
  const save = () => { onSave(val.trim()); onClose() }
  return (
    <Modal
      title={`Sunday ${mmdd(sunday.date)}`}
      onClose={onClose}
      actions={<>
        <button className="overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="overlay-btn submit" onClick={save}>Save</button>
      </>}
    >
      <Field label="Plan">
        <input className="overlay-input" value={val} autoFocus placeholder="e.g. Sledding, then cocoa"
          onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} />
      </Field>
      {ideas.length > 0 && (
        <Field label={`In season (${season.toLowerCase()})`} group>
          <Chips label="Places in season" options={ideas} value={ideas.includes(val) ? val : ''} onChange={v => setVal(v)} />
        </Field>
      )}
    </Modal>
  )
}

// ── Adventures ────────────────────────────────────────────────────────
const FILTERS = { 'Want to go': a => !isBeen(a), 'Been there': isBeen, All: () => true }

function AdventuresPanel({ table }) {
  const [filter, setFilter] = useState('Want to go')
  const [editing, setEditing] = useState(null) // an adventure, or {} for a new one
  const season = seasonOf(new Date())
  const list = table.rows
    .filter(FILTERS[filter])
    .sort((a, b) => isBeen(a) - isBeen(b)
      || inSeason(b, season) - inSeason(a, season)
      || a.name.localeCompare(b.name))
  const have = new Set(table.rows.map(a => a.name.toLowerCase()))
  const starters = ADVENTURE_STARTERS.filter(a => !have.has(a.name.toLowerCase()))
  const addStarters = () => table.addMany(starters.map(a => ({ ...a, been: '', drive: '' })))

  return (
    <Panel className="adv-panel">
      <PanelHeader
        title="Adventures"
        badge={table.saveError ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span> : null}
        actions={<>
          <Chips label="Show" options={Object.keys(FILTERS)} value={filter} onChange={v => setFilter(v || filter)} />
          <button className="add-btn" onClick={() => setEditing({})}><Icon name="plus" size="1em" /> Add</button>
        </>}
      />
      {table.status === 'loading' ? (
        <div className="reminder-empty">Loading…</div>
      ) : table.rows.length === 0 ? (
        <div className="adv-empty">
          <EmptyState icon="mountain">No places yet. Add the hikes, paddle spots and picnic places you want to try.</EmptyState>
          <button className="wr-pack-starter" onClick={addStarters}>
            <Icon name="plus" size="1em" /> Add {starters.length} Chelan County ideas
          </button>
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon="mountain">{filter === 'Been there' ? 'Nowhere checked off yet' : 'You’ve been everywhere on the list!'}</EmptyState>
      ) : (
        <FitList className="adv-list" title="Adventures">
          {list.map(a => {
            const been = isBeen(a)
            return (
              <div key={a.id} className={`adv-row${inSeason(a, season) ? '' : ' is-off-season'}`}>
                <button
                  className={`chore-check-btn${been ? ' done' : ''}`}
                  aria-pressed={been}
                  aria-label={`Been to ${a.name}`}
                  title="Been there"
                  onClick={() => table.update(a, { been: been ? '' : 'Yes' })}
                ><Icon name="check" /></button>
                <button type="button" className="adv-body" onClick={() => setEditing(a)}>
                  <span className="adv-name">{a.name}</span>
                  <span className="adv-meta">{adventureMeta(a)}</span>
                  {a.notes && <span className="adv-notes">{a.notes}</span>}
                </button>
                {a.addedBy && <PersonTag name={a.addedBy} />}
              </div>
            )
          })}
        </FitList>
      )}
      {editing && (
        <AdventureForm
          adventure={editing}
          starters={starters}
          onAddStarters={() => { addStarters(); setEditing(null) }}
          onSave={fields => (editing.id ? table.update(editing, fields) : table.add({ been: '', ...fields }))}
          onDelete={() => table.remove(editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </Panel>
  )
}

function AdventureForm({ adventure, starters, onAddStarters, onSave, onDelete, onClose }) {
  const isNew = !adventure.id
  const [f, setF] = useState({
    name: adventure.name || '',
    kind: adventure.kind || '',
    drive: adventure.drive || '',
    seasons: adventure.seasons || '',
    place: adventure.place || '',
    notes: adventure.notes || '',
    addedBy: adventure.addedBy || '',
  })
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }))
  const pick = k => v => setF(s => ({ ...s, [k]: v }))
  const where = f.place || f.name

  function save() {
    if (!f.name.trim()) return
    onSave({ ...f, name: f.name.trim(), drive: String(f.drive).replace(/\D/g, '') })
    onClose()
  }

  return (
    <Modal
      title={isNew ? 'Add a place' : f.name || 'Place'}
      onClose={onClose}
      actions={<>
        {!isNew && (
          <button className="overlay-btn danger" onClick={() => { onDelete(); onClose() }}>
            <Icon name="trash" size="1em" /> Delete
          </button>
        )}
        <button className="overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="overlay-btn submit" onClick={save} disabled={!f.name.trim()}>Save</button>
      </>}
    >
      <Field label="Name">
        <input className="overlay-input" value={f.name} autoFocus={isNew} onChange={set('name')} placeholder="e.g. Saddle Rock" />
      </Field>
      <Field label="Type" group>
        <Chips label="Type" options={ADVENTURE_KINDS} value={f.kind} onChange={pick('kind')} />
      </Field>
      <Field label="Best season" hint="None picked means any time of year" group>
        <Chips label="Best season" multi options={SEASONS} value={f.seasons} onChange={pick('seasons')} />
      </Field>
      <div className="hub-field-row">
        <Field label="Drive (minutes)" hint={`Sunday ideas stay under ${MAX_DRIVE_MIN}`}>
          <input type="number" inputMode="numeric" min="0" className="overlay-input" value={f.drive} onChange={set('drive')} />
        </Field>
        <Field label="Map search">
          <input className="overlay-input" value={f.place} onChange={set('place')} placeholder="Trailhead or address" />
        </Field>
      </div>
      <Field label="Notes">
        <textarea className="overlay-input hub-textarea" rows={2} value={f.notes} onChange={set('notes')}
          placeholder="Parking pass, bring bug spray, best picnic table…" />
      </Field>
      <Field label="Added by" group>
        <Chips label="Added by" people options={EVENT_PEOPLE} value={f.addedBy} onChange={pick('addedBy')} />
      </Field>
      {where && !isNew && (
        <a className="wr-directions" href={directionsUrl(where)} target="_blank" rel="noreferrer">
          <Icon name="pin" size="1em" /> Directions <Icon name="external" size="0.85em" />
        </a>
      )}
      {isNew && starters.length > 0 && (
        <button type="button" className="hub-chip" onClick={onAddStarters}>
          Or add {starters.length} Chelan County ideas
        </button>
      )}
    </Modal>
  )
}

// ── Page ──────────────────────────────────────────────────────────────
export default function Outings() {
  const { calDays, loaded, failed } = useCalendarDays(PLAN_DAYS)
  const adventures = useHubTable('adventures', { identity: ['name'] })
  const planTable  = useHubTable('sunday_plans', { key: 'date' })

  const sundays = useMemo(() => {
    const tournaments = collectTournaments(calDays)
    return calDays
      .filter(d => normalizeDate(d.date)?.getDay() === 0)
      .map(d => {
        const wrestling = tournaments.filter(t => t.date <= d.date && t.endDate >= d.date)
        const other = (d.events || []).map(evSummary).filter(s => !isTournament(s))
        return { date: d.date, open: wrestling.length === 0, wrestling, other }
      })
  }, [calDays])

  const plans = useMemo(
    () => Object.fromEntries(planTable.rows.filter(r => r.plan).map(r => [r.date, r.plan])),
    [planTable.rows]
  )

  return (
    <div className="out-content">
      <div className="out-col">
        <SundayPlanner
          sundays={sundays}
          plans={plans}
          adventures={adventures.rows}
          loaded={loaded}
          failed={failed}
          saveError={planTable.saveError}
          onSetPlan={(date, plan) => planTable.upsert({ date, plan })}
        />
      </div>
      <div className="out-col">
        <AdventuresPanel table={adventures} />
      </div>
    </div>
  )
}
