// ── Household Reference: finding and reading entries ──────────────────
// The household's memory: room measurements, paint, flooring, appliances,
// manuals, warranties, replacement parts, how-tos. Nothing is required;
// an entry can be just a title. Plain text search over everything on it.
export const REF_CATEGORIES = ['Appliance', 'Paint', 'Flooring', 'Fixture', 'Room', 'Manual', 'Warranty', 'Part', 'Procedure', 'Receipt', 'Other']
export const ROOMS = ['Kitchen', 'Living room', 'Bedroom', 'Bathroom', 'Garage', 'Yard', 'Basement', 'Laundry', 'Office', 'Whole house']

const FIELDS = ['title', 'category', 'room', 'details', 'model', 'serial', 'part', 'maintenance']
const norm = s => String(s || '').toLowerCase()

// Every word typed must appear somewhere on the entry; a match in the
// title counts for most, the model or room next.
export function searchReference(rows, query) {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return [...rows].sort((a, b) => norm(a.title).localeCompare(norm(b.title)))
  return rows
    .map(r => {
      const hay = FIELDS.map(f => norm(r[f])).join(' \n ')
      if (!words.every(w => hay.includes(w))) return null
      let score = 0
      for (const w of words) score += (norm(r.title).includes(w) ? 5 : 0) + (norm(r.model).includes(w) || norm(r.room).includes(w) ? 3 : 0) + 1
      return { r, score }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || norm(a.r.title).localeCompare(norm(b.r.title)))
    .map(x => x.r)
}

// Warranty: 'expired', 'soon' (within 60 days) or 'active'; null with no date
export function warrantyState(row, today = new Date()) {
  const m = String(row?.warranty || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  const end = new Date(+m[1], +m[2] - 1, +m[3])
  const days = Math.round((end - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5)
  return { days, state: days < 0 ? 'expired' : days <= 60 ? 'soon' : 'active' }
}
