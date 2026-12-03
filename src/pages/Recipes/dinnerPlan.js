import { SCRIPTS, apiFetch } from '../../api/scripts'
import { dateParts } from '../../utils/calendar'
import { str } from './recipeFields'

// ── The dinner plan (the sheet's DinnerPlan tab) ──────────────────────
// One dinner per date. The week planner, Recipe Roulette and a recipe's
// "Plan" button all read and write it through here; the Bulletin's
// "Tonight's Dinner" line and the morning email read the same tab.

export const todayStr = () => dateParts(new Date())

// 'yyyy-MM-dd' plus k days
export function addDays(day, k) {
  const [y, m, d] = day.split('-').map(Number)
  return dateParts(new Date(y, m - 1, d + k))
}
const toDate = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d) }

// "Today", "Tomorrow", or the weekday ("Thursday")
export function dayName(day) {
  const t = todayStr()
  if (day === t) return 'Today'
  if (day === addDays(t, 1)) return 'Tomorrow'
  return toDate(day).toLocaleDateString(undefined, { weekday: 'long' })
}
// "Thu", for tight spaces
export const dayShort = (day) => toDate(day).toLocaleDateString(undefined, { weekday: 'short' })
// "Dec 4"
export const dayDate = (day) => toDate(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
// What a "set" button calls the day: "tonight's dinner", "Thursday's dinner"
export const dinnerFor = (day) => (day === todayStr() ? "tonight's dinner" : `${dayName(day)}'s dinner`)

// [{ date, name?, mealId?, recipeId? }] for `days` days from `start`
export async function loadPlans(start, days = 7) {
  const res = await apiFetch(`${SCRIPTS.CHORES}?type=dinner&start=${start}&days=${days}`)
  const data = await res.json()
  if (!Array.isArray(data)) throw new Error(data?.error || 'Unavailable')
  return data
}

function announce() {
  window.dispatchEvent(new CustomEvent('fh-dinner-changed'))
}

// Plan `recipe` for `day` (replacing whatever was there)
export async function planDinner(day, recipe) {
  const fd = new FormData()
  fd.append('type', 'dinner'); fd.append('action', 'set'); fd.append('date', day)
  fd.append('name', str(recipe.name))
  fd.append('mealId', str(recipe.mealId))
  fd.append('recipeId', String(recipe.id ?? '')) // the row number, for older script deploys
  const res = await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd })
  const data = await res.json().catch(() => ({}))
  if (data?.error) throw new Error(data.error)
  announce()
}

export async function clearDinner(day) {
  const fd = new FormData()
  fd.append('type', 'dinner'); fd.append('action', 'clear'); fd.append('date', day)
  await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd })
  announce()
}

// The recipe a plan points at: by Meal ID, otherwise the one recipe with
// exactly that name (plans made before Meal IDs). null if it's not in the
// library (deleted, or typed by hand).
export function recipeForPlan(plan, recipes) {
  if (!plan?.name) return null
  const id = str(plan.mealId)
  if (id) { const r = recipes.find(x => str(x.mealId) === id); if (r) return r }
  const name = str(plan.name).toLowerCase()
  const hits = recipes.filter(x => str(x.name).toLowerCase() === name)
  return hits.length === 1 ? hits[0] : null
}
