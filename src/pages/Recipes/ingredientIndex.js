// ── Ingredient index for the recipe ingredient filter ──────────────────
// Every recipe gets a set of clean ingredient names, built from:
//   • its Main Ingredient column ("Chicken, Pasta"), and
//   • every line of its INGREDIENTS section ("8 tablespoons (1 stick)
//     unsalted butter, cubed" → Butter)
// Recipe lines are free text, so names come from the vocabulary below
// rather than guessing at nouns. Longer phrases are matched first and
// "used up", so "chicken broth" is Chicken broth (not Chicken),
// "peanut butter" isn't Butter, and "spaghetti squash" isn't Pasta.
// Salt, pepper and water are left out on purpose — nearly every recipe has
// them, so filtering by them helps nobody.
//
// To add an ingredient: add a [Display name, [phrases…]] row. Phrases are
// lowercase; a trailing s/es plural is matched automatically.

const VOCAB = [
  // Proteins
  ['Chicken broth', ['chicken broth', 'chicken stock']],
  ['Beef broth', ['beef broth', 'beef stock']],
  ['Chicken', ['chicken', 'chicken breast', 'chicken thigh', 'cutlet']],
  ['Beef', ['beef', 'ground beef', 'steak', 'strip steak', 'tri-tip']],
  ['Pork', ['pork']],
  ['Bacon', ['bacon']],
  ['Sausage', ['sausage', 'sausage link']],
  ['Ham', ['ham']],
  ['Turkey', ['turkey']],
  ['Shrimp', ['shrimp', 'prawn']],
  ['Salmon', ['salmon']],
  ['Tuna', ['tuna']],
  ['Fish', ['fish', 'cod', 'tilapia']],
  ['Tofu', ['tofu']],
  ['Eggs', ['egg', 'egg white', 'egg yolk', 'beaten egg']],
  // Dairy
  ['Peanut butter', ['peanut butter']],
  ['Buttermilk', ['buttermilk']],
  ['Butter', ['butter']],
  ['Sweetened condensed milk', ['sweetened condensed milk', 'condensed milk']],
  ['Half and half', ['half and half', 'half-and-half']],
  ['Ice cream', ['ice cream']],
  ['Cream cheese', ['cream cheese']],
  ['Sour cream', ['sour cream']],
  ['Heavy cream', ['heavy cream', 'heavy whipping cream', 'whipping cream', 'cream']],
  ['Milk', ['milk', 'whole milk', 'dry milk']],
  ['Parmesan', ['parmesan', 'parmigiano']],
  ['Mozzarella', ['mozzarella']],
  ['Cheddar', ['cheddar', 'mexican blend']],
  ['Mascarpone', ['mascarpone']],
  ['Crème fraîche', ['crème fraîche', 'creme fraiche']],
  ['Yogurt', ['yogurt']],
  ['Cheese', ['cheese']],
  // Produce & herbs
  ['Green onions', ['green onion', 'scallion']],
  ['Onion', ['onion', 'yellow onion', 'red onion', 'white onion', 'minced onion']],
  ['Shallots', ['shallot']],
  ['Garlic powder', ['garlic powder', 'garlic granules']],
  ['Garlic', ['garlic', 'garlic clove']],
  ['Sun-dried tomatoes', ['sun-dried tomato', 'sun dried tomato']],
  ['Tomato paste', ['tomato paste']],
  ['Tomatoes', ['tomato', 'roma tomato', 'crushed tomato', 'diced tomato', 'san marzano']],
  ['Spaghetti squash', ['spaghetti squash']],
  ['Squash', ['squash', 'butternut', 'zucchini']],
  ['Potatoes', ['potato', 'russet', 'yukon gold']],
  ['Sweet potatoes', ['sweet potato']],
  ['Carrots', ['carrot']],
  ['Celery', ['celery']],
  ['Broccoli', ['broccoli']],
  ['Cabbage', ['cabbage']],
  ['Spinach', ['spinach']],
  ['Lettuce', ['lettuce', 'romaine']],
  ['Peas', ['pea', 'frozen pea']],
  ['Corn', ['corn']],
  ['Black beans', ['black bean']],
  ['Beans', ['bean', 'pinto bean', 'kidney bean']],
  ['Bell pepper', ['bell pepper']],
  ['Jalapeño', ['jalapeño', 'jalapeno']],
  ['Green chiles', ['green chile', 'green chili']],
  ['Red pepper flakes', ['red pepper flake', 'chili flake']],
  ['Mushrooms', ['mushroom']],
  ['Avocado', ['avocado']],
  ['Lemon', ['lemon', 'lemon juice', 'lemon zest']],
  ['Lime', ['lime', 'lime juice']],
  ['Orange', ['orange', 'orange juice']],
  ['Apples', ['apple', 'granny smith', 'fuji']],
  ['Bananas', ['banana']],
  ['Berries', ['berry', 'berries', 'strawberry', 'blueberry', 'raspberry']],
  ['Basil', ['basil']],
  ['Parsley', ['parsley']],
  ['Cilantro', ['cilantro']],
  ['Rosemary', ['rosemary']],
  ['Thyme', ['thyme']],
  ['Oregano', ['oregano']],
  ['Bay leaf', ['bay leaf', 'bay leaves']],
  ['Olives', ['olive', 'kalamata']],
  ['Capers', ['caper']],
  ['Pickles', ['pickle', 'gherkin', 'pickle relish']],
  // Grains, breads & baking
  ['Bread flour', ['bread flour']],
  ['Rye flour', ['rye flour']],
  ['Whole wheat flour', ['whole wheat flour']],
  ['Flour', ['flour', 'all-purpose flour']],
  ['Cornstarch', ['cornstarch', 'corn starch']],
  ['Cornmeal', ['cornmeal']],
  ['Brown sugar', ['brown sugar']],
  ['Powdered sugar', ['powdered sugar']],
  ['Sugar', ['sugar', 'granulated sugar']],
  ['Honey', ['honey']],
  ['Maple syrup', ['maple syrup']],
  ['Yeast', ['yeast']],
  ['Baking soda', ['baking soda']],
  ['Baking powder', ['baking powder']],
  ['Oats', ['oat', 'oats']],
  ['Rice', ['rice']],
  ['Gnocchi', ['gnocchi']],
  ['Egg noodles', ['egg noodle']],
  ['Udon', ['udon']],
  ['Noodles', ['noodle']],
  ['Pasta', ['pasta', 'cavatappi', 'penne', 'fettuccine', 'spaghetti', 'macaroni', 'rotini']],
  ['Panko', ['panko', 'breadcrumb', 'bread crumb']],
  ['Tortilla chips', ['tortilla chip']],
  ['Tortillas', ['tortilla']],
  ['Biscuits', ['biscuit']],
  ['Crepes', ['crepe']],
  ['Bread', ['bread', 'baguette', 'bun', 'loaf']],
  ['Chocolate', ['chocolate', 'chocolate chip']],
  ['Butterscotch', ['butterscotch']],
  ['Caramel', ['caramel']],
  ['Vanilla', ['vanilla', 'vanilla extract', 'vanilla bean']],
  ['Cinnamon', ['cinnamon']],
  // Sauces, oils & condiments
  ['Olive oil', ['olive oil', 'extra-virgin olive oil']],
  ['Sesame oil', ['sesame oil']],
  ['Soy sauce', ['soy sauce']],
  ['Oyster sauce', ['oyster sauce']],
  ['Fish sauce', ['fish sauce']],
  ['Enchilada sauce', ['enchilada sauce']],
  ['Chili crisp', ['chili crisp']],
  ['Hot sauce', ['hot sauce', 'sriracha']],
  ['Miso', ['miso']],
  ['Mirin', ['mirin']],
  ['Balsamic', ['balsamic']],
  ['Vinegar', ['vinegar', 'rice vinegar', 'apple cider vinegar', 'white wine vinegar']],
  ['Mustard', ['mustard', 'dijon']],
  ['Mayonnaise', ['mayonnaise', 'mayo']],
  ['Ketchup', ['ketchup']],
  ['Salsa', ['salsa']],
  ['White wine', ['white wine', 'sauvignon blanc']],
  ['Club soda', ['club soda', 'soda water']],
  ['Smoked paprika', ['smoked paprika']],
  ['Paprika', ['paprika']],
  ['Cumin', ['cumin']],
  ['Chili powder', ['chili powder']],
  ['Onion powder', ['onion powder']],
]

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Every phrase, longest first, so the longest match on a line wins
const MATCHERS = VOCAB
  .flatMap(([name, phrases]) => phrases.map(p => ({
    name,
    len: p.length,
    re: new RegExp(`(^|[^a-zà-ÿ])${escapeRe(p)}(?:e?s)?(?![a-zà-ÿ])`, 'gi'),
  })))
  .sort((a, b) => b.len - a.len)

