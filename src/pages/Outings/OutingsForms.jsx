import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import PersonTag from '../../components/PersonTag/PersonTag'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import { EVENT_PEOPLE } from '../../utils/calendar'
import { directionsUrl } from '../../utils/wrestling'
import { CATEGORIES, SEASONS, COSTS, EFFORTS, categoryOf, commitmentOf, isBeen, inSeason, seasonOf, isSaved, isSkipped, costOf, effortOf, dogsOf } from '../../utils/adventures'
import { hoursText } from '../../family/freeTime'
import { driveText, seasonsText, InterestDots, FILTER_LABELS } from './OutingsBoard'

// ── Pop-ups for the Outings tab ──

// "4:30 PM" ↔ "16:30" (the time input's format)
export function toInputTime(t) {
  const m = String(t || '').match(/^(\d{1,2}):(\d{2})\s*([AP])M$/i)
  if (!m) return ''
  let h = Number(m[1]) % 12
  if (m[3].toUpperCase() === 'P') h += 12
  return `${String(h).padStart(2, '0')}:${m[2]}`
}
export function fromInputTime(v) {
  const m = String(v || '').match(/^(\d{2}):(\d{2})$/)
  if (!m) return ''
  const h = Number(m[1])
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`
}
const localDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d) }

// Plan an outing for any day (and, if you like, a time).
//   initial   { date, plan, time, adventure } — editing when origDate is set
//   freeOn    date → "Free 9 AM–8 PM" / "Busy: …" for the day picked
//   planFor   date → the plan already on that day (it'd be replaced)
export function PlanForm({ initial, origDate, adventures, todayStr, freeOn, planFor, onSave, onClear, onClose }) {
  const [plan, setPlan] = useState(initial.plan || '')
  const [date, setDate] = useState(initial.date || todayStr)
  const [time, setTime] = useState(toInputTime(initial.time))
  const season = seasonOf(localDate(date || todayStr))
  const ideas = adventures.filter(a => inSeason(a, season) && !isBeen(a)).map(a => a.name).slice(0, 12)
  const existing = date !== origDate ? planFor(date) : ''
  const ok = plan.trim() && date >= todayStr
  const save = () => { if (!ok) return; onSave({ date, plan: plan.trim(), time: fromInputTime(time) }); onClose() }

  return (
    <Modal
      title={origDate ? 'Change the plan' : 'Plan an outing'}
      onClose={onClose}
      actions={<>
        {origDate && <button className="overlay-btn danger" onClick={() => { onClear(); onClose() }}><Icon name="trash" size="1em" /> Clear</button>}
        <button className="overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="overlay-btn submit" onClick={save} disabled={!ok}>Save</button>
      </>}
    >
      <Field label="What">
        <input className="overlay-input" value={plan} autoFocus={!plan} placeholder="e.g. Sledding, then cocoa"
          onChange={e => setPlan(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} />
      </Field>
      <div className="hub-field-row">
        <Field label="Day" hint={date ? freeOn(date) : ''}>
          <input type="date" className="overlay-input" value={date} min={todayStr} onChange={e => setDate(e.target.value)} />
        </Field>
        <Field label="Time (optional)">
          <input type="time" className="overlay-input" value={time} onChange={e => setTime(e.target.value)} />
        </Field>
      </div>
      {existing && <div className="out-form-note"><Icon name="alert" size="1em" /> Replaces “{existing}” on that day</div>}
      {ideas.length > 0 && !initial.adventure && (
        <Field label={`Ideas for ${season.toLowerCase()}`} group>
          <Chips label="Ideas" options={ideas} value={ideas.includes(plan) ? plan : ''} onChange={v => setPlan(v)} />
        </Field>
      )}
    </Modal>
  )
}

// Everything about one place, and what the family thinks of it
//   check  how it looks for the free time picked: { label, x } (assess())
export function AdventureDetail({ a, check, onPlan, onEdit, onBeen, onSave, onSkip, onNotToday, onInterest, onClose }) {
  const cat = categoryOf(a)
  const c = commitmentOf(a)
  const been = isBeen(a)
  const saved = isSaved(a)
  const skipped = isSkipped(a)
  const facts = [
    ['Drive', driveText(a) + (c.driveKnown ? ' each way' : '. Add it so the board can tell what fits.')],
    ['Time there', `About ${hoursText(c.minutes)}${c.estimated ? ' (typical for this kind of outing)' : ''}`],
    ['Commitment', c.level.label],
    ['Best season', seasonsText(a)],
    ['Cost', costOf(a) || 'Not set'],
    ['Effort', effortOf(a) || 'Not set'],
    ['Dogs', dogsOf(a) == null ? 'Not set' : dogsOf(a) ? 'Welcome' : 'No dogs'],
    ['Hours', a.hours || 'Not set'],
  ]
  return (
    <Modal
      title={a.name}
      onClose={onClose}
      className="out-detail"
      actions={<>
        <button className="overlay-btn cancel" onClick={onEdit}><Icon name="pencil" size="1em" /> Edit</button>
        <button className="overlay-btn submit" onClick={onPlan}>Plan it</button>
      </>}
    >
      <div className="out-detail-head" style={{ '--tint': cat.tint }}>
        <img src={cat.icon} alt="" />
        <span>{cat.label}</span>
        {a.addedBy && <PersonTag name={a.addedBy} />}
      </div>
      {a.about && <p className="out-detail-about">{a.about}</p>}
      {check && (
        <div className={`out-detail-check${check.x.eligible ? '' : ' is-out'}`}>
          <b>{check.label}:</b>{' '}
          {check.x.eligible
            ? [check.x.reasons.slice(0, 2).map(r => r.text).join(' · ') || 'Fits', ...check.x.notes].join(' · ')
            : check.x.out}
        </div>
      )}
      <dl className="out-detail-facts">
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {a.notes && <p className="out-detail-notes"><Icon name="note" size="1em" /> {a.notes}</p>}
      <div className="out-detail-who">
        <span>Who wants to go?</span>
        <InterestDots a={a} onToggle={onInterest} size="is-big" />
      </div>
      <div className="out-detail-links">
        <button type="button" className="hub-chip" aria-pressed={saved} onClick={() => onSave(!saved)}>
          <Icon name="star" size="1em" /> {saved ? 'On the bucket list' : 'Save to the bucket list'}
        </button>
        <button type="button" className="hub-chip" aria-pressed={been} onClick={onBeen}>
          <Icon name="check" size="1em" /> {been ? 'Been there' : 'Mark as been there'}
        </button>
      </div>
      <div className="out-detail-links">
        {!skipped && <button type="button" className="hub-chip" onClick={onNotToday}><Icon name="clock" size="1em" /> Not today</button>}
        <button type="button" className="hub-chip" aria-pressed={skipped} onClick={() => onSkip(!skipped)}
          title={skipped ? 'Suggest it again' : 'Stop suggesting it (it stays under All places)'}>
          <Icon name="x" size="1em" /> {skipped ? 'Not for us · bring it back' : 'Not for us'}
        </button>
        <a className="wr-directions" href={directionsUrl(a.place || a.name)} target="_blank" rel="noreferrer">
          <Icon name="pin" size="1em" /> Directions <Icon name="external" size="0.85em" />
        </a>
      </div>
    </Modal>
  )
}

// Add or edit a place
export function AdventureForm({ adventure, starters, onAddStarters, onSave, onDelete, onClose }) {
  const isNew = !adventure.id
  const [f, setF] = useState({
    name: adventure.name || '',
    category: adventure.name ? categoryOf(adventure).label : '',
    about: adventure.about || '',
    drive: adventure.drive || '',
    seasons: adventure.seasons || '',
    place: adventure.place || '',
    notes: adventure.notes || '',
    addedBy: adventure.addedBy || '',
    minutes: adventure.minutes || '',
    cost: costOf(adventure) || '',
    effort: effortOf(adventure) || '',
    dogs: dogsOf(adventure) == null ? '' : dogsOf(adventure) ? 'Yes' : 'No',
    hours: adventure.hours || '',
  })
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }))
  const pick = k => v => setF(s => ({ ...s, [k]: v }))

  function save() {
    if (!f.name.trim()) return
    onSave({ ...f, name: f.name.trim(), drive: String(f.drive).replace(/\D/g, ''), minutes: String(f.minutes).replace(/\D/g, '') })
    onClose()
  }

  return (
    <Modal
      title={isNew ? 'Add an idea' : f.name || 'Place'}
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
        <input className="overlay-input" value={f.name} autoFocus={isNew} onChange={set('name')} placeholder="e.g. Cedar Ridge" />
      </Field>
      <Field label="Kind of outing" group>
        <Chips label="Kind of outing" options={CATEGORIES.map(c => c.label)} value={f.category} onChange={pick('category')} />
      </Field>
      <Field label="In a sentence">
        <input className="overlay-input" value={f.about} onChange={set('about')} placeholder="What makes it worth going" />
      </Field>
      <Field label="Best season" hint="None picked means any time of year" group>
        <Chips label="Best season" multi options={SEASONS} value={f.seasons} onChange={pick('seasons')} />
      </Field>
      <div className="hub-field-row">
        <Field label="Drive (minutes, one way)" hint="Lets the board tell what fits">
          <input type="number" inputMode="numeric" min="0" className="overlay-input" value={f.drive} onChange={set('drive')} />
        </Field>
        <Field label="Map search">
          <input className="overlay-input" value={f.place} onChange={set('place')} placeholder="Trailhead or address" />
        </Field>
      </div>
      <details className="out-more-fields" open={!!(f.minutes || f.cost || f.effort || f.dogs || f.hours)}>
        <summary>More details (all optional)</summary>
        <div className="hub-field-row">
          <Field label="Time there (minutes)" hint="Not counting the drive">
            <input type="number" inputMode="numeric" min="0" className="overlay-input" value={f.minutes} onChange={set('minutes')}
              placeholder={String(categoryOf({ category: f.category }).minutes)} />
          </Field>
          <Field label="Hours" hint="e.g. Wed–Sun 10–4">
            <input className="overlay-input" value={f.hours} onChange={set('hours')} placeholder="Daily 9am–5pm" />
          </Field>
        </div>
        <Field label="Cost" group><Chips label="Cost" options={COSTS} value={f.cost} onChange={pick('cost')} /></Field>
        <Field label="Effort" group><Chips label="Effort" options={EFFORTS} value={f.effort} onChange={pick('effort')} /></Field>
        <Field label="Dogs" group><Chips label="Dogs" options={['Yes', 'No']} value={f.dogs} onChange={pick('dogs')} /></Field>
      </details>
      <Field label="Notes">
        <textarea className="overlay-input hub-textarea" rows={2} value={f.notes} onChange={set('notes')}
          placeholder="Parking pass, bring bug spray, best picnic table…" />
      </Field>
      <Field label="Added by" group>
        <Chips label="Added by" people options={EVENT_PEOPLE} value={f.addedBy} onChange={pick('addedBy')} />
      </Field>
      {isNew && starters.length > 0 && (
        <button type="button" className="hub-chip" onClick={onAddStarters}>
          Or add {starters.length} nearby ideas
        </button>
      )}
    </Modal>
  )
}

// "More dates": pick any day to see what fits it
export function PickDay({ todayStr, lastDay, freeOn, onPick, onClose }) {
  const [date, setDate] = useState('')
  return (
    <Modal
      title="Pick a day"
      onClose={onClose}
      actions={<>
        <button className="overlay-btn cancel" onClick={onClose}>Cancel</button>
        <button className="overlay-btn submit" disabled={!date} onClick={() => { onPick(date); onClose() }}>Show ideas</button>
      </>}
    >
      <Field label="Day" hint={date ? freeOn(date) : 'See what fits the free time that day'}>
        <input type="date" className="overlay-input" value={date} min={todayStr} max={lastDay} autoFocus onChange={e => setDate(e.target.value)} />
      </Field>
    </Modal>
  )
}

// Narrow the board: cost, effort, dogs. Remembered on this screen. A
// place with that detail not filled in is left off while a filter's on
// (it isn't known to match).
export function FiltersModal({ filters, onChange, present, category, onCategory, onClose }) {
  const kinds = CATEGORIES.filter(c => present?.has(c.id))
  const set = (k, v) => onChange({ ...filters, [k]: v })
  const costOpts = COSTS.slice(0, 3).map((_, i) => FILTER_LABELS.cost(i))
  const effortOpts = EFFORTS.slice(0, 2).map((_, i) => FILTER_LABELS.effort(i))
  return (
    <Modal title="Filters" onClose={onClose}
      actions={<>
        <button className="overlay-btn cancel" onClick={() => { onChange({ cost: null, effort: null, dogs: false }); onCategory('') }}>Clear all</button>
        <button className="overlay-btn submit" onClick={onClose}>Done</button>
      </>}>
      {kinds.length > 1 && (
        <Field label="Kind of outing" group>
          <Chips label="Kind of outing" options={kinds.map(c => c.short)} value={kinds.find(c => c.id === category)?.short || ''}
            onChange={v => onCategory(kinds.find(c => c.short === v)?.id || '')} />
        </Field>
      )}
      <Field label="Cost" group>
        <Chips label="Cost" options={costOpts} value={filters.cost != null ? costOpts[filters.cost] : ''}
          onChange={v => set('cost', v ? costOpts.indexOf(v) : null)} />
      </Field>
      <Field label="Effort" group>
        <Chips label="Effort" options={effortOpts} value={filters.effort != null ? effortOpts[filters.effort] : ''}
          onChange={v => set('effort', v ? effortOpts.indexOf(v) : null)} />
      </Field>
      <Field label="Dogs" group>
        <Chips label="Dogs" options={['Dogs welcome']} value={filters.dogs ? 'Dogs welcome' : ''} onChange={v => set('dogs', !!v)} />
      </Field>
      <div className="out-quiet">Places without that detail filled in are left off while a filter is on.</div>
    </Modal>
  )
}
