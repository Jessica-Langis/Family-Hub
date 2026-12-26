import { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import Icon from '../../components/Icon/Icon'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import useHubTable from '../../api/useHubTable'
import useFamilyData, { announceChange } from '../../family/useFamilyData'
import useWakeLock from '../../hooks/useWakeLock'
import { useIntent } from '../../utils/intents'
import { str } from '../Recipes/recipeFields'
import { recipeForPlan } from '../Recipes/dinnerPlan'
import { CATEGORIES, categorize, STORE_SUGGESTIONS, shoppingItems, recentlyBought, ingredientsFrom } from './shoppingRules'
import { Section } from './unwindShared'
import { addGrocery } from './quickAdd'
import { removeLater, useHidden } from '../../api/undo'
import useCompact from '../../hooks/useCompact'

// ── Shopping: the family's list, beyond groceries ──────────────────────
// Type an item and press Enter ("2 milk" sets the amount too). Items file
// themselves under Groceries, Home & Hardware, Household Essentials, Pets
// or Other; tap one to fix its category or add an amount, a note or a
// store. Tick things off as they're bought; "Clear bought" takes them off
// the list (they stay under Recently bought for a quick re-add).
// Shopping mode is a big-button, one-tap list for the store. "From
// recipes" pulls ingredients from planned dinners or any recipe — you
// pick what you actually need; nothing's assumed missing.
// The list is the Shopping table's rows marked On List (in the main Apps
// Script, behind sign-in); the rest of each row is the item's details.
// Taking an item off keeps its row, for Recently bought.
const ICON = { Groceries: 'basket', 'Home & Hardware': 'house', 'Household Essentials': 'check', Pets: 'heart', Other: 'note' }
const nowIso = () => new Date().toISOString()

export default function Shopping() {
  const [quick, setQuick] = useState('')
  const [cat, setCat] = useState('')
  const [store, setStore] = useState('')
  const [editing, setEditing] = useState(null)
  const [fromRecipes, setFromRecipes] = useState(false)
  const [presetRecipe, setPresetRecipe] = useState('')
  const [mode, setMode] = useState(false)
  // A phone keeps the filters behind one button and bought things folded
  const compact = useCompact()
  const [filtering, setFiltering] = useState(false)
  const meta = useHubTable('shopping', { key: 'item' })
  const inputRef = useRef(null)

  const isOn = r => /^yes$/i.test(r.onList || '')
  const hidden = useHidden()
  const names = useMemo(() => meta.rows.filter(r => isOn(r) && !hidden.has(`shopping:${r.item}`)).map(r => String(r.item)), [meta.rows, hidden])
  const status = meta.status

  // Items ticked off on this device before (kept in the browser by the old
  // grocery list) carry over as bought, once
  useEffect(() => {
    if (status !== 'ok' || meta.status !== 'ok') return
    try {
      if (localStorage.getItem('grocery_bought_moved')) return
      const old = JSON.parse(localStorage.getItem('grocery_bought') || '[]')
      old.filter(n => names.includes(n)).forEach(n => meta.upsert({ item: n, purchased: 'Yes', purchasedAt: nowIso() }))
      localStorage.setItem('grocery_bought_moved', '1')
    } catch { /* private mode */ }
  }, [status, meta.status]) // eslint-disable-line react-hooks/exhaustive-deps

  useIntent('unwind', intent => {
    // From a recipe: its ingredients, ready to pick from
    if (intent?.startsWith('from-recipe:')) { setPresetRecipe(intent.slice(12)); setFromRecipes(true); return true }
    if (intent !== 'add-grocery') return false
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); inputRef.current?.focus()
    return true
  })

  const items = useMemo(() => shoppingItems(names, meta.rows), [names, meta.rows])
  const recent = useMemo(() => recentlyBought(names, meta.rows), [names, meta.rows])
  const stores = useMemo(() => [...new Set(meta.rows.map(m => m.store).filter(Boolean))].sort(), [meta.rows])
  const shown = items.filter(i => (!cat || i.category === cat) && (!store || i.store === store))
  const bought = items.filter(i => i.purchased)
  const changed = () => announceChange('grocery', 'shopping')

  const add = (raw, extra = {}) => addGrocery(meta, raw, extra)
  function onQuick(e) { e.preventDefault(); const v = quick; setQuick(''); add(v, cat ? { category: cat } : {}) }
  const toggle = i => { meta.upsert({ item: i.name, purchased: i.purchased ? '' : 'Yes', purchasedAt: i.purchased ? '' : nowIso(), category: i.category }); changed() }
  // Off the list when the Undo time is up (api/undo)
  function takeOff(list, label) {
    removeLater({
      keys: list.map(i => `shopping:${i.name}`), label,
      commit: () => Promise.all(list.map(i => meta.upsert({ item: i.name, onList: '' }))).then(changed),
    })
  }
  const remove = i => takeOff([i], `Removed ${i.name}`)
  const clearBought = () => takeOff(bought, `Cleared ${bought.length} bought`)

  const row = (i, big = false) => (
    <div key={i.name} className={`sh-item${i.purchased ? ' is-bought' : ''}${big ? ' is-big' : ''}`}>
      <button className="hh-check" aria-pressed={i.purchased} aria-label={i.purchased ? `Not bought: ${i.name}` : `Bought: ${i.name}`} onClick={() => toggle(i)}>
        {i.purchased && <Icon name="check" size="0.9em" />}
      </button>
      <button className="sh-item-body" onClick={() => (big ? toggle(i) : setEditing(i))}>
        <span className="sh-name">{i.qty && <b className="sh-qty">{i.qty}</b>} {i.name}</span>
        {(i.note || i.store) && <span className="sh-meta">{[i.note, i.store].filter(Boolean).join(' · ')}</span>}
      </button>
      {!big && <button className="as-x" aria-label={`Remove ${i.name}`} onClick={() => remove(i)}><Icon name="x" size="0.9em" /></button>}
    </div>
  )
  const filterLabel = [cat, store].filter(Boolean).join(' · ')
  const groups = CATEGORIES.map(c => [c, shown.filter(i => i.category === c && !(compact && i.purchased)).sort((a, b) => a.purchased - b.purchased || a.name.localeCompare(b.name))]).filter(([, l]) => l.length)

  return (
    <Panel className="as-panel as-shopping">
      <PanelHeader title="Shopping" badge={items.length ? `${items.length - bought.length} to get` : null}
        note={<AsOf source="shopping" at={meta.loadedAt} />}
        actions={<>
          {compact && <button className="add-btn" aria-expanded={filtering} onClick={() => setFiltering(f => !f)}><Icon name="list" size="1em" /> {filterLabel || 'Filter'}</button>}
          <button className="add-btn" onClick={() => setFromRecipes(true)} title="Add ingredients from recipes"><Icon name="utensils" size="1em" /> Recipes</button>
          <button className="add-btn sh-mode-btn" onClick={() => setMode(true)} disabled={!items.length}><Icon name="basket" size="1em" /> Shop</button>
        </>} />
      <form className="as-quick" onSubmit={onQuick}>
        <Icon name="plus" size="1em" />
        <input ref={inputRef} className="as-input" placeholder="Quick add — e.g. 2 milk" value={quick} onChange={e => setQuick(e.target.value)} aria-label="Quick add" />
      </form>
      {(!compact || filtering) && <div className="as-filters" role="group" aria-label="Show">
        <button className={`as-chip${!cat ? ' is-on' : ''}`} onClick={() => setCat('')}>All</button>
        {CATEGORIES.map(c => <button key={c} className={`as-chip${cat === c ? ' is-on' : ''}`} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>)}
        {stores.length > 0 && (
          <select className="as-select" value={store} onChange={e => setStore(e.target.value)} aria-label="Store">
            <option value="">Any store</option>{stores.map(s => <option key={s}>{s}</option>)}
          </select>
        )}
      </div>}
      <div className="as-scroll" data-fit-scroll>
        {status === 'loading' && <div className="as-empty">Loading…</div>}
        {status === 'error' && <div className="as-empty" role="alert">Couldn't load the list — <button className="gl-link-btn" onClick={meta.reload}>try again</button></div>}
        {status === 'ok' && !shown.length && <div className="as-empty">{items.length ? 'Nothing in this filter' : 'The list is empty — add something above'}</div>}
        {groups.map(([c, list]) => (
          <Section key={c} id={`sh-${c}`} title={<><Icon name={ICON[c]} size="0.95em" /> {c}</>} count={list.filter(i => !i.purchased).length}>{list.map(i => row(i))}</Section>
        ))}
        {compact && bought.length > 0 && (
          <Section id="sh-bought" title="In the cart" count={bought.length} defaultOpen={false}>{bought.map(i => row(i))}</Section>
        )}
        {bought.length > 0 && <button className="gl-link-btn" onClick={clearBought}><Icon name="check" size="1em" /> Clear {bought.length} bought</button>}
        {recent.length > 0 && (
          <Section id="sh-recent" title="Recently bought" count={recent.length} defaultOpen={false}>
            <div className="sh-recent">{recent.map(r => <button key={r.item} className="as-chip" onClick={() => add(r.item, { category: r.category, store: r.store || '' })}><Icon name="plus" size="0.9em" /> {r.item}</button>)}</div>
          </Section>
        )}
      </div>
      {editing && <ItemForm item={editing} stores={stores} onClose={() => setEditing(null)} onSave={f => { meta.upsert({ item: editing.name, ...f }); changed(); setEditing(null) }} onRemove={() => { remove(editing); setEditing(null) }} />}
      {fromRecipes && <FromRecipes initial={presetRecipe} onClose={() => { setFromRecipes(false); setPresetRecipe('') }} onList={names} onAdd={list => { list.forEach(x => add(x.name, { qty: x.qty, note: x.note, category: categorize(x.name) })); setFromRecipes(false) }} />}
      {mode && <ShoppingMode items={items} stores={stores} onToggle={toggle} onAdd={add} onClear={clearBought} onClose={() => setMode(false)} row={row} />}
    </Panel>
  )
}

function ItemForm({ item, stores, onClose, onSave, onRemove }) {
  const [f, setF] = useState({ category: item.category, qty: item.qty || '', note: item.note || '', store: item.store || '' })
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  return (
    <Modal title={item.name} onClose={onClose} actions={<>
      <button className="overlay-btn danger" onClick={onRemove}>Remove</button>
      <button className="overlay-btn submit" onClick={() => onSave(f)}>Save</button>
    </>}>
      <Field label="Category" group><Chips options={CATEGORIES} value={f.category} onChange={v => set('category', v || 'Other')} label="Category" /></Field>
      <div className="as-form-row">
        <Field label="Amount"><input className="overlay-input" value={f.qty} onChange={e => set('qty', e.target.value)} placeholder="e.g. 2, 1 lb" /></Field>
        <Field label="Store">
          <input className="overlay-input" list="sh-stores" value={f.store} onChange={e => set('store', e.target.value)} placeholder="Any" />
          <datalist id="sh-stores">{[...new Set([...stores, ...STORE_SUGGESTIONS])].map(s => <option key={s} value={s} />)}</datalist>
        </Field>
      </div>
      <Field label="Note"><input className="overlay-input" value={f.note} onChange={e => set('note', e.target.value)} placeholder="e.g. the big bag" /></Field>
    </Modal>
  )
}

// ── Ingredients from recipes: planned dinners first, or search any ──
function FromRecipes({ onClose, onAdd, onList, initial = '' }) {
  const { data } = useFamilyData()
  const recipes = data.recipes || []
  const planned = (data.dinners || []).filter(p => p.name).map(p => ({ plan: p, recipe: recipeForPlan(p, recipes) })).filter(x => x.recipe)
  const [chosen, setChosen] = useState(() => new Set(initial ? [initial] : planned.slice(0, 1).map(x => x.recipe.name)))
  const [q, setQ] = useState('')
  const [need, setNeed] = useState(() => new Set())
  const picked = recipes.filter(r => chosen.has(r.name))
  const list = useMemo(() => ingredientsFrom(picked), [picked.map(r => r.name).join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const onListLc = onList.map(n => n.toLowerCase())
  const matches = q.trim() ? recipes.filter(r => str(r.name).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []
  const flip = (set, setter, k) => { const n = new Set(set); n.has(k) ? n.delete(k) : n.add(k); setter(n) }
  return (
    <Modal title="Add from recipes" onClose={onClose} className="sh-recipes"
      actions={<button className="overlay-btn submit" disabled={!need.size} onClick={() => onAdd(list.filter(x => need.has(x.name)).map(x => ({ name: x.name, qty: x.qty, note: `for ${x.from}` })))}>Add {need.size || ''} to the list</button>}>
      {planned.length > 0 && (
        <Field label="Planned dinners" group>
          <div className="sh-recent">{planned.map(({ plan, recipe }) => (
            <button key={plan.date} className={`as-chip${chosen.has(recipe.name) ? ' is-on' : ''}`} onClick={() => flip(chosen, setChosen, recipe.name)}>
              {new Date(plan.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' })} · {recipe.name}
            </button>))}</div>
        </Field>
      )}
      <Field label="Or any recipe">
        <input className="overlay-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Search recipes" />
        {matches.length > 0 && <div className="sh-recent">{matches.map(r => <button key={r.name} className={`as-chip${chosen.has(r.name) ? ' is-on' : ''}`} onClick={() => flip(chosen, setChosen, r.name)}>{r.name}</button>)}</div>}
      </Field>
      <div className="as-empty" style={{ fontStyle: 'normal' }}>Tick what you actually need — the list can't see your pantry.</div>
      <div className="sh-ingredients">
        {list.length === 0 && <div className="as-empty">Pick a recipe to see its ingredients</div>}
        {list.map(x => {
          const already = onListLc.some(n => n.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(n))
          return (
            <label key={x.name} className={`as-step${already ? ' is-already' : ''}`}>
              <input type="checkbox" checked={need.has(x.name)} onChange={() => flip(need, setNeed, x.name)} />
              <span><b>{x.name}</b>{x.qty && ` · ${x.qty}`}{already && <em> · already on the list</em>}<span className="sh-meta"> {x.lines.join(' / ')}</span></span>
            </label>
          )
        })}
      </div>
    </Modal>
  )
}

// ── Shopping mode: big rows, one tap to tick, bought ones sink and dim ──
function ShoppingMode({ items, stores, onToggle, onAdd, onClear, onClose }) {
  useWakeLock()
  const [by, setBy] = useState('category')
  const [quick, setQuick] = useState('')
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const keyOf = i => (by === 'store' ? i.store || 'Any store' : i.category)
  const keys = by === 'store' ? [...stores, 'Any store'] : CATEGORIES
  const left = items.filter(i => !i.purchased), done = items.filter(i => i.purchased)
  return createPortal(
    <div className="sh-mode" role="dialog" aria-label="Shopping mode">
      <header className="sh-mode-head">
        <span className="sh-mode-title"><Icon name="basket" size="1em" /> {left.length} to get</span>
        <span className="sh-mode-by">
          <button className={`as-chip${by === 'category' ? ' is-on' : ''}`} onClick={() => setBy('category')}>By aisle</button>
          {stores.length > 0 && <button className={`as-chip${by === 'store' ? ' is-on' : ''}`} onClick={() => setBy('store')}>By store</button>}
        </span>
        <button className="sh-mode-exit" onClick={onClose}><Icon name="x" size="1em" /> Done</button>
      </header>
      <form className="as-quick sh-mode-quick" onSubmit={e => { e.preventDefault(); onAdd(quick); setQuick('') }}>
        <Icon name="plus" size="1em" /><input className="as-input" value={quick} onChange={e => setQuick(e.target.value)} placeholder="Add something" />
      </form>
      <div className="sh-mode-list">
        {keys.map(k => {
          const list = left.filter(i => keyOf(i) === k)
          if (!list.length) return null
          return (
            <section key={k}><h3 className="sh-mode-group">{k}</h3>
              {list.map(i => (
                <button key={i.name} className="sh-big" onClick={() => onToggle(i)}>
                  <span className="hh-check" aria-hidden="true" />
                  <span className="sh-big-name">{i.qty && <b className="sh-qty">{i.qty}</b>} {i.name}</span>
                  {i.note && <span className="sh-meta">{i.note}</span>}
                </button>
              ))}
            </section>
          )
        })}
        {done.length > 0 && (
          <section className="sh-mode-done"><h3 className="sh-mode-group">In the cart</h3>
            {done.map(i => (
              <button key={i.name} className="sh-big is-bought" onClick={() => onToggle(i)}>
                <span className="hh-check" aria-hidden="true"><Icon name="check" size="0.9em" /></span>
                <span className="sh-big-name">{i.name}</span>
              </button>
            ))}
            <button className="gl-link-btn" onClick={onClear}>Clear {done.length} from the list</button>
          </section>
        )}
      </div>
    </div>,
    document.body
  )
}
