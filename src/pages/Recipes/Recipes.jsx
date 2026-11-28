import { useState, useEffect, useCallback, useMemo } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import { SCRIPTS, apiFetch } from '../../api/scripts'
import breakfastIcon from '../../assets/recipe-icons/breakfast.png'
import dinnerIcon    from '../../assets/recipe-icons/dinner.png'
import soupIcon      from '../../assets/recipe-icons/soup.png'
import sideIcon      from '../../assets/recipe-icons/side.png'
import snackIcon     from '../../assets/recipe-icons/snack.png'
import dessertIcon   from '../../assets/recipe-icons/dessert.png'
import drinksIcon    from '../../assets/recipe-icons/drinks.png'
import saucesIcon    from '../../assets/recipe-icons/sauces.svg'
import './Recipes.css'
import Icon from '../../components/Icon/Icon'
import FitList from '../../components/FitList/FitList'
import EmptyState from '../../components/EmptyState/EmptyState'
import RecipeRoulette from './RecipeRoulette'
import IngredientPicker from './IngredientPicker'
import { recipeIngredients } from './ingredientIndex'

// Backed by the MealIdeas sheet tab. The GAS script finds its columns by
// header name (see MEAL_FIELDS there) and returns each row as:
//   name, category, ingredient ("Chicken, Pasta"), description,
//   time (minutes), method, effort, mealPrep (Yes/No), status
//   (Untested/Tested/Favorite), servings, kidPick (Yes/blank),
//   contains ("Dairy, Gluten" — allergens and common dislikes), recipe
// `recipe` holds either a URL or the full recipe text — RecipeBody handles
// both. Older script deploys sent it as `link`; recipeText() reads either.
// Category icons are Microsoft's Fluent Emoji 3D set (MIT licensed,
// github.com/microsoft/fluentui-emoji). They show in the chips, list and
// detail; the Add/Edit form's <select> lists the names only, since an
// <option> can't hold an image.
const img = (src) => <img className="rc-icon" src={src} alt="" />
const outlineIcon = <Icon name="utensils" className="rc-icon" />

// Categories = the role a recipe plays in a meal (one each). `aliases` are
// the sheet's own or older names ("Dinner", "Appetizer", "Baking"…) — they
// file under the category automatically.
const TYPES = [
  { value: 'Main Dish',           icon: img(dinnerIcon),    aliases: ['dinner', 'lunch', 'main', 'entree', 'entrée'] },
  { value: 'Soup',                icon: img(soupIcon),      aliases: ['soups', 'stew', 'stews', 'chili'] },
  { value: 'Side Dish',           icon: img(sideIcon),      aliases: ['side', 'sides'] },
  { value: 'Breakfast',           icon: img(breakfastIcon), aliases: ['brunch'] },
  { value: 'Snacks & Appetizers', icon: img(snackIcon),     aliases: ['snack', 'snacks', 'appetizer', 'appetizers'] },
  { value: 'Baking & Desserts',   icon: img(dessertIcon),   aliases: ['baking', 'bread', 'breads', 'bakery', 'dessert', 'desserts'] },
  { value: 'Drinks',              icon: img(drinksIcon),    aliases: ['drink', 'beverage', 'beverages'] },
  { value: 'Sauces',              icon: img(saucesIcon),    aliases: ['sauce', 'dressing', 'dressings', 'condiment', 'condiments'] },
]

// Canonical category name for whatever is in the sheet cell; an unknown
// value is kept as-is (trimmed) so it still shows rather than vanishing.
function categoryOf(raw) {
  const v = String(raw || '').trim()
  const lc = v.toLowerCase()
  const t = TYPES.find(t => t.value.toLowerCase() === lc || t.aliases.includes(lc))
  return t ? t.value : v
}

// What Recipe Roulette spins from when no category is picked
const DINNER_TYPES = ['Main Dish', 'Soup']

const typeIcon = (category) =>
  TYPES.find(t => t.value === categoryOf(category))?.icon || outlineIcon

