import CollectionArt, { dishArt } from '../../components/CollectionArt/CollectionArt'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { saveMessage, reportSaveFailure } from '../../api/saving'
import { PanelHeader } from '../../components/Panel/Panel'
import Icon from '../../components/Icon/Icon'
import { str, isFavorite, recipeKey } from './recipeFields'
import {
  todayStr, addDays, dayName, dayShort, dayDate,
  loadPlans, planDinner, clearDinner, recipeForPlan,
} from './dinnerPlan'
import { setViewedWeek } from '../../family/viewing'

// ── This Week: a dinner for each day ──────────────────────────────────
// Seven days from today (‹ › step a week at a time). Each day shows its
// planned dinner — tap it to open the recipe — with Pick (choose from the
// library), Spin (Recipe Roulette for that day) and clear. Plans live in
// the sheet's DinnerPlan tab, so the Bulletin and the morning email see
// them too.
//
// Props:
//   recipes   the library (to open a planned recipe)
//   iconFor   recipe → category icon
//   onOpen    recipe → show it
//   onPick    day → choose a recipe for it
//   onSpin    day → spin for it
//   dayExtra  date → the calendar for that day, shown above its dinner
//   below     cards under the seven days
export default function WeekPlanner({ recipes, iconFor, onOpen, onPick, onSpin, dayExtra, below }) {
  const today = todayStr()
  const [start, setStart] = useState(today)
  const [plans, setPlans] = useState([])
  const [status, setStatus] = useState('loading')
  const [busy, setBusy] = useState('')

  // Only the newest load's answer is used: stepping weeks quickly can't
  // leave an older week's dinners showing. A failed reload keeps them.
  const seq = useRef(0)
  const load = useCallback(async () => {
    const mine = ++seq.current
    try {
      const d = await loadPlans(start, 7)
      if (mine !== seq.current) return
      setPlans(d)
      setStatus('ok')
    } catch {
      if (mine === seq.current) setStatus(s => (s === 'ok' ? 'ok' : 'error'))
    }
  }, [start])

  useEffect(() => { setStatus('loading'); load() }, [load])
  useEffect(() => { setViewedWeek(start === today ? '' : start) }, [start, today])
  // Any change to the plan (here, Roulette, a recipe's Plan button) reloads
  useEffect(() => {
    window.addEventListener('fh-dinner-changed', load)
    return () => window.removeEventListener('fh-dinner-changed', load)
  }, [load])

  async function clear(day) {
    setBusy(day)
    const send = () => clearDinner(day)
    try { await send() } catch (err) { reportSaveFailure(err, send) }
    setBusy('')
  }

  const end = addDays(start, 6)
  const range = `${dayDate(start)} – ${dayDate(end)}`

  return (
    <>
      <PanelHeader
        title="This Week"
        badge={range}
        actions={
          <>
            <button className="add-btn" aria-label="Previous week" title="Previous week" onClick={() => setStart(addDays(start, -7))}>‹</button>
            {start !== today && <button className="add-btn" onClick={() => setStart(today)}>Today</button>}
            <button className="add-btn" aria-label="Next week" title="Next week" onClick={() => setStart(addDays(start, 7))}>›</button>
          </>
        }
      />
      <div className="wp-days" data-fit-scroll>
        {status === 'loading' && <div className="rc-empty">Loading…</div>}
        {status === 'error' && <div className="rc-empty">Unavailable</div>}
        {status === 'ok' && plans.map(p => {
          const recipe = recipeForPlan(p, recipes)
          const past = p.date < today
          return (
            <div key={p.date} className={`wp-day${p.date === today ? ' is-today' : ''}${past ? ' is-past' : ''}`}>
              <div className="wp-when">
                <span className="wp-dayname">{p.date === today ? 'Today' : dayShort(p.date)}</span>
                <span className="wp-date">{dayDate(p.date)}</span>
              </div>
              {dayExtra && <div className="wp-events">{dayExtra(p.date)}</div>}
              <div className="wp-meal">
                <span className="wp-kind">Dinner</span>
                {p.name ? (
                  recipe
                    ? <button className="wp-meal-name" onClick={() => onOpen(recipe)}>
                        <CollectionArt scene={dishArt(recipe.name)}><span className="wp-icon">{iconFor(recipe)}</span></CollectionArt> {p.name}
                      </button>
                    : <span className="wp-meal-name is-plain">{p.name}</span>
                ) : <span className="wp-empty">{past ? 'Nothing was planned' : 'Not planned yet'}</span>}
                {past && p.name && <span className="wk-done"> · Had</span>}
              </div>
              {!past && (
                <div className="wp-actions">
                  <button className="wp-btn" onClick={() => onPick(p.date)} title={`Pick ${dayName(p.date)}'s dinner`}>
                    <Icon name="search" size="1em" /> <span className="wp-btn-label">{p.name ? 'Change' : 'Pick'}</span>
                  </button>
                  <button className="wp-btn" onClick={() => onSpin(p.date)} title={`Spin for ${dayName(p.date)}`}>
                    <Icon name="dice" size="1em" /> <span className="wp-btn-label">Spin</span>
                  </button>
                  {p.name && (
                    <button className="wp-btn wp-clear" onClick={() => clear(p.date)} disabled={busy === p.date}
                      aria-label={`Clear ${dayName(p.date)}'s dinner`} title="Clear">
                      <Icon name="x" size="1em" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {below}
      </div>
    </>
  )
}

// ── Pick a recipe for one day ─────────────────────────────────────────
// Search the library; dinners (main dishes and soups) and family favorites
// come first. Tapping one plans it and closes.
export function PickRecipeModal({ day, recipes, dinnerTypes, categoryOf, iconFor, subFor, onClose }) {
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const q = query.trim().toLowerCase()
  const list = useMemo(() => {
    const rank = r => (dinnerTypes.includes(categoryOf(r.category)) ? 0 : 2) + (isFavorite(r) ? 0 : 1)
    return recipes
      .filter(r => !q || [r.name, r.description, r.ingredient].some(v => str(v).toLowerCase().includes(q)))
      .sort((a, b) => rank(a) - rank(b) || str(a.name).localeCompare(str(b.name)))
  }, [recipes, q, dinnerTypes, categoryOf])

  async function pick(r) {
    setSaving(recipeKey(r)); setError('')
    try { await planDinner(day, r); onClose() }
    catch (err) { setError(saveMessage(err)); setSaving('') }
  }

  return (
    <div className="rc-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="rc-overlay-box wp-pick" role="dialog" aria-label={`Pick ${dayName(day)}'s dinner`}>
        <div className="rc-overlay-title"><Icon name="calendar" size="1em" /> {dayName(day)}&apos;s dinner · {dayDate(day)}</div>
        <div className="rc-search-wrap">
          <Icon name="search" size="1em" />
          <input className="rc-input rc-search" type="search" placeholder="Search recipes…" autoFocus
            value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <div className="wp-pick-list">
          {list.length === 0 && <div className="rc-empty">No recipes match</div>}
          {list.map(r => (
            <button key={recipeKey(r)} className="rc-item" onClick={() => pick(r)} disabled={!!saving}>
              <span className="rc-item-icon">{iconFor(r)}</span>
              <span className="rc-item-body">
                <span className="rc-item-title">{r.name}</span>
                <span className="rc-item-sub">{saving === recipeKey(r) ? 'Saving…' : subFor(r)}</span>
              </span>
              {isFavorite(r) && <Icon name="star" size="1em" className="wp-fav" />}
            </button>
          ))}
        </div>
        {error && <div className="rc-overlay-status">{error}</div>}
        <div className="rc-overlay-actions">
          <button className="rc-btn cancel" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

// ── Plan this recipe: pick a day (or several) ─────────────────────────
// The next seven days with what's already planned on each; tap a day to
// put this recipe there (replacing what was planned). Several days can be
// picked — handy for a Sunday batch that covers more than one dinner.
export function PlanDayModal({ recipe, onClose }) {
  const today = todayStr()
  const [start, setStart] = useState(today)
  const [plans, setPlans] = useState(null)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    setPlans(null)
    loadPlans(start, 7).then(d => live && setPlans(d)).catch(() => live && setError('Couldn’t load the plan'))
    return () => { live = false }
  }, [start])

  const isThis = (p) => p.name && (str(p.mealId) ? str(p.mealId) === str(recipe.mealId) : str(p.name) === str(recipe.name))

  async function pick(day) {
    setSaving(day); setError('')
    try {
      await planDinner(day, recipe)
      setPlans(ps => ps.map(p => (p.date === day ? { ...p, name: recipe.name, mealId: recipe.mealId } : p)))
    } catch (err) { setError(saveMessage(err)) }
    setSaving('')
  }

  return (
    <div className="rc-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="rc-overlay-box" role="dialog" aria-label="Plan this recipe">
        <div className="rc-overlay-title"><Icon name="calendar" size="1em" /> Plan {recipe.name}</div>
        <div className="wp-plan-nav">
          <button className="add-btn" aria-label="Previous week" disabled={start <= today} onClick={() => setStart(addDays(start, -7))}>‹</button>
          <span>{dayDate(start)} – {dayDate(addDays(start, 6))}</span>
          <button className="add-btn" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}>›</button>
        </div>
        <div className="wp-plan-days">
          {!plans && !error && <div className="rc-empty">Loading…</div>}
          {plans && plans.map(p => (
            <button key={p.date} className={`wp-plan-day${isThis(p) ? ' is-this' : ''}`} onClick={() => pick(p.date)}
              disabled={!!saving || isThis(p)} aria-pressed={isThis(p)}>
              <span className="wp-plan-when">{dayName(p.date)} <span className="wp-date">{dayDate(p.date)}</span></span>
              <span className="wp-plan-what">
                {saving === p.date ? 'Saving…' : isThis(p) ? <><Icon name="check" size="1em" /> Planned</> : p.name ? `Replace ${p.name}` : 'Free'}
              </span>
            </button>
          ))}
        </div>
        {error && <div className="rc-overlay-status">{error}</div>}
        <div className="rc-overlay-actions">
          <button className="rc-btn submit" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  )
}
