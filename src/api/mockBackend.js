// ── Local-only mock backend (VITE_SKIP_AUTH dev mode) ────────────────
// Stands in for every Google Apps Script endpoint the app normally talks
// to (chores, bulletin, movies/books, wishlists, recipes, grocery,
// and the calendar's "upcoming" feed), so
// layout/framework work can happen fully offline with data that looks
// real instead of empty panels. Everything below lives in memory only —
// it resets on every page reload and never touches a real spreadsheet,
// calendar, or network. Wired in from apiFetch() in scripts.js, which is
// the only caller; nothing else should import this directly.

import { applyHousehold } from '../family/household'
import { SAMPLE_HOUSEHOLD } from '../test/sampleHousehold'
import { dateParts } from '../utils/calendar'
import { PACKING_STARTER, KIDS } from '../utils/wrestling'
import { tripSet } from '../utils/packing'
import { ADVENTURE_STARTERS } from '../utils/adventures'

// The invented household, before anything below reads it
applyHousehold(SAMPLE_HOUSEHOLD)

function daysFromToday(offset) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return dateParts(d)
}

function shortDate(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
}

function hoursAgo(h) {
  const d = new Date()
  d.setHours(d.getHours() - h)
  return d.toISOString()
}

function nextIdFor(store, key = 'id') {
  return store.reduce((max, item) => Math.max(max, item[key] || 0), 0) + 1
}

// ── Seed data ──────────────────────────────────────────────────────

let choresStore = [
  { id: 1, name: 'Take out recycling',       who: '',     frequency: 'Weekly',   dueDate: daysFromToday(0),  done: false, notes: '', completedAt: '' },
  { id: 2, name: 'Vacuum living room',       who: '',     frequency: '',         dueDate: daysFromToday(2),  done: false, notes: '', completedAt: '' },
  { id: 3, name: 'Clean fish tank',          who: 'dad',  frequency: 'Monthly',  dueDate: daysFromToday(5),  done: false, notes: 'Filter needs replacing too', completedAt: '' },
  { id: 4, name: 'Feed the cat',             who: 'ava', frequency: 'Daily',    dueDate: daysFromToday(0),  done: true,  notes: '', completedAt: hoursAgo(2) },
  { id: 5, name: 'Clean room',               who: 'ava', frequency: '',         dueDate: daysFromToday(-1), done: false, notes: '', completedAt: '' },
  { id: 6, name: 'Homework check-in',        who: 'ava', frequency: 'Weekdays', dueDate: daysFromToday(1),  done: false, notes: '', completedAt: '' },
  { id: 7, name: 'Unload dishwasher',        who: 'mia', frequency: 'Daily',    dueDate: daysFromToday(0),  done: true,  notes: '', completedAt: hoursAgo(5) },
  { id: 8, name: 'Practice piano',           who: 'mia', frequency: '',         dueDate: daysFromToday(3),  done: false, notes: '30 minutes', completedAt: '' },
  { id: 9, name: 'Pack backpack for school', who: 'mia', frequency: 'Weekdays', dueDate: daysFromToday(0),  done: false, notes: '', completedAt: '' },
  // Shared chore — "Ava & Mia" in Who shows on both kids' To Do lists
  { id: 10, name: 'Tidy the playroom',       who: 'Ava & Mia', frequency: '', dueDate: daysFromToday(2),  done: false, notes: '', completedAt: '' },
  // Someday projects, a seasonal job, and finished ones the scene can show
  { id: 11, name: 'Remove the old stumps',   who: 'dad', frequency: '', dueDate: '', done: false, notes: 'Rent a grinder', completedAt: '', category: 'Yardwork' },
  { id: 12, name: 'Paint the hall cabinets', who: '',    frequency: '', dueDate: '', done: false, notes: '', completedAt: '', category: 'Home improvement', subtasks: '[x] Buy paint|[ ] Sand doors|[ ] Two coats' },
  { id: 13, name: 'Winterize the RV and boat', who: 'dad', frequency: '', dueDate: '', done: false, notes: '', completedAt: '', category: 'Seasonal maintenance', season: 'Fall' },
  { id: 14, name: 'Put up the outdoor Christmas lights', who: 'dad', frequency: '', dueDate: '', done: true, notes: '', completedAt: hoursAgo(30), category: 'Decorating' },
  { id: 15, name: 'Mow and edge the lawn',   who: '', frequency: 'Weekly', dueDate: '', done: true, notes: '', completedAt: hoursAgo(20), category: 'Yardwork' },
]

// kind / pinned / expires / dismissed: the Bulletin tab's E–H columns
let bulletinStore = [
  { row: 4, text: 'Car pool swap — I have pickup Thursday',                who: 'Dad', date: shortDate(0), kind: 'Note' },
  { row: 3, text: 'Grandma is visiting this weekend 🎉',                    who: 'Mom', date: shortDate(-3), kind: 'Announcement', pinned: 'Yes' },
  { row: 2, text: "Don't forget the permission slip for the field trip",   who: 'Dad', date: shortDate(-1), kind: 'Note', expires: daysFromToday(3) },
  { row: 1, text: 'Mia aced her spelling test!',                           who: 'Mom', date: shortDate(2), kind: 'Something Good' },
]

let moviesStore = [
  { id: 1, title: 'Spirited Away', type: 'Movie', status: '' },
  { id: 2, title: 'Ted Lasso',     type: 'Show',  status: '' },
  { id: 3, title: 'The Bear',      type: 'Show',  status: '' },
]

