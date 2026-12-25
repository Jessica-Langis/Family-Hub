import CollectionArt, { dishArt } from '../../components/CollectionArt/CollectionArt'
import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import useWakeLock from '../../hooks/useWakeLock'
import { useHoldReload } from '../../utils/safeReload'
import { str, splitList, isYes, isFavorite, statusOf, recipeText, recipeKey, formatTime } from './recipeFields'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import { SCRIPTS, getList, requestId } from '../../api/scripts'
import { postForm, saveMessage, reportSaveFailure } from '../../api/saving'
import useLoader from '../../api/useLoader'
import AsOf from '../../components/AsOf/AsOf'
import './Recipes.css'
import Icon from '../../components/Icon/Icon'
import EmptyState from '../../components/EmptyState/EmptyState'
import { TYPES, categoryOf, typeIcon, DINNER_TYPES } from './recipeCategories'
import RecipeRoulette from './RecipeRoulette'
import HScroll from '../../components/HScroll/HScroll'
import WeekPlanner, { PickRecipeModal, PlanDayModal } from './WeekPlanner'
import { removeDinner } from './dinnerPlan'
import { removeLater, useHidden } from '../../api/undo'
import { useWeekEvents } from '../Week/WeekExtras'
import { todayStr } from './dinnerPlan'
import { useIntent } from '../../utils/intents'
import IngredientPicker from './IngredientPicker'
import { recipeIngredients } from './ingredientIndex'
import { scaleLine, findTimers, timerName, clockText, curate } from './cooking'
import useFamilyData from '../../family/useFamilyData'
import { goTo } from '../../utils/intents'

// Backed by the MealIdeas sheet tab. The GAS script finds its columns by
// header name (see MEAL_FIELDS there) and returns each row as:
//   name, category, ingredient ("Chicken, Pasta"), description,
//   time (minutes), method, effort, mealPrep (Yes/No), status
//   (Untested/Tested; an old "Favorite" reads as Tested), servings, kidPick (Yes/blank — shown as "Family favorite"),
//   contains ("Dairy, Gluten" — allergens and common dislikes), recipe
// `recipe` holds either a URL or the full recipe text — RecipeBody handles
// both. Older script deploys sent it as `link`; recipeText() reads either.
// Category icons are Microsoft's Fluent Emoji 3D set (MIT licensed,
// github.com/microsoft/fluentui-emoji). They show in the chips, list and
// detail; the Add/Edit form's <select> lists the names only, since an
// <option> can't hold an image.
// Known values for the fixed-vocabulary columns, in a sensible order.
// Anything else found in the sheet is offered too (see optionsFrom).
const EFFORTS  = ['Quick Fix', 'Dump-and-go', 'Weeknight', 'Weekend Project', 'Worth the Effort']
// Older Effort names still in the sheet → the name the app shows now
const EFFORT_ALIASES = { extravagant: 'Worth the Effort' }
const METHODS  = ['Stovetop', 'Oven', 'Crockpot', 'Pressure Cooker', 'Bread Machine', 'No-Cook']
const STATUSES = ['Untested', 'Tested']

const effortOf = (v) => EFFORT_ALIASES[str(v).toLowerCase()] || str(v)

// Preferred values first (in that order), then anything else the sheet has
function optionsFrom(recipes, key, preferred = [], split = false) {
  const seen = new Map(preferred.map(p => [p.toLowerCase(), p]))
  recipes.forEach(r => (split ? splitList(r[key]) : [str(r[key])]).forEach(v => {
    if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v)
  }))
  const extra = [...seen.values()].filter(v => !preferred.includes(v)).sort((a, b) => a.localeCompare(b))
  return [...preferred, ...extra]
}

const hasValue = (list, v) => list.some(x => x.toLowerCase() === str(v).toLowerCase())

const isUrl = (s) => /^https?:\/\/\S+$/i.test(String(s).trim())

// ── Recipe text rendering ──────────────────────────────────────
// Free-form cell text. Section headings are either an ALL-CAPS line
// ("INGREDIENTS", "STEPS", "NOTES") or a short line ending in ":"
// ("Ingredients:"). Within a section: numbered lines → numbered steps (a
// "Lead-in title: rest" step gets its title in bold); bulleted lines, or
// anything under an ingredients heading → a bulleted list; anything else
// (e.g. NOTES) → plain paragraphs. URLs get linkified.
function linkify(text) {
  return String(text).split(/(https?:\/\/\S+)/g).map((part, i) =>
    isUrl(part)
      ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
      : part
  )
}

const isHeading = (line) =>
  /^[^.]{1,40}:$/.test(line) || /^[A-Z][A-Z &/()-]{2,30}$/.test(line)

