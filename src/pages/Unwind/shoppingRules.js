import { ingredientsInLine, ingredientLines } from '../Recipes/ingredientIndex'
import { recipeText } from '../Recipes/recipeFields'

// ── Shopping: sorting items, and pulling them from recipes ─────────────
// The list itself is still the grocery list (the grocery script's items),
// so nothing that already adds to it changes. Each item's extras —
// category, quantity, note, store, bought — sit in the Shopping table by
// item name. An item with no extras is filed by its name.

export const CATEGORIES = ['Groceries', 'Home & Hardware', 'Household Essentials', 'Pets', 'Other']
const RULES = [
  ['Pets', /\b(dog|cat|puppy|kitten|pet|kibble|litter|treats?|chew|flea|leash|collar|fish food|bird ?seed)\b/i],
  ['Home & Hardware', /\b(paint|primer|screws?|nails?|bolts?|hinges?|lumber|plywood|drywall|caulk|glue|tape|sandpaper|brush(es)?|roller|bulbs?|batter(y|ies)|filters?|extension cord|hose|mulch|soil|fertilizer|seeds?|tools?|drill|hardware|wd-?40|salt for|ice melt|propane)\b/i],
  ['Household Essentials', /\b(paper towels?|toilet paper|tp|tissues?|napkins?|detergent|laundry|dryer sheets?|soap|dish ?soap|dishwasher|bleach|cleaner|wipes|sponges?|trash bags?|garbage bags?|foil|plastic wrap|ziploc|baggies|shampoo|conditioner|toothpaste|deodorant|razors?|lotion|band-?aids?|vitamins?|medicine)\b/i],
  ['Groceries', /\b(milk|eggs?|bread|butter|cheese|yogurt|chicken|beef|pork|turkey|ham|bacon|sausage|fish|salmon|shrimp|potatoes?|onions?|garlic|apples?|bananas?|berries|grapes|oranges?|lemons?|limes?|lettuce|spinach|carrots?|celery|tomato(es)?|peppers?|broccoli|corn|beans|rice|pasta|noodles|flour|sugar|coffee|tea|juice|cereal|oats|soda|water|chips|crackers|snacks?|cookies|ice cream|frozen|sauce|soup|broth|oil|vinegar|spices?|salt|pepper|honey|syrup|jam|peanut butter|tortillas?|buns|cream|avocados?|mushrooms?|squash|zucchini|cucumbers?|ketchup|mustard|mayo)\b/i],
]
export function categorize(name) {
  return RULES.find(([, re]) => re.test(name || ''))?.[0] || 'Other'
}

export const STORE_SUGGESTIONS = ['Costco', 'Walmart', 'Target', 'Safeway', 'Fred Meyer', 'Home Depot', "Lowe's", 'Petco', 'Amazon']

// The list (item names) joined with their extras
export function shoppingItems(names, meta) {
  const byName = new Map((meta || []).map(m => [String(m.item || '').toLowerCase(), m]))
  return names.map(name => {
    const m = byName.get(name.toLowerCase()) || {}
    return { name, ...m, item: name, category: m.category || categorize(name), purchased: /^yes$/i.test(m.purchased || '') }
  })
}

// Bought in the last few weeks and not on the list now — for quick re-adding
export function recentlyBought(names, meta, now = new Date()) {
  const on = new Set(names.map(n => n.toLowerCase()))
  return (meta || [])
    .filter(m => m.purchasedAt && !on.has(String(m.item).toLowerCase()) && now - new Date(m.purchasedAt) < 30 * 864e5)
    .sort((a, b) => new Date(b.purchasedAt) - new Date(a.purchasedAt))
    .slice(0, 12)
}

// ── From a recipe: one line per ingredient, with an amount when there is one ──
const UNITS = '(cups?|c|tablespoons?|tbsp|teaspoons?|tsp|pounds?|lbs?|lb|ounces?|oz|cans?|cloves?|packages?|pkgs?|bunch(?:es)?|heads?|jars?|bottles?|sticks?|slices?|pints?|quarts?|gallons?|g|kg|ml|l)'
const FRAC = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125 }
function parseAmount(line) {
  const s = line.replace(/^[-•*\s]+/, '')
  const m = s.match(new RegExp(`^((?:\\d+\\s*)?(?:\\d+/\\d+|[½⅓⅔¼¾⅛])|\\d+(?:\\.\\d+)?)\\s*${UNITS}?\\b\\.?\\s*`, 'i'))
  if (!m) return { qty: null, unit: '', rest: s }
  let q = 0
  for (const part of m[1].trim().split(/\s+/)) {
    if (FRAC[part.slice(-1)] && part.length > 1) q += parseFloat(part) + FRAC[part.slice(-1)]
    else if (FRAC[part]) q += FRAC[part]
    else if (part.includes('/')) { const [a, b] = part.split('/'); q += +a / +b }
    else q += parseFloat(part)
  }
  const unit = (m[2] || '').toLowerCase().replace(/s$/, '').replace(/^lbs?$/, 'lb').replace(/^pound$/, 'lb').replace(/^tablespoon$/, 'tbsp').replace(/^teaspoon$/, 'tsp').replace(/^ounce$/, 'oz').replace(/^c$/, 'cup')
  return { qty: q, unit, rest: s.slice(m[0].length) }
}
const fmtQty = (q, unit) => {
  const r = Math.round(q * 100) / 100
  const nice = { 0.25: '¼', 0.5: '½', 0.75: '¾', 0.33: '⅓', 0.67: '⅔' }
  const whole = Math.floor(r), frac = Math.round((r - whole) * 100) / 100
  const n = frac && nice[frac] ? `${whole || ''}${nice[frac]}` : String(r)
  return unit ? `${n} ${unit}${r > 1 && !/s$/.test(unit) && !['oz', 'lb', 'tbsp', 'tsp', 'g', 'kg', 'ml', 'l'].includes(unit) ? 's' : ''}` : n
}

// Ingredient candidates from some recipes, combined: the same ingredient
// with the same kind of unit adds up ("1 cup" + "2 cups" = "3 cups");
// different units are listed side by side ("1 lb + 2 cups").
export function ingredientsFrom(recipes) {
  const byName = new Map()
  for (const r of recipes) {
    for (const line of ingredientLines(recipeText(r))) {
      const { qty, unit, rest } = parseAmount(line)
      const vocab = [...ingredientsInLine(line)]
      const name = vocab[0] || rest.replace(/,.*$/, '').replace(/\(.*?\)/g, '').trim()
      if (!name) continue
      const key = name.toLowerCase()
      const e = byName.get(key) || { name, amounts: {}, from: new Set(), lines: [] }
      if (qty != null) e.amounts[unit] = (e.amounts[unit] || 0) + qty
      e.from.add(r.name); e.lines.push(line.replace(/^[-•*\s]+/, ''))
      byName.set(key, e)
    }
  }
  return [...byName.values()].map(e => ({
    name: e.name,
    qty: Object.entries(e.amounts).map(([u, q]) => fmtQty(q, u)).join(' + '),
    from: [...e.from].join(', '),
    lines: e.lines,
  }))
}