// Known values for the fixed-vocabulary columns, in a sensible order.
// Anything else found in the sheet is offered too (see optionsFrom).
const EFFORTS  = ['Quick Fix', 'Dump-and-go', 'Weeknight', 'Weekend Project', 'Worth the Effort']
// Older Effort names still in the sheet → the name the app shows now
const EFFORT_ALIASES = { extravagant: 'Worth the Effort' }
const METHODS  = ['Stovetop', 'Oven', 'Crockpot', 'Pressure Cooker', 'Bread Machine', 'No-Cook']
const STATUSES = ['Untested', 'Tested', 'Favorite']

const str = (v) => String(v ?? '').trim()
const splitList = (v) => str(v).split(',').map(s => s.trim()).filter(Boolean)
const isYes = (v) => v === true || /^(yes|y|true|x|✓)$/i.test(str(v))
const isFavorite = (r) => str(r.status).toLowerCase() === 'favorite'
const recipeText = (r) => str(r.recipe ?? r.link)
const effortOf = (v) => EFFORT_ALIASES[str(v).toLowerCase()] || str(v)

// 15 → "15 min", 60 → "1 hr", 450 → "7 hr 30 min"; blank/0 → ''
function formatTime(v) {
  const n = parseInt(v, 10)
  if (!n || n < 0) return ''
  const h = Math.floor(n / 60), m = n % 60
  if (!h) return `${m} min`
  return m ? `${h} hr ${m} min` : `${h} hr`
}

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

function RecipeBody({ text }) {
  if (!text) return <div className="rc-empty">No recipe details saved yet.</div>

  if (isUrl(text)) {
    return (
      <a className="rc-open-link" href={text} target="_blank" rel="noopener noreferrer">
        Open recipe <Icon name="external" size="1em" />
      </a>
    )
  }

  return parseSections(text).map((sec, i) => {
    const numbered = sec.lines.length > 0 && sec.lines.every(l => NUMBERED.test(l))
    const bulleted = /ingredient/i.test(sec.heading || '') || sec.lines.some(l => BULLET.test(l))
    return (
      <div key={i} className="rc-section">
        {sec.heading && <div className="rc-section-heading">{sec.heading}</div>}
        {numbered
          ? <ol className="rc-steps">
              {sec.lines.map((l, j) => <li key={j}><Step text={l.replace(/^\d+[.)]\s*/, '')} /></li>)}
            </ol>
          : bulleted
            ? <ul className="rc-ingredients">
                {sec.lines.map((l, j) => <li key={j}>{linkify(l.replace(BULLET, ''))}</li>)}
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
    status:      str(recipe?.status) || 'Untested',
    mealPrep:    isYes(recipe?.mealPrep) ? 'Yes' : 'No',
    kidPick:     isYes(recipe?.kidPick) ? 'Yes' : '',
    contains:    str(recipe?.contains),
    recipe:      recipe ? recipeText(recipe) : '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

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
      const fd = new FormData()
      fd.append('action', editing ? 'update' : 'add'); fd.append('type', 'mealideas')
      if (editing) fd.append('idx', String(recipe.id))
      Object.entries(out).forEach(([k, v]) => fd.append(k, String(v).trim()))
      await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd })
      onSaved()
      onClose()
    } catch {
      setError('Failed to save — try again')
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
          <label className="rc-field">Kid pick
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
        {error && <div className="rc-overlay-status">{error}</div>}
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
    <div className="rc-detail-body">
      <div className="rc-tags">
        {r.category && <span className="rc-tag">{typeIcon(r.category)} {categoryOf(r.category)}</span>}
        {str(r.status) && <span className={`rc-tag rc-status rc-status-${str(r.status).toLowerCase()}`}>{str(r.status)}</span>}
        {isYes(r.kidPick) && <span className="rc-tag rc-kid">Kid pick</span>}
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
      <RecipeBody text={recipeText(r)} />
    </div>
  )
}