let booksStore = [
  { id: 1, title: 'Atomic Habits', author: 'James Clear',  category: '' },
  { id: 2, title: 'Percy Jackson', author: 'Rick Riordan', category: '' },
]

// One list per person, keyed by the same type the app sends
const wishlistStores = {
  ava_wishlist: [
    { id: 1, text: 'Nintendo Switch game — Mario Kart' },
    { id: 2, text: 'New soccer cleats' },
  ],
  mia_wishlist: [
    { id: 1, text: 'Lego space set' },
    { id: 2, text: 'Art supplies' },
  ],
  mom_wishlist: [
    { id: 1, text: 'Cozy reading blanket' },
  ],
  dad_wishlist: [],
}

// Ids start at 2 to match the real sheet, where row 1 is the header row.
// Same fields as the MealIdeas columns (see MEAL_FIELDS in the GAS script).
// Category values are the sheet's own ("Appetizer", "Baking", "Drink"…) so
// the app's category aliases get exercised; the last two rows are the old
// 4-column shape (plain recipe text / a URL) to keep those paths tested.
let mealIdeasStore = [
  { id: 2, name: 'Cacio e Pepe Udon', category: 'Main Dish', ingredient: 'Noodles, Cheese',
    description: 'Chewy udon in a peppery butter and parmesan sauce, ready in 10 minutes.',
    time: 15, method: 'Stovetop', effort: 'Quick Fix', mealPrep: 'No', status: 'Untested',
    servings: 4, kidPick: '', contains: 'Dairy, Gluten, Soy',
    recipe: `INGREDIENTS
• 4 portions frozen udon noodles
• 8 tablespoons (1 stick) unsalted butter, cubed
• 1 tablespoon freshly ground black pepper
• 1⅓ cups shredded parmesan

STEPS
1. Cook udon and save the water: Cook the udon 1 minute. Reserve 1½ cups of the cooking water.
2. Toast the pepper in butter: Melt 2 tablespoons of butter and toast the pepper 30-60 seconds.
3. Toss noodles in sauce: Add the noodles, remaining butter and ½ cup water; toss 2 minutes.
4. Add parmesan off heat and serve: Add the parmesan a handful at a time, tossing until creamy.

NOTES
The pasta water is what makes the sauce creamy instead of greasy. Not yet tested.` },
  { id: 3, name: 'Hearty Crockpot Chicken Tortilla Soup', category: 'Soup', ingredient: 'Chicken, Beans, Corn',
    description: 'Thick, creamy, mild tortilla soup with cream cheese, topped with chips and cheese.',
    time: 420, method: 'Crockpot', effort: 'Dump-and-go', mealPrep: 'Yes', status: 'Favorite',
    servings: 4, kidPick: 'Yes', contains: 'Tomatoes, Black beans, Beans, Cilantro, Chicken, Dairy',
    recipe: `INGREDIENTS
• 1 pound boneless skinless chicken breasts
• ½ yellow onion, finely diced
• 15 oz can black beans, drained and rinsed
• 4 oz cream cheese, softened and cubed

STEPS
1. Load the crockpot: Add everything but the beans, corn and cream cheese. Cook on LOW 5-7 hours.
2. Shred the chicken: Shred with two forks and return it to the pot.
3. Add beans, corn, and cream cheese: Cook on HIGH 30 minutes until thick and creamy.

NOTES
TESTED and family approved.` },
  { id: 4, name: 'Brown Butter Parmesan Spaghetti Squash', category: 'Side Dish', ingredient: 'Squash, Cheese',
    description: 'Roasted spaghetti squash tossed in nutty brown butter, garlic, and parmesan.',
    time: 60, method: 'Oven', effort: 'Weeknight', mealPrep: 'Yes', status: 'Tested',
    servings: 4, kidPick: '', contains: 'Dairy',
    recipe: `INGREDIENTS
• 1 medium spaghetti squash, halved and seeded
• 3 tablespoons unsalted butter
• ⅓ cup shredded parmesan

STEPS
1. Roast the squash: Roast cut side down at 400°F for 35-45 minutes.
2. Brown the butter: Melt the butter until it smells nutty and turns golden.
3. Toss and finish: Toss the strands with the brown butter and parmesan.` },
  { id: 5, name: 'Full-Bodied Bruschetta', category: 'Appetizer', ingredient: 'Tomatoes, Bread',
    description: 'Chunky tomato bruschetta with an olive, caper, and sun-dried tomato tapenade base.',
    time: 35, method: 'No-Cook', effort: 'Weeknight', mealPrep: 'No', status: 'Tested',
    servings: 4, kidPick: '', contains: 'Tomatoes, Capers, Olives, Spicy, Soy, Gluten',
    recipe: `INGREDIENTS
• 4 Roma tomatoes, hand-diced and briefly drained
• 3 tablespoons sun-dried tomatoes

STEPS
1. Pulse the savory base: Pulse 4-7 times into a coarse mince.
2. Fold in the tomatoes and season: Gently fold in the tomatoes.` },
  { id: 6, name: 'Banana Bread', category: 'Baking', ingredient: 'Bananas, Flour',
    description: 'Moist brown sugar banana bread, two loaves.',
    time: 75, method: 'Oven', effort: 'Weekend Project', mealPrep: 'Yes', status: 'Tested',
    servings: 8, kidPick: 'Yes', contains: 'Dairy, Eggs, Gluten',
    recipe: `INGREDIENTS
• 3 large very ripe bananas, mashed
• 1½ cups all-purpose flour

STEPS
1. Mash the bananas: Mash thoroughly in a large bowl.
2. Bake: Bake at 350°F for 50-60 minutes.` },
  { id: 7, name: 'Blue Raspberry Italian Soda', category: 'Drink', ingredient: 'Soda',
    description: 'Blue raspberry syrup and club soda with a creamy half and half float.',
    time: 5, method: 'No-Cook', effort: 'Quick Fix', mealPrep: 'No', status: 'Tested',
    servings: 4, kidPick: 'Yes', contains: 'Dairy',
    recipe: `INGREDIENTS
• 48 fluid ounces club soda
• 16 pumps blue raspberry syrup

STEPS
1. Ice first: Fill 4 tall cups with ice.
2. Add syrup and soda: 4 pumps of syrup and 12 oz club soda per cup.` },
  { id: 8, name: 'Homemade Cowboy Butter', category: 'Sauce', ingredient: 'Butter',
    description: 'Garlicky lemon-Dijon herb butter sauce for steak, shrimp, potatoes, and bread.',
    time: 15, method: 'Stovetop', effort: 'Quick Fix', mealPrep: 'Yes', status: 'Untested',
    servings: 4, kidPick: '', contains: 'Dairy, Spicy',
    recipe: `INGREDIENTS
• 6 tablespoons unsalted butter
• 2 garlic cloves, finely minced

STEPS
1. Bloom the garlic: Melt the butter and cook the garlic 1-2 minutes.
2. Whisk in the flavors: Whisk in the lemon, Dijon and paprika.` },
  // Old Effort name — the app shows it as "Worth the Effort"
  { id: 11, name: 'Chicken Parma Rosa', category: 'Main Dish', ingredient: 'Chicken, Pasta, Cheese',
    description: 'Crispy panko chicken over creamy pink cavatappi, broiled with melted mozzarella.',
    time: 60, method: 'Stovetop', effort: 'Extravagant', mealPrep: 'No', status: 'Tested',
    servings: 4, kidPick: 'Yes', contains: 'Tomatoes, Chicken, Dairy, Eggs, Gluten',
    recipe: `INGREDIENTS
• 4 breaded chicken cutlets
• 12 oz cavatappi pasta

STEPS
1. Fry the chicken: Fry the cutlets 2-3 minutes per side until golden.
2. Assemble and broil: Top with sauce and mozzarella and broil 3-5 minutes.` },
  { id: 9, name: 'Apple Crisp (old format)', category: 'Dessert', ingredient: 'Apples',
    recipe: `Ingredients:
6 apples, sliced
1 cup oats

Steps:
1. Spread apples in a baking dish.
2. Sprinkle the topping over and bake at 350°F for 45 min.` },
  { id: 10, name: 'Sheet Pan Chicken Fajitas', category: 'Dinner', ingredient: 'Chicken',
    recipe: 'https://example.com/sheet-pan-fajitas' },
]
// Every field the sheet has (see MEAL_FIELDS in chores_gas_script.gs).
// mealId is assigned by the script, never written by the app.
const MEAL_KEYS = ['name', 'category', 'ingredient', 'description', 'time', 'method', 'effort',
  'mealPrep', 'status', 'servings', 'kidPick', 'contains', 'recipe']