function parseSections(text) {
  const sections = []
  let current = { heading: null, lines: [] }
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (isHeading(line)) {
      if (current.heading || current.lines.length) sections.push(current)
      current = { heading: line.replace(/:$/, ''), lines: [] }
    } else {
      current.lines.push(line)
    }
  }
  if (current.heading || current.lines.length) sections.push(current)
  return sections
}

const BULLET = /^[-•*]\s*/
const NUMBERED = /^\d+[.)]\s/

function Step({ text }) {
  const m = text.match(/^([^:]{2,70}):\s+(.+)$/)
  return m ? <><strong>{m[1]}:</strong> {linkify(m[2])}</> : linkify(text)
}

// Ingredients and steps can be tapped to check them off while cooking.
// The checks live only as long as the recipe is open (RecipeDetail is
// keyed by recipe, so opening another one starts fresh).
function RecipeBody({ text, factor = 1, onTimer }) {
  const [checked, setChecked] = useState(() => new Set())
  if (!text) return <div className="rc-empty">No recipe details saved yet.</div>

  if (isUrl(text)) {
    return (
      <a className="rc-open-link" href={text} target="_blank" rel="noopener noreferrer">
        Open recipe <Icon name="external" size="1em" />
      </a>
    )
  }

  const toggle = (key) => setChecked(prev => {
    const next = new Set(prev)
    next.has(key) ? next.delete(key) : next.add(key)
    return next
  })
  // A tap on a link inside the line opens the link instead of checking it
  const checkable = (key) => ({
    className: checked.has(key) ? 'rc-check done' : 'rc-check',
    role: 'checkbox',
    'aria-checked': checked.has(key),
    tabIndex: 0,
    onClick: (e) => { if (!e.target.closest('a')) toggle(key) },
    onKeyDown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(key) } },
  })

  return parseSections(text).map((sec, i) => {
    const numbered = sec.lines.length > 0 && sec.lines.every(l => NUMBERED.test(l))
    const bulleted = /ingredient/i.test(sec.heading || '') || sec.lines.some(l => BULLET.test(l))
    return (
      <div key={i} className="rc-section">
        {sec.heading && <div className="rc-section-heading">{sec.heading}</div>}
        {numbered
          ? <ol className="rc-steps">
              {sec.lines.map((l, j) => {
                const step = l.replace(/^\d+[.)]\s*/, '')
                return (
                  <li key={j} {...checkable(`${i}-${j}`)}>
                    <Step text={step} />
                    {onTimer && findTimers(step).map((t, k) => (
                      <button key={k} type="button" className="rc-timer-btn" onClick={e => { e.stopPropagation(); onTimer(timerName(step), t) }}>
                        <Icon name="timer" size="0.95em" /> {t.label}
                      </button>
                    ))}
                  </li>
                )
              })}
            </ol>
          : bulleted
            ? <ul className="rc-ingredients">
                {sec.lines.map((l, j) => <li key={j} {...checkable(`${i}-${j}`)}>{linkify(/ingredient/i.test(sec.heading || '') ? scaleLine(l.replace(BULLET, ''), factor) : l.replace(BULLET, ''))}</li>)}
              </ul>
            : sec.lines.map((l, j) => <p key={j} className="rc-para">{linkify(l)}</p>)}
      </div>
    )
  })
}

