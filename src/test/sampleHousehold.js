// An invented household for the tests and the test backend. None of it
// describes a real family.
export const SAMPLE_HOUSEHOLD = {
  people: [
    { name: 'Mom', role: 'parent' }, { name: 'Dad', role: 'parent' },
    { name: 'Ava', role: 'kid' }, { name: 'Mia', role: 'kid' },
  ],
  collection: { dow: 1, recyclingAnchor: '2026-12-21', binsOutHour: 17, binsInHour: 5 },
  location: { lat: 0, lon: 0 }, // nowhere: the tests never ask for weather
  packing: [
    ['Charge phones and tablets', 'Prep', 'DHT'], ['Shopping list', 'Prep', 'DHT'],
    ['Cooler', 'Food', 'DHT'], ['Snacks', 'Food', 'DHT'], ['Granola bars', 'Food', ''], ['Coffee', 'Food', 'T'],
    ['Phones and chargers', 'Pack', 'DHT'], ['Blankets', 'Pack', 'DHT'], ['Pajamas', 'Pack', 'HT'], ['Towels', 'Pack', 'T'],
    ['First aid kit', 'Meds', 'DHT'], ['Pots and pans', 'Kitchen', 'T'], ['Lock all doors', 'Lock up', 'DHT'],
  ],
  kidSuggestions: ['Wrestling bag', 'Singlet', 'Headgear', 'Water bottle', 'Towel'],
  outingStarters: [
    { name: "Cedar Ridge", category: "Get Outside", seasons: "Spring,Fall", place: "Cedar Ridge, Riverside", about: "A made-up spot for trying out the board." },
    { name: "River Loop Trail", category: "Get Outside", seasons: "Spring,Summer,Fall", place: "River Loop Trail, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Summit Hill", category: "Winter Adventures", seasons: "Winter", place: "Summit Hill, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Meadow Lake Park", category: "Get on the Water", seasons: "Summer", place: "Meadow Lake Park, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Harbor Market", category: "Explore Somewhere", seasons: "", place: "Harbor Market, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Alpine Village", category: "Explore Somewhere", seasons: "Winter,Fall", place: "Alpine Village, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Boardwalk Park", category: "Get Outside", seasons: "Spring,Summer,Fall", place: "Boardwalk Park, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Pine Hollow", category: "Winter Adventures", seasons: "Winter", place: "Pine Hollow, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Fern Gorge Loop", category: "Get Outside", seasons: "Summer,Fall", place: "Fern Gorge Loop, Riverside", about: "A made-up spot for trying out the board." },
    { name: "North Shore State Park", category: "Get on the Water", seasons: "Summer,Winter", place: "North Shore State Park, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Hilltop Gardens", category: "Get Outside", seasons: "Spring,Summer", place: "Hilltop Gardens, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Valley Heritage Museum", category: "Explore Somewhere", seasons: "", place: "Valley Heritage Museum, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Wetland Nature Area", category: "Get Outside", seasons: "Spring,Fall,Winter", place: "Wetland Nature Area, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Orchard Bakery", category: "Worth the Drive", seasons: "", place: "Orchard Bakery, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Eagle Lookout", category: "Take the Scenic Route", seasons: "Spring,Summer,Fall", place: "Eagle Lookout, Riverside", about: "A made-up spot for trying out the board." },
    { name: "Stone Bridge", category: "Something Different", seasons: "Spring,Summer,Fall", place: "Stone Bridge, Riverside", about: "A made-up spot for trying out the board." },
  ],
}