// Like the script: every recipe gets a permanent Meal ID
let mealIdSeq = 100
const nextMealId = () => `M${(mealIdSeq++).toString(36).toUpperCase().padStart(5, '0')}`
mealIdeasStore.forEach(r => { r.mealId = nextMealId() })

// DinnerPlan tab: { 'yyyy-MM-dd': { name, recipeId } } — starts empty so
// tonight and the day after tomorrow have something planned
let dinnerPlanStore = {
  [daysFromToday(0)]: { name: 'Chili', recipeId: '', mealId: '' },
  [daysFromToday(2)]: { name: 'Hearty Crockpot Chicken Tortilla Soup', recipeId: 3, mealId: mealIdeasStore.find(r => r.id === 3)?.mealId || '' },
}
const isoDay = (start, k) => { const [y, m, d] = start.split('-').map(Number); const t = new Date(y, m - 1, d + k); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }

let groceryStore = ['Milk', 'Eggs', 'Bread', 'Bananas', 'Chicken breast', 'Coffee', 'Paper towels']

// Days from today to the next Saturday (0 when today is Saturday)
const SAT = (6 - new Date().getDay() + 7) % 7

// Calendar events, expressed as an offset in days from today so the whole
// window always looks freshly populated no matter when this runs.
const CAL_TEMPLATES = [
  { offset: 0,  summary: 'Garbage to street',                isAllDay: true  },
  { offset: 0,  summary: 'Ava - Dentist Appointment',        isAllDay: false, startTime: '3:30 PM',  endTime: '4:15 PM',  location: 'Family Dental' },
  { offset: 1,  summary: 'Mia - Soccer Practice',            isAllDay: false, startTime: '5:00 PM',  endTime: '6:00 PM',  location: 'Lincoln Park' },
  { offset: 2,  summary: 'Family Movie Night',                isAllDay: true  },
  // Name mid-title (no "Ava - " prefix) — still tagged Ava; an errand, so no sports medal
  { offset: 3,  summary: 'Pick up Ava from practice',         isAllDay: false, startTime: '5:00 PM',  endTime: '5:30 PM',  location: 'Central High School' },
  { offset: 4,  summary: 'Ava - Wrestling Meet',             isAllDay: false, startTime: '6:00 PM',  endTime: '8:30 PM',  location: 'Central High School' },
  { offset: 7,  summary: 'Mia - Piano Recital',               isAllDay: false, startTime: '4:00 PM',  endTime: '5:00 PM',  location: 'Community Center' },
  { offset: 9,  summary: 'Ava - Regional Qualifier',          isAllDay: false, startTime: '9:00 AM',  endTime: '2:00 PM',  location: 'Central High School' },
  { offset: 10, summary: "Dinner at Grandma's",                isAllDay: true  },
  { offset: 14, summary: 'Parent-Teacher Conferences',         isAllDay: true  },
  { offset: 21, summary: 'Mia - Basketball Tournament',       isAllDay: false, startTime: '10:00 AM', endTime: '4:00 PM',  location: 'Rec Center' },
  { offset: 35, summary: 'Family Trip to the Lake',            isAllDay: true  },
  { offset: 50, summary: 'Ava - Districts',                   isAllDay: false, startTime: '5:30 PM',  endTime: '8:00 PM',  location: 'Central High School' },
  // Wrestling season — Saturday tournaments (one spills into Sunday), a
  // weeknight dual, and a practice that shouldn't count as a tournament
  { offset: SAT,      summary: 'Wrestling Tournament',          isAllDay: false, startTime: '9:00 AM',  endTime: '4:00 PM',  location: 'Riverside High School' },
  { offset: SAT + 3,  summary: 'Ava - Wrestling Dual',         isAllDay: false, startTime: '6:00 PM',  endTime: '8:00 PM',  location: 'Hillview High School' },
  { offset: SAT + 5,  summary: 'Wrestling Practice',            isAllDay: false, startTime: '3:30 PM',  endTime: '5:30 PM',  location: 'Central High School' },
  { offset: SAT + 7,  summary: 'Mia - Wrestling Tournament',   isAllDay: false, startTime: '8:30 AM',  endTime: '3:00 PM',  location: 'Cedar High School, Alpine Village' },
  { offset: SAT + 8,  summary: 'Ava - Wrestling Invitational', isAllDay: true,  location: 'Lakeside High School' },
  { offset: SAT + 14, summary: 'Wrestling Tournament',          isAllDay: false, startTime: '9:00 AM',  endTime: '5:00 PM',  location: 'Meadowbrook High School' },
  { offset: SAT + 28, summary: 'Wrestling Tournament',          isAllDay: false, startTime: '9:00 AM',  endTime: '5:00 PM',  location: 'Eastfield High School' },
]