// ── Add / edit modal ───────────────────────────────────────────
// Pass `recipe` to edit an existing row; omit it to add a new one.
// `options` = { methods, efforts } lists built from the sheet.
function RecipeModal({ recipe, options, onClose, onSaved }) {
  const editing = !!recipe
  const [values, setValues] = useState(() => ({
    name:        str(recipe?.name),
    category:    categoryOf(recipe?.category) || 'Main Dish',
    ingredient:  str(recipe?.ingredient),
    description: str(recipe?.description),
    time:        str(recipe?.time),
    servings:    str(recipe?.servings),
    method:      str(recipe?.method),
    effort:      effortOf(recipe?.effort),
    status:      statusOf(recipe) || 'Untested',
    mealPrep:    isYes(recipe?.mealPrep) ? 'Yes' : 'No',
    kidPick:     isYes(recipe?.kidPick) ? 'Yes' : '',
    contains:    str(recipe?.contains),
    recipe:      recipe ? recipeText(recipe) : '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')
  const [rid] = useState(requestId)   // one per open form: a retried add makes one recipe

  const set = (id, val) => setValues(v => ({ ...v, [id]: val }))

  // A category, status or value the lists don't know (typed straight into
  // the sheet) still shows as an option, so editing never silently changes it.
  const categoryOptions = hasValue(TYPES.map(t => t.value), values.category)
    ? TYPES.map(t => t.value) : [...TYPES.map(t => t.value), values.category]
  const statusOptions = hasValue(STATUSES, values.status) ? STATUSES : [...STATUSES, values.status]

  async function handleSubmit() {
    if (!values.name.trim()) return
    setSaving(true); setError('')
    try {
      const out = { ...values }
      // Unchanged category: write back exactly what the sheet had ("Baking"
      // stays "Baking"), so a sheet dropdown never rejects the save.
      if (editing && categoryOf(recipe.category) === values.category) out.category = str(recipe.category)
      if (editing && effortOf(recipe.effort) === values.effort) out.effort = str(recipe.effort)
      const fields = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, String(v).trim()]))
      // Which recipe: its Meal ID (the script refuses an edit without one)
      await postForm({ type: 'mealideas', action: editing ? 'update' : 'add', ...(editing ? { mealId: str(recipe.mealId) } : { rid }), ...fields })
      onSaved()
      onClose()
    } catch (err) {
      setError(saveMessage(err))
      setSaving(false)
    }
  }

  return (
    <div className="rc-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="rc-overlay-box">
        <div className="rc-overlay-title">{editing
          ? <><Icon name="pencil" size="1em" /> Edit Recipe</>
          : <><Icon name="chefHat" size="1em" /> Add a Recipe</>}</div>
        <input className="rc-input" placeholder="Title, e.g. Apple Crisp" value={values.name}
          onChange={e => set('name', e.target.value)} autoFocus />
        <div className="rc-overlay-row">
          <label className="rc-field">Category
            <select className="rc-input" value={values.category} onChange={e => set('category', e.target.value)}>
              {categoryOptions.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label className="rc-field">Main ingredients
            <input className="rc-input" placeholder="e.g. Chicken, Pasta" value={values.ingredient}
              onChange={e => set('ingredient', e.target.value)} />
          </label>
        </div>
        <label className="rc-field">Description
          <input className="rc-input" placeholder="One line about the dish" value={values.description}
            onChange={e => set('description', e.target.value)} />
        </label>
        <div className="rc-overlay-row">
          <label className="rc-field">Time (min)
            <input className="rc-input" type="number" min="0" inputMode="numeric" value={values.time}
              onChange={e => set('time', e.target.value)} />
          </label>
          <label className="rc-field">Servings
            <input className="rc-input" type="number" min="0" inputMode="numeric" value={values.servings}
              onChange={e => set('servings', e.target.value)} />
          </label>
        </div>
        <div className="rc-overlay-row">
          <label className="rc-field">Method
            <input className="rc-input" list="rc-methods" placeholder="e.g. Stovetop" value={values.method}
              onChange={e => set('method', e.target.value)} />
          </label>
          <label className="rc-field">Effort
            <input className="rc-input" list="rc-efforts" placeholder="e.g. Weeknight" value={values.effort}
              onChange={e => set('effort', e.target.value)} />
          </label>
        </div>
        <datalist id="rc-methods">{options.methods.map(v => <option key={v} value={v} />)}</datalist>
        <datalist id="rc-efforts">{options.efforts.map(v => <option key={v} value={v} />)}</datalist>
        <div className="rc-overlay-row">
          <label className="rc-field">Status
            <select className="rc-input" value={values.status} onChange={e => set('status', e.target.value)}>
              {statusOptions.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label className="rc-field">Meal prep
            <select className="rc-input" value={values.mealPrep} onChange={e => set('mealPrep', e.target.value)}>
              <option value="No">No</option>
              <option value="Yes">Yes</option>
            </select>
          </label>
          <label className="rc-field">Family favorite
            <select className="rc-input" value={values.kidPick} onChange={e => set('kidPick', e.target.value)}>
              <option value="">No</option>
              <option value="Yes">Yes</option>
            </select>
          </label>
        </div>
        <label className="rc-field">Contains
          <input className="rc-input" placeholder="e.g. Dairy, Gluten, Spicy" value={values.contains}
            onChange={e => set('contains', e.target.value)} />
        </label>
        <label className="rc-field">Recipe
          <textarea className="rc-input rc-textarea"
            placeholder={'Paste a recipe link, or type it out:\n\nINGREDIENTS\n• 6 apples\n...\n\nSTEPS\n1. ...\n\nNOTES\n...'}
            value={values.recipe} onChange={e => set('recipe', e.target.value)} />
        </label>
        {error && <div className="rc-overlay-status" role="alert">{error}</div>}
        <div className="rc-overlay-actions">
          <button className="rc-btn cancel" onClick={onClose}>Cancel</button>
          <button className="rc-btn submit" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Recipe detail ──────────────────────────────────────────────
function RecipeDetail({ recipe: r }) {
  // Keep the screen from dimming while a recipe is open (cooking from a phone)
  useWakeLock()
  // …and the screen mustn't update itself under someone who's cooking
  useHoldReload('a recipe')
  // Cooking mode: big type, tick-off lists, portions and named timers
  const [cooking, setCooking] = useState(false)
  const [factor, setFactor] = useState(1)
  const [timers, setTimers] = useState([])
  const base = parseInt(r.servings, 10) || 0
  const startTimer = (name, t) => setTimers(list => [...list, { id: Date.now() + Math.random(), name, seconds: t.seconds, label: t.label, end: Date.now() + t.seconds * 1000, done: false }])
  const dismiss = id => setTimers(list => list.filter(x => x.id !== id))
  const facts = [
    ['Time', formatTime(r.time)],
    ['Serves', str(r.servings)],
    ['Method', str(r.method)],
    ['Effort', effortOf(r.effort)],
    ['Meal prep', isYes(r.mealPrep) ? 'Yes' : ''],
  ].filter(([, v]) => v)
  const ingredients = splitList(r.ingredient)
  const contains = splitList(r.contains)

  return (
    <div className={`rc-detail-body${cooking ? ' rc-cooking' : ''}`}>
      {!cooking && <CollectionArt scene={dishArt(r.name)} />}
      <div className="rc-cookbar">
        <button type="button" className={`rc-chip rc-toggle${cooking ? ' active' : ''}`} aria-pressed={cooking} onClick={() => setCooking(c => !c)}>
          <Icon name="chefHat" size="1em" /> Cooking mode
        </button>
        <span className="rc-portions" role="group" aria-label="Portions">
          {[0.5, 1, 2, 3].map(n => (
            <button key={n} type="button" className={`rc-chip${factor === n ? ' active' : ''}`} aria-pressed={factor === n} onClick={() => setFactor(n)}>
              {n === 0.5 ? '½×' : `${n}×`}
            </button>
          ))}
          {base > 0 && <span className="rc-portions-note">serves {Math.round(base * factor * 10) / 10}</span>}
        </span>
        <button type="button" className="rc-chip" onClick={() => goTo('unwind', `from-recipe:${r.name}`)}><Icon name="cart" size="1em" /> Add to Shopping</button>
      </div>
      <Timers timers={timers} setTimers={setTimers} dismiss={dismiss} />
      <div className="rc-tags">
        {r.category && <span className="rc-tag">{typeIcon(r.category)} {categoryOf(r.category)}</span>}
        {statusOf(r) && <span className={`rc-tag rc-status rc-status-${statusOf(r).toLowerCase()}`}>{statusOf(r)}</span>}
        {isFavorite(r) && <span className="rc-tag rc-status rc-status-favorite">Family favorite</span>}
      </div>
      {str(r.description) && <p className="rc-desc">{str(r.description)}</p>}
      {facts.length > 0 && (
        <dl className="rc-facts">
          {facts.map(([k, v]) => <div key={k} className="rc-fact"><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {ingredients.length > 0 && (
        <div className="rc-chipline">
          <span className="rc-chipline-label"><Icon name="carrot" size="1em" /> Main</span>
          {ingredients.map(i => <span key={i} className="rc-tag">{i}</span>)}
        </div>
      )}
      {contains.length > 0 && (
        <div className="rc-chipline">
          <span className="rc-chipline-label"><Icon name="alert" size="1em" /> Contains</span>
          {contains.map(c => <span key={c} className="rc-tag rc-contains">{c}</span>)}
        </div>
      )}
      <RecipeBody text={recipeText(r)} factor={factor} onTimer={startTimer} />
    </div>
  )
}

// ── Named timers ──
// Tap a time in a step to start a timer named for the step. Several can
// run at once. When one finishes it beeps (if the browser allows) and
// stays until dismissed. They live only while the recipe is open.
function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    const ctx = new Ctx(), osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.frequency.value = 880; gain.gain.value = 0.15
    osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.6)
    setTimeout(() => ctx.close(), 900)
  } catch { /* no audio: the card still shows */ }
  try { navigator.vibrate?.([300, 150, 300]) } catch { /* not supported */ }
}
function Timers({ timers, setTimers, dismiss }) {
  const [, tick] = useState(0)
  const live = timers.some(t => !t.done)
  const beeped = useRef(new Set())
  useEffect(() => {
    if (!live) return undefined
    const id = setInterval(() => {
      tick(n => n + 1)
      setTimers(list => list.map(t => (!t.done && Date.now() >= t.end ? { ...t, done: true } : t)))
    }, 1000)
    return () => clearInterval(id)
  }, [live, setTimers])
  useEffect(() => { for (const t of timers) if (t.done && !beeped.current.has(t.id)) { beeped.current.add(t.id); beep() } }, [timers])
  if (!timers.length) return null
  return (
    <div className="rc-timers" role="status" aria-live="polite">
      {timers.map(t => (
        <div key={t.id} className={`rc-timer${t.done ? ' is-done' : ''}`}>
          <span className="rc-timer-name">{t.name}</span>
          <b className="rc-timer-clock">{t.done ? 'Done!' : clockText((t.end - Date.now()) / 1000)}</b>
          <button type="button" className="rc-timer-x" onClick={() => dismiss(t.id)} aria-label={`Dismiss ${t.name} timer`}><Icon name="x" size="0.9em" /></button>
        </div>
      ))}
    </div>
  )
}

// ── "More filters" pop-up ─────────────────────────────────────
// A pop-up rather than an inline panel: pages never scroll, so an inline
// panel pushed the recipe list right off the screen. Filters apply live;
// the button shows how many recipes match, and closing reveals them.
function MoreFiltersModal({ f, setFilter, options, matchCount, onReset, onClose }) {
  return (
    <div className="rc-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="rc-overlay-box" role="dialog" aria-label="More filters">
        <div className="rc-overlay-title">More filters</div>
        <label className="rc-field">Uses these ingredients
          <IngredientPicker
            options={options.ingredients}
            selected={f.ingredients}
            onChange={names => setFilter('ingredients', names)}
          />
        </label>
        {f.ingredients.length > 0 && (
          <div className="rc-chips">
            {f.ingredients.map(n => (
              <button key={n} className="rc-chip rc-chip-on" title={`Stop filtering by ${n}`}
                onClick={() => setFilter('ingredients', f.ingredients.filter(x => x !== n))}>
                {n} <Icon name="x" size="0.9em" />
              </button>
            ))}
          </div>
        )}
        <div className="rc-overlay-row">
          <label className="rc-field">Effort
            <select className="rc-input" value={f.effort} onChange={e => setFilter('effort', e.target.value)}>
              <option value="">Any effort</option>
              {options.efforts.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label className="rc-field">Method
            <select className="rc-input" value={f.method} onChange={e => setFilter('method', e.target.value)}>
              <option value="">Any method</option>
              {options.methods.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
        </div>
        <label className="rc-field">Leave out recipes with…
          <select
            className="rc-input" value=""
            onChange={e => e.target.value && setFilter('leaveOut', [...f.leaveOut, e.target.value])}
          >
            <option value="">Pick an ingredient or allergen</option>
            {options.contains.filter(c => !f.leaveOut.includes(c)).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        {f.leaveOut.length > 0 && (
          <div className="rc-chips">
            {f.leaveOut.map(c => (
              <button key={c} className="rc-chip rc-chip-on rc-chip-out" title={`Show recipes with ${c} again`}
                onClick={() => setFilter('leaveOut', f.leaveOut.filter(x => x !== c))}>
                No {c} <Icon name="x" size="0.9em" />
              </button>
            ))}
          </div>
        )}
        <div className="rc-overlay-actions">
          <button className="rc-btn cancel" onClick={onReset}>Reset</button>
          <button className="rc-btn submit" onClick={onClose}>
            {matchCount === 1 ? 'Show 1 recipe' : `Show ${matchCount} recipes`}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────
const NO_FILTERS = { query: '', type: '', ingredients: [], effort: '', method: '', favorites: false, mealPrep: false, quick: false, leaveOut: [] }
// "Quick" = a total time on the recipe of this many minutes or less
const QUICK_MIN = 30
const isQuick = (r) => { const n = parseInt(r.time, 10); return n > 0 && n <= QUICK_MIN }

export default function Recipes({ view = 'recipes' }) {
  const isWeek = view === 'week'
  const week = useWeekEvents()
  // A failed load keeps the recipes showing
  const fetchRecipes = useCallback(() => getList(`${SCRIPTS.CHORES}?type=mealideas`), [])
  const { data: allRecipes, status, loadedAt, reload: load } = useLoader(fetchRecipes, [])
  const hidden = useHidden()
  const recipes = useMemo(() => (hidden.size ? allRecipes.filter(r => !hidden.has(`recipe:${str(r.mealId)}`)) : allRecipes), [allRecipes, hidden])
  const [f, setF]                   = useState(NO_FILTERS)
  const [showMore, setShowMore]     = useState(false)
  // Roulette: null (closed) or { date, fromWeek } — fromWeek spins every
  // dinner rather than just what the list's filters show
  const [roulette, setRoulette]     = useState(null)
  // The open recipe, by its permanent key (Meal ID), so it stays open
  // across reloads even if rows in the sheet move
  const [selectedKey, setSelectedKey] = useState(null)
  const [pickDay, setPickDay]       = useState(null)   // day being picked for
  const [pickPlan, setPickPlan]     = useState(null)   // what that day has now
  const [planning, setPlanning]     = useState(null)   // recipe being planned
  const [adding, setAdding]         = useState(false)
  const [editing, setEditing]       = useState(null)
  const { data: family } = useFamilyData()

  const lastView = useRef(view)
  useEffect(() => { if (lastView.current !== view) { lastView.current = view; setSelectedKey(null) } }, [view])

  const setFilter = (k, v) => setF(prev => ({ ...prev, [k]: v }))

  // Sent here from At a Glance (dinner card, quick actions, the scene)
  useIntent('recipes', intent => {
    if (intent === 'week') setSelectedKey(null)
    else if (intent === 'spin') setRoulette({ date: null, fromWeek: true })
    else if (intent.startsWith('pick-dinner')) setPickDay(intent.split(':')[1] || todayStr())
    else if (intent.startsWith('open:')) setSelectedKey(intent.slice(5))
    else return false
    return true
  })

  // Every recipe's ingredients — Main Ingredient column plus its full
  // INGREDIENTS list (see ingredientIndex.js) — so "Butter" finds every
  // recipe that uses butter, not just ones with butter as the main.
  const ingredientIndex = useMemo(
    () => new Map(recipes.map(r => [r.id, recipeIngredients(r, recipeText(r))])),
    [recipes]
  )

  // Dropdowns are built from what's actually in the sheet, so they never
  // offer a choice that matches nothing.
  const options = useMemo(() => {
    const counts = new Map()
    ingredientIndex.forEach(set => set.forEach(n => counts.set(n, (counts.get(n) || 0) + 1)))
    return {
      ingredients: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
      efforts:     optionsFrom(recipes.map(r => ({ effort: effortOf(r.effort) })), 'effort', EFFORTS),
      methods:     optionsFrom(recipes, 'method', METHODS),
      contains:    optionsFrom(recipes, 'contains', [], true),
    }
  }, [recipes, ingredientIndex])

  const filtered = useMemo(() => {
    const q = f.query.trim().toLowerCase()
    const lc = (s) => str(s).toLowerCase()
    return recipes
      .filter(r => !q || [r.name, r.description, r.ingredient].some(v => lc(v).includes(q)))
      .filter(r => !f.type || categoryOf(r.category) === f.type)
      // Several ingredients ticked = recipes that use ALL of them
      .filter(r => !f.ingredients.length || f.ingredients.every(n => ingredientIndex.get(r.id)?.has(n)))
      .filter(r => !f.effort || lc(effortOf(r.effort)) === f.effort.toLowerCase())
      .filter(r => !f.method || lc(r.method) === f.method.toLowerCase())
      .filter(r => !f.favorites || isFavorite(r))
      .filter(r => !f.mealPrep || isYes(r.mealPrep))
      .filter(r => !f.quick || isQuick(r))
      .filter(r => !f.leaveOut.length || !splitList(r.contains).some(c => hasValue(f.leaveOut, c)))
      .sort((a, b) => str(a.name).localeCompare(str(b.name)))
  }, [recipes, f, ingredientIndex])

  const selected = recipes.find(r => recipeKey(r) === selectedKey) || null
  const landing = useMemo(() => curate(recipes, family?.dinners, todayStr(), r => DINNER_TYPES.includes(categoryOf(r.category))), [recipes, family?.dinners])

  // Roulette pool: whatever the filters show, limited to dinner-type
  // categories unless a category is picked (pick Dessert → spin desserts).
  // If the filters leave no dinner-type recipes, spin what's showing.
  const listPool = useMemo(() => {
    if (f.type) return { pool: filtered, label: f.type }
    const dinners = filtered.filter(r => DINNER_TYPES.includes(categoryOf(r.category)))
    return dinners.length
      ? { pool: dinners, label: dinners.length === 1 ? 'dinner' : 'dinners' }
      : { pool: filtered, label: filtered.length === 1 ? 'recipe' : 'recipes' }
  }, [filtered, f.type])
  // Spinning for a day in the planner: every dinner in the library
  const weekPool = useMemo(() => {
    const dinners = recipes.filter(r => DINNER_TYPES.includes(categoryOf(r.category)))
    return { pool: dinners, label: dinners.length === 1 ? 'dinner' : 'dinners' }
  }, [recipes])
  const spinPool = roulette?.fromWeek ? weekPool : listPool

  const openRecipe = (r) => setSelectedKey(recipeKey(r))
  const subFor = (r) => [categoryOf(r.category), formatTime(r.time), effortOf(r.effort)].filter(Boolean).join(' · ')
  const iconFor = (r) => typeIcon(r.category)
  // What's set inside "More filters" (the quick toggles show their own state)
  const moreCount = [f.effort, f.method].filter(Boolean).length + f.leaveOut.length + f.ingredients.length
  const hasFilters = f.query || f.type || f.favorites || f.mealPrep || f.quick || moreCount > 0

  async function handleDelete(recipe) {
    if (!window.confirm(`Remove "${recipe.name}" from recipes?`)) return
    const send = () => postForm({ type: 'mealideas', action: 'delete', mealId: str(recipe.mealId) }).then(load)
    removeLater({ keys: [`recipe:${str(recipe.mealId)}`], label: `Removed ${recipe.name}`, commit: () => send().catch(err => reportSaveFailure(err, send)) })
    setSelectedKey(null)
  }

  const quickToggle = (key, label, icon) => (
    <button className={`rc-chip rc-toggle${f[key] ? ' active' : ''}`} aria-pressed={f[key]} onClick={() => setFilter(key, !f[key])}>
      <Icon name={icon} size="1em" /> {label}
    </button>
  )

  const activeChip = (label, onRemove, out = false) => (
    <button key={label} className={`rc-chip rc-chip-on${out ? ' rc-chip-out' : ''}`} title={`Remove "${label}"`} onClick={onRemove}>
      {label} <Icon name="x" size="0.9em" />
    </button>
  )

  return (
    <div className={`recipes-content${isWeek ? ' is-week' : ''}${selected || isWeek ? ' has-selection' : ''}${selected ? ' is-open' : ''}`}>
      <div className="rc-browse">
        <Panel>
          <PanelHeader
            title="Find a Recipe"
            badge={status === 'ok' ? `${filtered.length} of ${recipes.length}` : null}
            note={<AsOf source="recipes" at={loadedAt} />}
            actions={
              <>
                <button className="add-btn rc-week-btn" title="This week's dinners"
                  onClick={() => { setSelectedKey(null); goTo('recipes', 'week') }}>
                  <Icon name="calendar" size="1em" /> Week
                </button>
                <button className="add-btn rc-spin" title="Recipe Roulette — pick something at random"
                  onClick={() => setRoulette({ date: null })} disabled={status !== 'ok' || !listPool.pool.length}>
                  <Icon name="dice" size="1em" /> Spin
                </button>
                <button className="add-btn" aria-label="Add a recipe" title="Add a recipe" onClick={() => setAdding(true)}><Icon name="plus" size="1em" /><span className="rc-add-label"> Add</span></button>
              </>
            }
          />

          <div className="rc-filters">
            <div className="rc-search-wrap">
              <Icon name="search" size="1em" />
              <input
                className="rc-input rc-search"
                type="search"
                placeholder="Search recipes…"
                value={f.query}
                onChange={e => setFilter('query', e.target.value)}
              />
            </div>
            <HScroll className="rc-chips" role="group" aria-label="Kind of recipe">
              <button className={`rc-chip${!f.type ? ' active' : ''}`} onClick={() => setFilter('type', '')}>All</button>
              {TYPES.map(t => (
                <button
                  key={t.value}
                  className={`rc-chip${f.type === t.value ? ' active' : ''}`}
                  onClick={() => setFilter('type', f.type === t.value ? '' : t.value)}
                >
                  {t.icon} <span className="rc-chip-long">{t.value}</span><span className="rc-chip-short">{t.short}</span>
                </button>
              ))}
            </HScroll>
            {/* The everyday filters, one tap each; the rest are in "More filters" */}
            <HScroll className="rc-filter-row">
              {quickToggle('favorites', 'Family favorites', 'star')}
              {quickToggle('mealPrep', 'Meal prep', 'box')}
              {quickToggle('quick', `Quick (${QUICK_MIN} min)`, 'clock')}
              <button className={`rc-more${moreCount ? ' active' : ''}`} aria-haspopup="dialog" onClick={() => setShowMore(true)}>
                More{moreCount ? ` (${moreCount})` : ''}
              </button>
              {hasFilters && (
                <button className="rc-clear" onClick={() => setF(NO_FILTERS)}>Clear</button>
              )}
            </HScroll>
            {/* What's on inside More filters — compact, each tap removes
                one, so the list below always stays in view */}
            {moreCount > 0 && (
              <div className="rc-active">
                {f.ingredients.map(n => activeChip(n, () => setFilter('ingredients', f.ingredients.filter(x => x !== n))))}
                {f.effort    && activeChip(f.effort, () => setFilter('effort', ''))}
                {f.method    && activeChip(f.method, () => setFilter('method', ''))}
                {f.leaveOut.map(c => activeChip(`No ${c}`, () => setFilter('leaveOut', f.leaveOut.filter(x => x !== c)), true))}
              </div>
            )}
          </div>

          {/* The whole list, scrolling inside the tile (data-fit-scroll:
              auto-fit leaves it alone rather than trimming it to "+N more") */}
          <div className="rc-list" data-fit-scroll>
            {status === 'loading' && <div className="rc-empty">Loading…</div>}
            {status === 'error'   && <div className="rc-empty" role="alert">Couldn't load the recipes — <button className="gl-link-btn" onClick={load}>try again</button></div>}
            {status === 'ok' && !filtered.length && (
              recipes.length
                ? <div className="rc-empty">No recipes match those filters</div>
                : <EmptyState icon="note">No recipes yet — tap Add to save one</EmptyState>
            )}
            {status === 'ok' && !hasFilters && landing.length > 0 && (
              <div className="rc-landing">
                {landing.map(g => (
                  <section key={g.id} className="rc-land-group">
                    <h3>{g.title}</h3>
                    <div className="rc-land-row">
                      {g.items.map(r => (
                        <button key={recipeKey(r)} className="rc-land-card" onClick={() => openRecipe(r)}>
                          <CollectionArt scene={dishArt(r.name)}><span className="rc-land-icon">{typeIcon(r.category)}</span></CollectionArt>
                          <span className="rc-land-name">{r.name}</span>
                          <span className="rc-land-sub">{[formatTime(r.time), effortOf(r.effort)].filter(Boolean).join(' · ')}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
                <h3 className="rc-land-all">All recipes</h3>
              </div>
            )}
            {status === 'ok' && filtered.map(r => (
              <button
                key={recipeKey(r)}
                className={`rc-item${recipeKey(r) === selectedKey ? ' active' : ''}`}
                onClick={() => openRecipe(r)}
              >
                <CollectionArt scene={dishArt(r.name)}><span className="rc-item-icon">{typeIcon(r.category)}</span></CollectionArt>
                <span className="rc-item-body">
                  <span className="rc-item-title">{r.name}</span>
                  <span className="rc-item-sub">
                    {[categoryOf(r.category), formatTime(r.time), effortOf(r.effort)].filter(Boolean).join(' · ')}
                  </span>
                  {isFavorite(r) && (
                    <span className="rc-item-badges">
                      <span className="rc-badge rc-badge-fav">Family favorite</span>
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <div className="rc-detail">
        <Panel>
          {selected ? (
            <>
              <PanelHeader
                title={<span className="rc-detail-title">{selected.name}</span>}
                actions={
                  <>
                    <button className="add-btn rc-back" onClick={() => setSelectedKey(null)}><Icon name="back" size="1em" /> Back</button>
                    <button className="add-btn rc-plan" title="Plan it for a day this week" onClick={() => setPlanning(selected)}><Icon name="calendar" size="1em" /> Plan</button>
                    <button className="add-btn" title="Edit recipe" aria-label="Edit recipe" onClick={() => setEditing(selected)}><Icon name="pencil" size="1em" /><span className="rc-edit-label"> Edit</span></button>
                    <button className="add-btn rc-delete" title="Remove recipe" aria-label="Remove recipe" onClick={() => handleDelete(selected)}><Icon name="trash" size="1em" /></button>
                  </>
                }
              />
              <RecipeDetail key={selected.id} recipe={selected} />
            </>
          ) : (
            // Nothing open: the week's dinners
            <WeekPlanner
              recipes={recipes}
              iconFor={iconFor}
              onOpen={openRecipe}
              onPick={(day, plan) => { setPickDay(day); setPickPlan(plan || null) }}
              onDay={isWeek ? week.openDay : undefined}
              onSpin={day => setRoulette({ date: day, fromWeek: true })}
              dayExtra={isWeek ? week.dayExtra : undefined}
              below={isWeek ? week.below : null}
            />
          )}
        </Panel>
      </div>

      {isWeek && week.modals}
      {roulette && (
        <RecipeRoulette
          pool={spinPool.pool}
          poolLabel={spinPool.label}
          date={roulette.date}
          iconFor={iconFor}
          subFor={subFor}
          onOpen={r => { openRecipe(r); setRoulette(null) }}
          onClose={() => setRoulette(null)}
        />
      )}
      {pickDay && (
        <PickRecipeModal
          day={pickDay} recipes={recipes} dinnerTypes={DINNER_TYPES} categoryOf={categoryOf}
          iconFor={iconFor} subFor={subFor} onClose={() => { setPickDay(null); setPickPlan(null) }}
          onSpin={() => { setRoulette({ date: pickDay, fromWeek: true }); setPickDay(null); setPickPlan(null) }}
          onRemove={pickPlan?.date === pickDay && pickPlan.name ? () => {
            removeDinner(pickDay, pickPlan.name)
            setPickDay(null); setPickPlan(null)
          } : undefined}
        />
      )}
      {planning && <PlanDayModal recipe={planning} onClose={() => setPlanning(null)} />}
      {showMore && (
        <MoreFiltersModal
          f={f} setFilter={setFilter} options={options} matchCount={filtered.length}
          onReset={() => setF(prev => ({ ...NO_FILTERS, query: prev.query, type: prev.type, ingredients: prev.ingredients }))}
          onClose={() => setShowMore(false)}
        />
      )}
      {adding  && <RecipeModal options={options} onClose={() => setAdding(false)} onSaved={load} />}
      {editing && <RecipeModal recipe={editing} options={options} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  )
}
