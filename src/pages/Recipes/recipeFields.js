// ── Reading a recipe row (one MealIdeas row from the sheet) ───────────
// Shared by the recipe library, Recipe Roulette and the week planner.

export const str = (v) => String(v ?? '').trim()
export const splitList = (v) => str(v).split(',').map(s => s.trim()).filter(Boolean)
export const isYes = (v) => v === true || /^(yes|y|true|x|✓)$/i.test(str(v))

// Favorites are one thing: the Family favorite column (kidPick in the sheet,
// still headed "Kid Pick" there). The old "Favorite" status is folded in —
// where the two disagree the column wins, and a "Favorite" status reads as
// "Tested" (it was made and liked, after all).
export const isFavorite = (r) => isYes(r.kidPick)
export const statusOf = (r) => { const s = str(r?.status); return s.toLowerCase() === 'favorite' ? 'Tested' : s }
export const isUntested = (r) => statusOf(r).toLowerCase() === 'untested'
export const recipeText = (r) => str(r.recipe ?? r.link)
export const minutes = (r) => { const n = parseInt(r?.time, 10); return n > 0 ? n : 0 }

// A recipe's permanent key: its Meal ID (from the sheet's Meal ID column),
// or its row number until the script has given it one
export const recipeKey = (r) => (r ? str(r.mealId) || `row-${r.id}` : '')

// 15 → "15 min", 60 → "1 hr", 450 → "7 hr 30 min"; blank/0 → ''
export function formatTime(v) {
  const n = parseInt(v, 10)
  if (!n || n < 0) return ''
  const h = Math.floor(n / 60), m = n % 60
  if (!h) return `${m} min`
  return m ? `${h} hr ${m} min` : `${h} hr`
}
