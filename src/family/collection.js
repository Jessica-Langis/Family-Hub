import { dateParts } from '../utils/calendar'
import { COLLECTION } from './household'

// ── Garbage and recycling night ───────────────────────────────────────
// The bins go out on a fixed weekly schedule, so the reminder is worked
// out from the date rather than read from the calendar. Which night, and
// which weeks take recycling too, is the household's setting
// (family/household.js); with none set there's no reminder.
// Dates are local (the device's clock, like everything else in the app),
// so a DST change never shifts the fortnight. At a Glance, the screensaver
// and the weekly digest all ask the same schedule, so there is one answer:
//   collection night   "Garbage (and recycling) out tonight"
//   the next day       "Garbage (and recycling) collection today"
// The scene's bins (binsOutAt) follow the same nights: from that evening
// until early the second morning after.
export { COLLECTION }

const toDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d) }

// What goes out on the night of `ds` ('YYYY-MM-DD' or a Date), or null
export function collectionOn(ds) {
  const date = typeof ds === 'string' ? toDate(ds) : toDate(dateParts(ds))
  if (COLLECTION.dow === null || date.getDay() !== COLLECTION.dow) return null
  const weeks = Math.round((date - toDate(COLLECTION.recyclingAnchor)) / 864e5 / 7)
  const recycling = ((weeks % 2) + 2) % 2 === 0
  return {
    garbage: true,
    recycling,
    label: recycling ? 'Garbage and recycling' : 'Garbage',
  }
}

const daysBefore = (t, k) => collectionOn(new Date(t.getFullYear(), t.getMonth(), t.getDate() - k))

// The reminder for moment `t`: the collection night itself, or the
// collection day after it, or null
export function collectionNow(t) {
  const tonight = daysBefore(t, 0)
  if (tonight) return { ...tonight, phase: 'tonight', text: `${tonight.label} out tonight` }
  const today = daysBefore(t, 1)
  if (today) return { ...today, phase: 'today', text: `${today.label} collection today` }
  return null
}

// Which bins are at the curb at moment `t`, or null
export function binsOutAt(t) {
  const h = t.getHours()
  return (h >= COLLECTION.binsOutHour && daysBefore(t, 0)) || daysBefore(t, 1) || (h < COLLECTION.binsInHour && daysBefore(t, 2)) || null
}