// Clean ingredient names found in one free-text line
export function ingredientsInLine(line) {
  let text = String(line || '').toLowerCase()
    .replace(/\([^)]*\)/g, ' ')   // "(or 1½ cups shredded chicken…)" — asides add noise
    .replace(/^[-•*\s]+/, '')
  const found = new Set()
  for (const m of MATCHERS) {
    m.re.lastIndex = 0
    if (m.re.test(text)) {
      found.add(m.name)
      m.re.lastIndex = 0
      text = text.replace(m.re, (all, lead) => lead + ' '.repeat(all.length - lead.length)) // used up
    }
  }
  return found
}

// The INGREDIENTS section of a recipe's text (lines until the next
// heading), or nothing for a link or a recipe without that section
export function ingredientLines(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim())
  const start = lines.findIndex(l => /^ingredients:?$/i.test(l))
  if (start === -1) return []
  const out = []
  for (const l of lines.slice(start + 1)) {
    if (/^[A-Z][A-Z &/()-]{2,30}$/.test(l) || /^[^.]{1,40}:$/.test(l)) break // next heading
    if (l) out.push(l)
  }
  return out
}

const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Set of display names for a recipe: Main Ingredient column values (as
// written, merged case-insensitively with the vocabulary) + everything
// matched in its ingredient lines
export function recipeIngredients(recipe, recipeText) {
  const names = new Set()
  String(recipe.ingredient || '').split(',').map(s => s.trim()).filter(Boolean).forEach(v => {
    const vocab = ingredientsInLine(v)
    if (vocab.size) vocab.forEach(n => names.add(n))
    else names.add(titleCase(v))
  })
  ingredientLines(recipeText).forEach(l => ingredientsInLine(l).forEach(n => names.add(n)))
  return names
}