const calId = t => `ev-${t.offset}-${t.summary.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

// ── Hub tables (see HUB_TABLES in the GAS script) ──
// Row ids start at 2, like sheet rows under a header
const satTournament = CAL_TEMPLATES.find(t => t.offset === SAT && /tournament/i.test(t.summary))
const hubStores = {
  wrestling: [
    { id: 2, key: calId(satTournament), date: daysFromToday(SAT), title: satTournament.summary,
      kids: KIDS.join(','), weighIn: '07:30', depart: '', drive: '35', driver: 'Dad', snacks: 'Mom',
      notes: 'Stadium seats are in the garage', packedAva: 'Singlet|Headgear', packedMia: '' },
    { id: 3, key: 'ev-past-wrestling-tournament', date: daysFromToday(-14), title: 'Wrestling Tournament',
      kids: 'Ava', packedAva: '', packedMia: '', packedFamily: '' },
  ],
  // The kids' gear lists, plus a past trip's family list for "Copy last trip"
  wrestling_packing: [
    ...KIDS.flatMap(kid => PACKING_STARTER.map(item => ({ kid, item }))),
    ...tripSet('D').slice(0, 12).map(s => ({ kid: 'Family', event: 'ev-past-wrestling-tournament', section: s.section, item: s.item })),
    { kid: 'Family', event: 'ev-past-wrestling-tournament', section: 'Food', item: 'Bear bars' },
  ].map((r, i) => ({ id: i + 2, ...r })),
  // The first four are older rows: a Type but no Category or Description,
  // to show they still file under the right category
  adventures: ADVENTURE_STARTERS.map((a, i) => ({
    id: i + 2, been: i === 1 ? 'Yes' : '', notes: i === 0 ? 'Parking pass needed' : '', addedBy: i === 3 ? 'Mia' : i === 13 ? 'Mom' : '',
    drive: ['30', '20', '45', '', '50', '25', '15', '40', '35', '', '20', '10', '12', '25', '', '15'][i] ?? '', ...a,
    ...(i < 4 ? { kind: ['Hike', 'Hike', 'Snow', 'Paddle'][i], category: '', about: '' } : {}),
    // Who wants to go; the last three are ideas added lately (Orchard saved)
    interested: { 1: 'Mia;Dad', 4: 'Ava;Mia', 9: 'Mom;Dad;Ava;Mia', 13: 'Mom;Dad', 7: 'Ava' }[i] || '',
    ...(i >= 13 ? { added: daysFromToday(-3), saved: i === 13 ? 'Yes' : '' } : {}),
    // A few with the optional details filled in (cost, effort, dogs, hours)
    ...({
      0: { cost: 'Free', effort: 'Hard', dogs: 'Yes', minutes: '120' },
      2: { cost: '$$$', effort: 'Moderate', dogs: 'No', hours: 'Daily 9am-4pm' },
      4: { cost: '$', effort: 'Easy', dogs: 'No', hours: 'Daily 8am-8pm' },
      6: { cost: 'Free', effort: 'Easy', dogs: 'Yes' },
      10: { cost: '$', effort: 'Easy', dogs: 'No', hours: 'Fri-Sun 10-4' },
      11: { cost: '$', effort: 'Easy', dogs: 'No', hours: 'Tue-Sat 10-4' },
      12: { cost: 'Free', effort: 'Easy', dogs: 'Yes', minutes: '60' },
      13: { cost: '$', effort: 'Easy', dogs: 'Yes', hours: 'Wed-Sun 7-3', minutes: '45' },
    }[i] || {}),
  })),
  sunday_plans: [
    { id: 2, date: daysFromToday(-6), plan: 'Hilltop Gardens', note: 'Bring the camera' },
    { id: 3, date: daysFromToday(12), plan: 'Alpine Village', adventure: 'Alpine Village', time: '10:00 AM' },
  ],
  // Family votes: options and votes are |- and ;-separated text
  // Shopping details for items on the grocery list (by item name)
  shopping: [
    { id: 2, item: 'Paper towels', category: 'Household Essentials', qty: '2', note: '', store: 'Costco', purchased: '', purchasedAt: '', addedAt: daysFromToday(-2) },
    { id: 3, item: 'Dog food', category: 'Pets', qty: '', note: 'Large bag', store: '', purchased: 'Yes', purchasedAt: hoursAgo(6), addedAt: daysFromToday(-4) },
  ],
  // The Movies tab, as the app now uses it
  watch: [
    { id: 2, title: 'Spirited Away', type: 'Movie', status: 'Want to Watch', service: 'Max', runtime: '125', moods: 'Atmospheric,Adventure', audience: 'Whole family', flags: '' },
    { id: 3, title: 'Ted Lasso', type: 'Show', status: 'Finished', service: 'Apple TV+', rating: 'Loved It', moods: 'Funny,Comfort', audience: 'Adults' },
    { id: 4, title: 'The Bear', type: 'Show', status: 'Watching', service: 'Hulu', season: '2', episode: '4', group: 'Mom and Dad', runtime: '30', moods: 'Gripping,Clever', audience: 'Adults', flags: 'Language' },
    { id: 5, title: 'Wednesday', type: 'Show', status: 'Watching', service: 'Netflix', season: '1', episode: '6', group: 'Whole family', runtime: '50', moods: 'Atmospheric,Clever,Twisted', audience: 'Whole family' },
    { id: 6, title: 'Knives Out', type: 'Movie', status: 'Want to Watch', service: 'Prime Video', runtime: '130', moods: 'Clever,Twisted,Gripping', audience: 'Whole family', flags: 'Graphic violence' },
    { id: 7, title: 'Stranger Things', type: 'Show', status: 'Awaiting Release', service: 'Netflix', release: daysFromToday(40), notes: 'Final season' },
  ],
  activities: [
    { id: 2, name: 'Hot chocolate night', lastDone: daysFromToday(-3), favorite: 'Yes', rating: 'Loved It' },
  ],
  inbox: [
    { id: 2, title: 'Valley Classic schedule', kind: 'Text', received: hoursAgo(5), status: 'New',
      source: 'Valley Classic Wrestling Tournament\n' + new Date(Date.now() + satTournament.offset * 864e5).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '\nWeigh-ins 7:30 AM - 8:30 AM\nWrestling begins 10:00 AM\nLocation: Riverside High School Gym\nEntry fee $25\nBring: singlet, headgear, wrestling shoes, water bottle' },
  ],
  reference: [
    { id: 2, title: 'Dishwasher', category: 'Appliance', room: 'Kitchen', model: 'DW80R5060US', part: 'Water filter WD-1', details: 'Bosch, installed 2022. Run the cleaner cycle every 3 months.', maintenance: 'Every 3 months', warranty: '2027-06-01', updated: daysFromToday(-20) },
    { id: 3, title: 'Living room paint', category: 'Paint', room: 'Living room', details: 'Sherwin-Williams Agreeable Gray SW 7029, eggshell', updated: daysFromToday(-60) },
  ],
  polls: [
    { id: 2, question: 'Movie for Friday night?', kind: 'Movie', options: 'Paddington|The Goonies|Moana 2',
      votes: 'Ava=2;Mia=2', status: 'Open', createdBy: 'Mom', created: daysFromToday(-1), closes: daysFromToday(2) },
  ],
}
// The old grocery list's items, now Shopping rows marked On List
for (const name of groceryStore) {
  const row = hubStores.shopping.find(r => r.item.toLowerCase() === name.toLowerCase())
  if (row) row.onList = 'Yes'
  else hubStores.shopping.push({ id: hubStores.shopping.reduce((m, r) => Math.max(m, r.id), 1) + 1, item: name, onList: 'Yes', addedAt: daysFromToday(-1) })
}
const HUB_KEYS = { wrestling: 'key', sunday_plans: 'date', polls: 'key', shopping: 'item', activities: 'name' }

// ── Permanent record IDs, as the GAS script gives them (Phase 0.3) ─────
const CHANGED_MSG = 'This changed on another device — reload and try again'
let idSeq = 0
const newUid = prefix => prefix + String(++idSeq).padStart(5, '0')
function ensureIds() {
  choresStore.forEach(c => { c.uid ||= newUid('T') })
  bulletinStore.forEach(b => { b.uid ||= newUid('N') })
  Object.values(wishlistStores).forEach(list => list.forEach(i => { i.uid ||= newUid('W') }))
  Object.values(hubStores).forEach(rows => rows.forEach(r => { r.rowId ||= newUid('H') }))
}
// One record by its ID, or null — no ID, no record (same rule as
// rowForWrite in the script since Phase 0.4)
function recordFor(store, uid) {
  if (!uid) return null
  const hits = store.filter(r => r.uid === uid)
  return hits.length === 1 ? hits[0] : null
}

// Every failure as { error, code }, the way withErrorCode_ in the script
// labels it
function withErrorCode(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !data.error || data.code) return data
  const msg = String(data.error)
  return { ...data, code: data.authRequired ? 'auth' : msg === CHANGED_MSG ? 'changed' : /^Two rows in /.test(msg) ? 'conflict' : 'invalid' }
}
// Request IDs already answered: a repeated add returns the first answer
const answered = new Map()

// Same rules as hubWrite in the GAS script: only fields sent are written,
// and update/delete find the row by its Row ID only
function hubWrite(type, action, fields) {
  const store = hubStores[type]
  const nextId = () => store.reduce((m, r) => Math.max(m, r.id), 1) + 1
  const pick = src => Object.fromEntries(Object.entries(src).filter(([k]) => !['type', 'action', 'idx', 'expect', 'rows', 'field', 'member', 'on', 'rowId', 'rid', 'voter', 'choice'].includes(k)))
  const addRow = src => { const r = { id: nextId(), ...pick(src), rowId: newUid('H') }; store.push(r); return r.rowId }
  if (action === 'add') return { status: 'ok', rowId: addRow(fields) }
  if (action === 'add_many') return { status: 'ok', rowIds: JSON.parse(fields.rows || '[]').map(addRow) }
  if (action === 'upsert') {
    const key = HUB_KEYS[type]
    const rows = store.filter(r => r[key] === fields[key])
    if (rows.length > 1) return { error: `Two rows in ${type} are both "${fields[key]}" — remove one in the sheet, then try again` }
    if (rows[0]) { Object.assign(rows[0], pick(fields)); return { status: 'ok', rowId: rows[0].rowId } }
    return { status: 'ok', rowId: addRow(fields) }
  }
  if (action === 'update' || action === 'delete' || action === 'toggle_member' || action === 'vote') {
    const hits = fields.rowId ? store.filter(r => r.rowId === fields.rowId) : []
    const row = hits.length === 1 ? hits[0] : null
    if (!row) return { error: CHANGED_MSG }
    if (action === 'vote') {
      const voter = String(fields.voter || '').trim()
      const choice = String(fields.choice ?? '').trim()
      if (!voter || /[=;]/.test(voter) || (choice !== '' && !/^\d+$/.test(choice))) return { error: 'vote needs a voter and a choice' }
      const votes = {}
      String(row.votes || '').split(';').forEach(x => { const kv = x.split('='); if (kv.length === 2 && kv[0].trim() && kv[1].trim() !== '') votes[kv[0].trim()] = parseInt(kv[1], 10) })
      if (choice === '') delete votes[voter]; else votes[voter] = parseInt(choice, 10)
      row.votes = Object.entries(votes).map(([n, v]) => n + '=' + v).join(';')
      return { status: 'ok', value: row.votes }
    }
    if (action === 'update') Object.assign(row, pick(fields))
    else if (action === 'toggle_member') {
      const names = String(row[fields.field] || '').split(';').map(s => s.trim()).filter(n => n && n !== fields.member)
      row[fields.field] = (fields.on === 'true' ? [...names, fields.member] : names).join(';')
    } else {
      // Rows below a deleted one move up, like a sheet
      hubStores[type] = store.filter(r => r !== row).map(r => r.id > row.id ? { ...r, id: r.id - 1 } : r)
    }
    return { status: 'ok' }
  }
  return { error: 'unknown action: ' + action }
}

const addedEvents = [] // events added during this visit
const clockTime = t => {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

function buildUpcoming(numDays) {
  const days = []
  for (let i = 0; i < numDays; i++) {
    const events = CAL_TEMPLATES.filter(t => t.offset === i).map(t => ({
      id:        calId(t),
      summary:   t.summary,
      location:  t.location || '',
      startTime: t.startTime || null,
      endTime:   t.endTime || null,
      isAllDay:  t.isAllDay,
    }))
    days.push({ date: daysFromToday(i), events: [...events, ...addedEvents.filter(e => e.date === daysFromToday(i))] })
  }
  return days
}

// ── GET router ───────────────────────────────────────────────────────
function handleGet(base, params) {
  const type = params.get('type') || ''
  ensureIds()

  if (base === 'mock://chores') {
    if (type === 'household')     return SAMPLE_HOUSEHOLD
    if (type === 'chores')        return [...choresStore]
    if (type === 'bulletin')      return bulletinStore.map(b => ({ ...b }))
    if (type === 'movies')        return [...moviesStore]
    if (type === 'books')         return [...booksStore]
    if (wishlistStores[type]) return [...wishlistStores[type]]
    if (type === 'mealideas')     return [...mealIdeasStore]
    if (type === 'dinner') {
      const start = params.get('start')
      if (start) {
        const days = Math.min(Math.max(Number(params.get('days')) || 7, 1), 31)
        return Array.from({ length: days }, (_, k) => isoDay(start, k)).map(d => dinnerPlanStore[d] ? { date: d, ...dinnerPlanStore[d] } : { date: d })
      }
      const date = params.get('date') || daysFromToday(0)
      return dinnerPlanStore[date] ? { date, ...dinnerPlanStore[date] } : { date }
    }
    if (type === 'upcoming')      return buildUpcoming(parseInt(params.get('days') || '31', 10))
    // The grocery list: Shopping rows marked On List (as in the GAS script)
    if (type === 'grocery')       return hubStores.shopping.filter(r => /^yes$/i.test(r.onList || '')).map(r => r.item)
    if (hubStores[type])          return hubStores[type].map(r => ({ ...r }))
    return { error: 'unknown mock type: ' + type }
  }

  return { error: 'unknown mock endpoint: ' + base }
}

// ── POST router ──────────────────────────────────────────────────────
function handlePost(base, fields) {
  ensureIds()
  const rid = fields.rid
  if (rid && answered.has(rid)) return answered.get(rid)
  const out = postWrite(base, fields)
  if (rid && !out.error) answered.set(rid, out)
  return out
}

function postWrite(base, fields) {
  const type   = fields.type   || ''
  const action = fields.action || ''

  if (base === 'mock://chores') {
    if (type === 'calendar_event' && action === 'add') {
      addedEvents.push({ date: fields.date, id: `added-${addedEvents.length + 1}`, summary: fields.title, location: '', startTime: clockTime(fields.start), endTime: clockTime(fields.end), isAllDay: !fields.start })
      return { status: 'ok' }
    }
    if (type === 'grocery') {
      const item = String(fields.item || '').trim()
      if (!item) return { error: 'item needed' }
      const row = hubStores.shopping.find(r => String(r.item).toLowerCase() === item.toLowerCase())
      if (action === 'add') return hubWrite('shopping', 'upsert', { item: row ? row.item : item, onList: 'Yes', purchased: '', addedAt: new Date().toISOString() })
      if (action === 'delete') return row ? hubWrite('shopping', 'upsert', { item: row.item, onList: '' }) : { status: 'ok' }
      return { error: 'unknown grocery action: ' + action }
    }
    if (hubStores[type]) return hubWrite(type, action, fields)

    if (type === 'chores') {
      if (action === 'add') {
        choresStore.push({
          id: nextIdFor(choresStore), name: fields.name || '', who: fields.who || '',
          frequency: fields.frequency || '', dueDate: fields.dueDate || '',
          done: false, notes: fields.notes || '', completedAt: '',
          category: fields.category || '', season: fields.season || '', subtasks: fields.subtasks || '', scene: fields.scene || '',
          uid: newUid('T'),
        })
        return { status: 'ok', uid: choresStore[choresStore.length - 1].uid }
      }
      const chore = () => recordFor(choresStore, fields.uid)
      if (action === 'update') {
        const c = chore()
        if (!c) return { error: CHANGED_MSG }
        {
          c.name      = fields.name ?? c.name
          c.who       = fields.who ?? c.who
          c.frequency = fields.frequency ?? c.frequency
          c.dueDate   = fields.dueDate ?? c.dueDate
          c.notes     = fields.notes ?? c.notes
          for (const k of ['category', 'season', 'subtasks', 'scene']) if (fields[k] !== undefined) c[k] = fields[k]
        }
        return { status: 'ok' }
      }
      if (action === 'toggle') {
        const c = chore()
        if (!c) return { error: CHANGED_MSG }
        {
          c.done = fields.done === 'true'
          c.completedAt = c.done ? new Date().toISOString() : ''
        }
        return { status: 'ok' }
      }
      if (action === 'delete') {
        const c = chore()
        if (!c) return { error: CHANGED_MSG }
        // Rows below move up, like a sheet
        choresStore = choresStore.filter(x => x !== c).map(x => x.id > c.id ? { ...x, id: x.id - 1 } : x)
        return { status: 'ok' }
      }
    }

    if (type === 'bulletin') {
      if (action === 'add') {
        bulletinStore.unshift({
          row: nextIdFor(bulletinStore, 'row'),
          text: fields.text || '', who: fields.who || 'Someone',
          date: fields.date || shortDate(0),
          kind: fields.kind || 'Note', pinned: fields.pinned || '', expires: fields.expires || '',
          uid: newUid('N'),
        })
        return { status: 'ok', uid: bulletinStore[0].uid }
      }
      const note = () => recordFor(bulletinStore, fields.uid)
      if (action === 'update' || action === 'dismiss') {
        const b = note()
        if (!b) return { error: CHANGED_MSG }
        if (action === 'dismiss') b.dismissed = 'Yes'
        else for (const k of ['text', 'who', 'kind', 'pinned', 'expires']) if (fields[k] !== undefined) b[k] = fields[k]
        return { status: 'ok' }
      }
      if (action === 'delete') {
        const b = note()
        if (!b) return { error: CHANGED_MSG }
        bulletinStore = bulletinStore.filter(x => x !== b)
        return { status: 'ok' }
      }
    }

    if (type === 'movies') {
      if (action === 'add') {
        moviesStore.push({ id: nextIdFor(moviesStore), title: fields.title || '', type: fields.mediaType || 'Movie', status: '' })
        return { status: 'ok' }
      }
      if (action === 'delete') {
        moviesStore = moviesStore.filter(m => m.id !== Number(fields.idx))
        return { status: 'ok' }
      }
    }

    if (type === 'books') {
      if (action === 'add') {
        booksStore.push({ id: nextIdFor(booksStore), title: fields.title || '', author: fields.author || '', category: '' })
        return { status: 'ok' }
      }
      if (action === 'delete') {
        booksStore = booksStore.filter(b => b.id !== Number(fields.idx))
        return { status: 'ok' }
      }
    }

    if (type === 'dinner') {
      const date = fields.date || daysFromToday(0)
      if (action === 'set' && fields.name) {
        dinnerPlanStore[date] = { name: fields.name, recipeId: fields.recipeId || '', mealId: fields.mealId || '' }
        return { status: 'ok' }
      }
      if (action === 'clear') {
        delete dinnerPlanStore[date]
        return { status: 'ok' }
      }
    }

    if (type === 'mealideas') {
      // Mirrors the GAS script: only fields actually sent are written
      if (action === 'add') {
        const r = { id: Math.max(nextIdFor(mealIdeasStore), 2), mealId: nextMealId() }
        MEAL_KEYS.forEach(k => { r[k] = fields[k] ?? '' })
        mealIdeasStore.push(r)
        return { status: 'ok', mealId: r.mealId }
      }
      // By Meal ID only; not found → refused, as in the script
      const r = fields.mealId ? mealIdeasStore.find(x => x.mealId === fields.mealId) : null
      if ((action === 'update' || action === 'delete') && !r) return { error: CHANGED_MSG }
      if (action === 'update') {
        MEAL_KEYS.forEach(k => { if (fields[k] !== undefined) r[k] = fields[k] })
        return { status: 'ok' }
      }
      if (action === 'delete') {
        mealIdeasStore = mealIdeasStore.filter(x => x !== r)
        return { status: 'ok' }
      }
    }

    if (wishlistStores[type]) {
      const store = wishlistStores[type]
      const setStore = (next) => { wishlistStores[type] = next }
      if (action === 'add') {
        const uid = newUid('W')
        store.push({ id: nextIdFor(store), text: fields.text || '', uid })
        return { status: 'ok', uid }
      }
      const wish = () => recordFor(store, fields.uid)
      if (action === 'update') {
        const item = wish()
        if (!item) return { error: CHANGED_MSG }
        item.text = fields.text || ''
        return { status: 'ok' }
      }
      if (action === 'delete') {
        const item = wish()
        if (!item) return { error: CHANGED_MSG }
        setStore(store.filter(i => i !== item).map(i => i.id > item.id ? { ...i, id: i.id - 1 } : i))
        return { status: 'ok' }
      }
    }
  }

  return { error: 'unhandled mock request: ' + base + ' ' + type + '/' + action }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// ── Entry point — mirrors the shape apiFetch() expects from a real fetch()
export async function mockFetch(url, options = {}) {
  // Small, realistic-feeling latency so loading states are visible; a test
  // can set window.__mockDelay to hold "saving" states open longer
  await delay((typeof window !== 'undefined' && window.__mockDelay) || 150)
  const isPost = (options.method || 'GET').toUpperCase() === 'POST'
  const [base, qs] = url.split('?')
  const params = new URLSearchParams(qs || '')
  const fields = isPost && options.body instanceof FormData ? Object.fromEntries(options.body.entries()) : {}
  // Reads go by POST since Phase 0.5 (action=read); they are not saves
  const isRead = isPost && fields.action === 'read'
  const isBundle = isRead && fields.type === 'bundle'
  // Every request, as the real script would see it — for measuring how
  // much the app asks for (window.__mockRequests in the browser console).
  // A bundle is ONE request; `reads` says how many reads it carried.
  if (typeof window !== 'undefined') {
    const type = fields.type || params.get('type') || ''
    const entry = { at: Date.now(), method: isPost ? 'POST' : 'GET', type, action: fields.action || '', read: isRead || !isPost }
    if (isBundle) { try { entry.reads = JSON.parse(fields.reads || '[]').length } catch { entry.reads = 0 } }
    ;(window.__mockRequests ||= []).push(entry)
  }
  // Failing on purpose (Phase 0.4 checks), set from a test or the console:
  //   window.__mockFail = 'save'    every save answers a server error
  //   window.__mockFail = 'load'    every read does
  //   window.__mockFail = 'all'     both
  //   window.__mockFail = 'offline' nothing gets through at all
  const fail = typeof window !== 'undefined' ? window.__mockFail : ''
  if (fail === 'offline') throw new TypeError('Failed to fetch')
  if (fail === 'all' || fail === (isPost && !isRead ? 'save' : 'load')) {
    return new Response(JSON.stringify({ error: 'The sheet had a problem: mock failure', code: 'server' }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    })
  }

  // window.__mockData = 'empty': a household with nothing on any list
  const empty = typeof window !== 'undefined' && window.__mockData === 'empty'
  const read = (b, q) => {
    const answer = handleGet(b, q)
    return empty && Array.isArray(answer) ? [] : answer
  }

  let payload
  if (isBundle) {
    let list = []
    try { list = JSON.parse(fields.reads || '[]') } catch { /* answered below */ }
    payload = Array.isArray(list)
      ? { results: list.map(spec => withErrorCode(read(base, new URLSearchParams(spec || {})))), stamps: {} }
      : { error: 'bundle needs reads (a list)' }
  } else if (isRead) {
    const { action: _a, session: _s, ...rest } = fields
    payload = read(base, new URLSearchParams(rest))
  } else if (isPost) {
    payload = handlePost(base, fields)
  } else {
    payload = read(base, params)
  }

  return new Response(JSON.stringify(withErrorCode(payload)), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}