// ── "More filters" pop-up ─────────────────────────────────────
// A pop-up rather than an inline panel: pages never scroll, so an inline
// panel pushed the recipe list right off the screen. Filters apply live;
// the button shows how many recipes match, and closing reveals them.
function MoreFiltersModal({ f, setFilter, options, matchCount, onReset, onClose }) {
  const toggle = (key, label) => (
    <button className={`rc-chip${f[key] ? ' active' : ''}`} aria-pressed={f[key]} onClick={() => setFilter(key, !f[key])}>
      {label}
    </button>
  )
  return (
    <div className="rc-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="rc-overlay-box" role="dialog" aria-label="More filters">
        <div className="rc-overlay-title">More filters</div>
        <div className="rc-chips">
          {toggle('favorites', 'Favorites')}
          {toggle('mealPrep', 'Meal prep')}
        </div>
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
const NO_FILTERS = { query: '', type: '', ingredients: [], effort: '', method: '', favorites: false, mealPrep: false, leaveOut: [] }

export default function Recipes() {
  const [recipes, setRecipes]       = useState([])
  const [status, setStatus]         = useState('loading')
  const [f, setF]                   = useState(NO_FILTERS)
  const [showMore, setShowMore]     = useState(false)
  const [rouletteOpen, setRouletteOpen] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [adding, setAdding]         = useState(false)
  const [editing, setEditing]       = useState(null)

  const setFilter = (k, v) => setF(prev => ({ ...prev, [k]: v }))

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      const res  = await apiFetch(`${SCRIPTS.CHORES}?type=mealideas`)
      const data = await res.json()
      setRecipes(Array.isArray(data) ? data : [])
      setStatus('ok')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => { load() }, [load])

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
      .filter(r => !f.leaveOut.length || !splitList(r.contains).some(c => hasValue(f.leaveOut, c)))
      .sort((a, b) => str(a.name).localeCompare(str(b.name)))
  }, [recipes, f, ingredientIndex])

  const selected = recipes.find(r => r.id === selectedId) || null

  // Roulette pool: whatever the filters show, limited to dinner-type
  // categories unless a category is picked (pick Dessert → spin desserts).
  // If the filters leave no dinner-type recipes, spin what's showing.
  const roulette = useMemo(() => {
    if (f.type) return { pool: filtered, label: f.type }
    const dinners = filtered.filter(r => DINNER_TYPES.includes(categoryOf(r.category)))
    return dinners.length
      ? { pool: dinners, label: dinners.length === 1 ? 'dinner' : 'dinners' }
      : { pool: filtered, label: filtered.length === 1 ? 'recipe' : 'recipes' }
  }, [filtered, f.type])
  const moreCount = [f.effort, f.method, f.favorites, f.mealPrep].filter(Boolean).length + f.leaveOut.length
  const hasFilters = f.query || f.type || f.ingredients.length > 0 || moreCount > 0

  async function handleDelete(recipe) {
    if (!window.confirm(`Remove "${recipe.name}" from recipes?`)) return
    try {
      const fd = new FormData()
      fd.append('action', 'delete'); fd.append('type', 'mealideas'); fd.append('idx', recipe.id)
      await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd })
      setSelectedId(null)
      load()
    } catch { /* silent, matches other lists */ }
  }

  const activeChip = (label, onRemove, out = false) => (
    <button key={label} className={`rc-chip rc-chip-on${out ? ' rc-chip-out' : ''}`} title={`Remove "${label}"`} onClick={onRemove}>
      {label} <Icon name="x" size="0.9em" />
    </button>
  )

  return (
    <div className={`recipes-content${selected ? ' has-selection' : ''}`}>
      <div className="rc-browse">
        <Panel>
          <PanelHeader
            title="Find a Recipe"
            badge={status === 'ok' ? `${filtered.length} of ${recipes.length}` : null}
            actions={
              <>
                <button className="add-btn rc-spin" title="Recipe Roulette — pick something at random"
                  onClick={() => setRouletteOpen(true)} disabled={status !== 'ok' || !roulette.pool.length}>
                  <Icon name="dice" size="1em" /> Spin
                </button>
                <button className="add-btn" aria-label="Add a recipe" onClick={() => setAdding(true)}><Icon name="plus" size="1em" /> Add</button>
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
            <div className="rc-chips">
              <button className={`rc-chip${!f.type ? ' active' : ''}`} onClick={() => setFilter('type', '')}>All</button>
              {TYPES.map(t => (
                <button
                  key={t.value}
                  className={`rc-chip${f.type === t.value ? ' active' : ''}`}
                  onClick={() => setFilter('type', f.type === t.value ? '' : t.value)}
                >
                  {t.icon} {t.value}
                </button>
              ))}
            </div>
            <div className="rc-filter-row">
              <IngredientPicker
                options={options.ingredients}
                selected={f.ingredients}
                onChange={names => setFilter('ingredients', names)}
              />
              <button className={`rc-more${moreCount ? ' active' : ''}`} aria-haspopup="dialog" onClick={() => setShowMore(true)}>
                More filters{moreCount ? ` (${moreCount})` : ''}
              </button>
              {hasFilters && (
                <button className="rc-clear" onClick={() => setF(NO_FILTERS)}>Clear</button>
              )}
            </div>
            {/* What's on (ingredients + More filters) — compact, each tap
                removes one, so the list below always stays in view */}
            {(moreCount > 0 || f.ingredients.length > 0) && (
              <div className="rc-active">
                {f.ingredients.map(n => activeChip(n, () => setFilter('ingredients', f.ingredients.filter(x => x !== n))))}
                {f.favorites && activeChip('Favorites', () => setFilter('favorites', false))}
                {f.mealPrep  && activeChip('Meal prep', () => setFilter('mealPrep', false))}
                {f.effort    && activeChip(f.effort, () => setFilter('effort', ''))}
                {f.method    && activeChip(f.method, () => setFilter('method', ''))}
                {f.leaveOut.map(c => activeChip(`No ${c}`, () => setFilter('leaveOut', f.leaveOut.filter(x => x !== c)), true))}
              </div>
            )}
          </div>

          <FitList className="rc-list" title="Recipes" closeOnPick>
            {status === 'loading' && <div className="rc-empty">Loading…</div>}
            {status === 'error'   && <div className="rc-empty">Unavailable</div>}
            {status === 'ok' && !filtered.length && (
              recipes.length
                ? <div className="rc-empty">No recipes match those filters</div>
                : <EmptyState icon="note">No recipes yet — tap Add to save one</EmptyState>
            )}
            {status === 'ok' && filtered.map(r => (
              <button
                key={r.id}
                className={`rc-item${r.id === selectedId ? ' active' : ''}`}
                onClick={() => setSelectedId(r.id)}
              >
                <span className="rc-item-icon">{typeIcon(r.category)}</span>
                <span className="rc-item-body">
                  <span className="rc-item-title">{r.name}</span>
                  <span className="rc-item-sub">
                    {[categoryOf(r.category), formatTime(r.time), effortOf(r.effort)].filter(Boolean).join(' · ')}
                  </span>
                  {(isFavorite(r) || isYes(r.kidPick)) && (
                    <span className="rc-item-badges">
                      {isFavorite(r) && <span className="rc-badge rc-badge-fav">Favorite</span>}
                      {isYes(r.kidPick) && <span className="rc-badge rc-badge-kid">Kid pick</span>}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </FitList>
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
                    <button className="add-btn rc-back" onClick={() => setSelectedId(null)}><Icon name="back" size="1em" /> Back</button>
                    <button className="add-btn" title="Edit recipe" onClick={() => setEditing(selected)}><Icon name="pencil" size="1em" /> Edit</button>
                    <button className="add-btn rc-delete" title="Remove recipe" aria-label="Remove recipe" onClick={() => handleDelete(selected)}><Icon name="trash" size="1em" /></button>
                  </>
                }
              />
              <RecipeDetail recipe={selected} />
            </>
          ) : (
            <div className="rc-placeholder">
              <div className="rc-placeholder-icon"><Icon name="chefHat" size="1em" /></div>
              <div>Pick a recipe to see it here</div>
            </div>
          )}
        </Panel>
      </div>

      {rouletteOpen && (
        <RecipeRoulette
          pool={roulette.pool}
          poolLabel={roulette.label}
          iconFor={r => typeIcon(r.category)}
          subFor={r => [categoryOf(r.category), formatTime(r.time), effortOf(r.effort)].filter(Boolean).join(' · ')}
          onOpen={r => { setSelectedId(r.id); setRouletteOpen(false) }}
          onClose={() => setRouletteOpen(false)}
        />
      )}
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
