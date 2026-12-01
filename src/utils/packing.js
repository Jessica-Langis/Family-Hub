// ── Packing suggestions for the Wrestling tab ─────────────────────────
// Everything that's been on the family's tournament lists before,
// cleaned up and sorted, so a list can be built in a few taps instead of
// typed out every time. Suggestions only: nothing here is on a list until
// someone adds it.

// The Family list's sections, in the order they're done
export const SECTIONS = ['Prep', 'Food', 'Pack', 'Meds', 'Kitchen', 'Lock up']
export const SECTION_HINT = {
  'Prep':    'Get ready the day before',
  'Food':    'Food, drinks and the cooler',
  'Pack':    'Clothes, toiletries, electronics, gear',
  'Meds':    'Medicine and first aid',
  'Kitchen': 'Cooking and dishes for the trailer',
  'Lock up': 'House and dogs on the way out',
}

// Trip types a whole set can be added for
export const TRIPS = [
  { id: 'D', label: 'Day trip' },
  { id: 'H', label: 'Hotel trip' },
  { id: 'T', label: 'Trailer trip' },
]

// [item, section, trips it belongs to (D day, H hotel, T trailer)].
// Specific foods change trip to trip, so they're quick-add only ('').
const LIB = [
  // ── Prep ──
  ['Shopping list', 'Prep', 'DHT'],
  ['Charge phones, tablets and laptop', 'Prep', 'DHT'],
  ['Make brewed coffee and bottle it', 'Prep', 'DHT'],
  ['Water bottles — add caffeine flavor to mine', 'Prep', 'DHT'],
  ['Download movies and shows from Netflix', 'Prep', 'HT'],
  ['Cut up tri-tip', 'Prep', 'T'],
  ['Bedding into trailer', 'Prep', 'T'],
  ['Mattress pad into trailer', 'Prep', 'T'],
  ['Put sheets on beds', 'Prep', 'T'],
  ['Pillows for movie night on top bunk', 'Prep', 'T'],
  ['Mount TV in trailer', 'Prep', 'T'],
  ['Sewer hoses into trailer', 'Prep', 'T'],
  ['Hoses out of trailer into RV', 'Prep', 'T'],
  ['Matches and spatula into trailer', 'Prep', 'T'],
  ['Washer/dryer into RV', 'Prep', 'T'],
  ['Vacuum into RV', 'Prep', 'T'],

  // ── Food ──
  ['Cooler', 'Food', 'DHT'],
  ['Ice (trays or a bag)', 'Food', 'DHT'],
  ['Lunchboxes and cooler bag', 'Food', 'DHT'],
  ['Water bottles (reusable and disposable)', 'Food', 'DHT'],
  ['Snacks', 'Food', 'DHT'],
  ['Uncrustables', 'Food', ''],
  ['PB&J sandwiches', 'Food', ''],
  ['Apples', 'Food', ''],
  ['Bananas', 'Food', ''],
  ['Grapes', 'Food', ''],
  ['String cheese', 'Food', ''],
  ['Pretzel sticks', 'Food', ''],
  ['Applesauce packets', 'Food', ''],
  ['Granola bars', 'Food', ''],
  ['Jerky', 'Food', ''],
  ['Travel peanut butter', 'Food', ''],
  ['Protein shakes', 'Food', ''],
  ['Liquid IV', 'Food', ''],
  ['Water flavor', 'Food', ''],
  ['Zevia', 'Food', ''],
  ['Frappe', 'Food', ''],
  ['Black Rifle coffees', 'Food', 'DHT'],
  ['Bagels and cream cheese', 'Food', ''],
  ['Parfait', 'Food', ''],
  ['Quiche', 'Food', ''],
  ['Coffee pods', 'Food', 'H'],
  ['Coffee', 'Food', 'T'],
  ['Coffee creamer', 'Food', 'HT'],
  ['Cheese', 'Food', ''],
  ['Eggs', 'Food', ''],
  ['Chicken', 'Food', ''],
  ['Tri-tip', 'Food', ''],

  // ── Pack ──
  ['Phones and chargers', 'Pack', 'DHT'],
  ['Lightning charger plug', 'Pack', 'DHT'],
  ['Tablets and chargers', 'Pack', 'DHT'],
  ['Tablet holder for car', 'Pack', 'DHT'],
  ['My headphones', 'Pack', 'DHT'],
  ["Donovan's headphones and headphone jack", 'Pack', 'DHT'],
  ['Backpack with hotspot', 'Pack', 'DHT'],
  ['Small backpack inside the big backpack', 'Pack', 'DHT'],
  ['Whoop', 'Pack', 'DHT'],
  ["Donovan's watch", 'Pack', 'DHT'],
  ["Donovan's Rudis bag and hand wraps", 'Pack', 'DHT'],
  ['Pop-up chairs and stools', 'Pack', 'DHT'],
  ['Blankets', 'Pack', 'DHT'],
  ['Hat', 'Pack', 'DHT'],
  ['Tissues', 'Pack', 'DHT'],
  ['Defense wipes', 'Pack', 'DHT'],
  ['Garbage bags for the truck', 'Pack', 'DHT'],
  ["Donovan's and my clothes", 'Pack', 'HT'],
  ["Duffel bag for Donovan's stuff", 'Pack', 'HT'],
  ['Pajamas', 'Pack', 'HT'],
  ['Pillows', 'Pack', 'HT'],
  ['Sleep masks', 'Pack', 'HT'],
  ['Soap, shampoo and hair stuff', 'Pack', 'HT'],
  ['Hair dryer', 'Pack', 'HT'],
  ['Hair straightener', 'Pack', 'HT'],
  ['Hairspray', 'Pack', 'HT'],
  ['Makeup bag, perfume and deodorant', 'Pack', 'HT'],
  ['Earrings', 'Pack', 'HT'],
  ['Face wash and lotion', 'Pack', 'HT'],
  ['Extra toothbrushes and toothpaste', 'Pack', 'HT'],
  ['Laptop, case and charger', 'Pack', 'HT'],
  ['Kindle', 'Pack', 'HT'],
  ['Nintendo Switch and HDMI', 'Pack', 'HT'],
  ['Mushroom charger and old phone', 'Pack', 'HT'],
  ['Extension cord', 'Pack', 'HT'],
  ['Hotel shoes', 'Pack', 'H'],
  ['Towels', 'Pack', 'T'],
  ['PlayStation', 'Pack', 'T'],
  ['Roku', 'Pack', 'T'],
  ["Blow-up couches (4 + Tori's)", 'Pack', 'T'],
  ['Portable washer', 'Pack', 'T'],
  ['Laundry detergent', 'Pack', 'T'],

  // ── Meds ──
  ['First aid kit', 'Meds', 'DHT'],
  ['Prescriptions', 'Meds', 'DHT'],
  ['Ibuprofen', 'Meds', 'DHT'],
  ["Kids' Tylenol", 'Meds', 'DHT'],
  ['Cough drops', 'Meds', 'DHT'],
  ['Dramamine', 'Meds', 'DHT'],
  ['Sudafed', 'Meds', 'HT'],
  ['Cough medicine', 'Meds', 'HT'],

  // ── Kitchen ──
  ['Travel mugs', 'Kitchen', 'DHT'],
  ['Cups and lids', 'Kitchen', 'HT'],
  ['Plates and utensils', 'Kitchen', 'T'],
  ['Pots and pans', 'Kitchen', 'T'],
  ['Cast iron pan', 'Kitchen', 'T'],
  ['Electric skillet and pot', 'Kitchen', 'T'],
  ['Small coffee pot', 'Kitchen', 'T'],
  ['Coffee grinder', 'Kitchen', 'T'],
  ['Metal coffee mugs', 'Kitchen', 'T'],
  ['Mandolin slicer', 'Kitchen', 'T'],
  ['Dish soap and scrubber', 'Kitchen', 'T'],
  ['Garbage can and bags', 'Kitchen', 'T'],
  ['Cleaning supplies', 'Kitchen', 'T'],

  // ── Lock up ──
  ['Refill dog food and water', 'Lock up', 'DHT'],
  ['Block dog food and cables', 'Lock up', 'DHT'],
  ['Give dogs new toys', 'Lock up', 'DHT'],
  ['Pick up anything chewable — put it in the hallway', 'Lock up', 'DHT'],
  ['Clean off desks', 'Lock up', 'DHT'],
  ['Blankets on couch', 'Lock up', 'DHT'],
  ['Block bookcase', 'Lock up', 'DHT'],
  ['Block gates', 'Lock up', 'DHT'],
  ['Front door gate to also block stairs', 'Lock up', 'DHT'],
  ['Office gate to pool table', 'Lock up', 'DHT'],
  ['Open dog door', 'Lock up', 'DHT'],
  ['Turn off lights and appliances', 'Lock up', 'DHT'],
  ['Garbage out', 'Lock up', 'DHT'],
  ['Check cameras', 'Lock up', 'DHT'],
  ['Camera in laundry room', 'Lock up', 'DHT'],
  ['Lock all doors', 'Lock up', 'DHT'],
]

export const FAMILY_LIBRARY = LIB.map(([item, section, trips]) => ({ item, section, trips }))

// Items for one trip type, in section order
export const tripSet = id => FAMILY_LIBRARY.filter(s => s.trips.includes(id))

// Suggestions for a wrestler's own list
export const KID_SUGGESTIONS = [
  'Wrestling bag', 'Singlet', 'Headgear', 'Wrestling shoes and socks', 'Warm-ups',
  'Sports bra', 'Water bottle', 'Snacks', 'Towel',
  'Change of clothes', '2 changes of clothes', 'Pajamas', 'Hat',
  'Headphones', 'Tablet and charger', 'Nintendo Switch', 'Blanket and pillow',
]

export const sectionOrder = s => {
  const i = SECTIONS.indexOf(s)
  return i === -1 ? SECTIONS.indexOf('Pack') : i
}

// "|" separates packed items in the sheet, so it can't be in a name
export const cleanItem = s => String(s || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()

// Narrow suggestions to what's typed: every word must appear
export function matches(item, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const hay = item.toLowerCase()
  return words.every(w => hay.includes(w))
}
