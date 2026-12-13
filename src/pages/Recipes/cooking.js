import { parseAmount, fmtQty } from '../Unwind/shoppingRules'
import { str, minutes, isFavorite, isUntested } from './recipeFields'

// ── Cooking helpers: portions, timers, and what to suggest ────────────
// Pure rules used by the Recipes page.

// "2 cups flour" × 1.5 → "3 cups flour". A line with no leading amount
// ("salt to taste") is left alone, and so is anything that isn't a number.
export function scaleLine(line, factor) {
  if (!factor || factor === 1) return line
  const { qty, unit, rest } = parseAmount(line)
  if (qty == null || !(qty > 0)) return line
  const n = qty * factor
  return `${fmtQty(Math.round(n * 100) / 100, unit)} ${rest}`.trim()
}

// "Simmer 20-25 minutes" → [{ seconds: 1500, label: '25 min' }]; "1 hour" → 3600.
// A range uses its longer end, so nothing is under-cooked by a timer.
const TIME_RE = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?)\b/gi
export function findTimers(step) {
  const out = []
  let m
  TIME_RE.lastIndex = 0
  while ((m = TIME_RE.exec(String(step || '')))) {
    const n = Math.max(+m[1], m[2] ? +m[2] : 0)
    const hours = /^h/i.test(m[3])
    const seconds = Math.round(n * (hours ? 3600 : 60))
    if (seconds > 0 && seconds <= 24 * 3600) out.push({ seconds, label: hours ? `${n} hr` : `${n} min` })
  }
  return out
}

// What a timer is called: the step's own heading ("Simmer: …") or its first words
export function timerName(step) {
  const s = String(step || '').trim()
  const head = s.match(/^([^:]{2,30}):/)
  return (head ? head[1] : s.split(/\s+/).slice(0, 3).join(' ')).replace(/[.,;]$/, '')
}

export function clockText(sec) {
  const s = Math.max(0, Math.ceil(sec))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

// ── The landing: a few good places to start ──
// Recently cooked (from past dinner plans), family favorites, quick ones,
// and untested ones to try. Each recipe appears once, in the first group
// that wants it. Dinner-type recipes only unless there is nothing else.
export function curate(recipes, dinners, todayStr, isDinner = () => true) {
  const used = new Set()
  const pick = (list, n = 4) => list.filter(r => !used.has(r.id)).slice(0, n).map(r => { used.add(r.id); return r })
  const byName = new Map(recipes.map(r => [str(r.name).toLowerCase(), r]))
  const past = (dinners || []).filter(d => d.name && d.date < todayStr).sort((a, b) => b.date.localeCompare(a.date))
  const seen = new Set(), recent = []
  for (const d of past) {
    const r = (d.mealId && recipes.find(x => str(x.mealId) === d.mealId)) || byName.get(str(d.name).toLowerCase())
    if (r && !seen.has(r.id) && d.date >= shiftDay(todayStr, -28)) { seen.add(r.id); recent.push(r) }
  }
  const dinners_ = recipes.filter(isDinner)
  const rank = (a, b) => str(a.name).localeCompare(str(b.name))
  return [
    { id: 'recent', title: 'Recently cooked', items: pick(recent) },
    { id: 'favorites', title: 'Family favorites', items: pick(dinners_.filter(isFavorite).sort(rank)) },
    { id: 'quick', title: 'Quick tonight', items: pick(dinners_.filter(r => minutes(r) > 0 && minutes(r) <= 30).sort((a, b) => minutes(a) - minutes(b))) },
    { id: 'new', title: 'Try something new', items: pick(dinners_.filter(isUntested).sort(rank)) },
  ].filter(g => g.items.length)
}
const shiftDay = (ds, k) => { const [y, m, d] = ds.split('-').map(Number); const t = new Date(y, m - 1, d + k); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
