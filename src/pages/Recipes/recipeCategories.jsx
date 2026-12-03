import Icon from '../../components/Icon/Icon'
import breakfastIcon from '../../assets/recipe-icons/breakfast.png'
import dinnerIcon    from '../../assets/recipe-icons/dinner.png'
import soupIcon      from '../../assets/recipe-icons/soup.png'
import sideIcon      from '../../assets/recipe-icons/side.png'
import snackIcon     from '../../assets/recipe-icons/snack.png'
import dessertIcon   from '../../assets/recipe-icons/dessert.png'
import drinksIcon    from '../../assets/recipe-icons/drinks.png'
import saucesIcon    from '../../assets/recipe-icons/sauces.svg'

// ── Recipe categories (shared by the Recipes tab and At a Glance's dinner card) ──
// Category icons are Microsoft's Fluent Emoji 3D set (MIT licensed,
// github.com/microsoft/fluentui-emoji).
const img = (src) => <img className="rc-icon" src={src} alt="" />
const outlineIcon = <Icon name="utensils" className="rc-icon" />

// Categories = the role a recipe plays in a meal (one each). `aliases` are
// the sheet's own or older names ("Dinner", "Appetizer", "Baking"…) — they
// file under the category automatically. `short` is the chip label on
// phones, so every category fits on screen without scrolling sideways.
export const TYPES = [
  { value: 'Main Dish',           short: 'Mains',     icon: img(dinnerIcon),    aliases: ['dinner', 'lunch', 'main', 'entree', 'entrée'] },
  { value: 'Soup',                short: 'Soup',      icon: img(soupIcon),      aliases: ['soups', 'stew', 'stews', 'chili'] },
  { value: 'Side Dish',           short: 'Sides',     icon: img(sideIcon),      aliases: ['side', 'sides'] },
  { value: 'Breakfast',           short: 'Breakfast', icon: img(breakfastIcon), aliases: ['brunch'] },
  { value: 'Snacks & Appetizers', short: 'Snacks',    icon: img(snackIcon),     aliases: ['snack', 'snacks', 'appetizer', 'appetizers'] },
  { value: 'Baking & Desserts',   short: 'Baking',    icon: img(dessertIcon),   aliases: ['baking', 'bread', 'breads', 'bakery', 'dessert', 'desserts'] },
  { value: 'Drinks',              short: 'Drinks',    icon: img(drinksIcon),    aliases: ['drink', 'beverage', 'beverages'] },
  { value: 'Sauces',              short: 'Sauces',    icon: img(saucesIcon),    aliases: ['sauce', 'dressing', 'dressings', 'condiment', 'condiments'] },
]

// Canonical category name for whatever is in the sheet cell; an unknown
// value is kept as-is (trimmed) so it still shows rather than vanishing.
export function categoryOf(raw) {
  const v = String(raw || '').trim()
  const lc = v.toLowerCase()
  const t = TYPES.find(t => t.value.toLowerCase() === lc || t.aliases.includes(lc))
  return t ? t.value : v
}

// What Recipe Roulette spins from when no category is picked
export const DINNER_TYPES = ['Main Dish', 'Soup']

export const typeIcon = (category) =>
  TYPES.find(t => t.value === categoryOf(category))?.icon || outlineIcon
