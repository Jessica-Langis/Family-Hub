import { SCRIPTS, getList } from '../../api/scripts'
import { postForm, reportSaveFailure } from '../../api/saving'
import { removeLater, cancelRemoval } from '../../api/undo'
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
export const loadPlans = (start, days = 7) => getList(`${SCRIPTS.CHORES}?type=dinner&start=${start}&days=${days}`)

function announce() {
  window.dispatchEvent(new CustomEvent('fh-dinner-changed'))
}

// Plan `recipe` for `day` (replacing whatever was there). Both throw (a
// SaveError) if it didn't save.
export async function planDinner(day, recipe) {
  cancelRemoval(`dinner:${day}`) // planning over a removed one replaces it
  await postForm({
    type: 'dinner', action: 'set', date: day, name: str(recipe.name), mealId: str(recipe.mealId),
    recipeId: String(recipe.id ?? ''), // stored with the plan for older readers; not used to find anything
  })
  announce()
}

export async function clearDinner(day) {
  await postForm({ type: 'dinner', action: 'clear', date: day })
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

// Take a day's dinner off, with time to undo (api/undo)
export function removeDinner(day, name) {
  const send = () => clearDinner(day)
  removeLater({ keys: [`dinner:${day}`], label: `Removed ${name || 'dinner'}`, commit: () => send().catch(err => reportSaveFailure(err, send)) })
}
