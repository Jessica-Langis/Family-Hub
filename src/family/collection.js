import { dateParts } from '../utils/calendar'

// ── Garbage and recycling night ───────────────────────────────────────
// The bins go out on a fixed schedule, so the reminder is worked out from
// the date rather than read from the calendar:
//   garbage    every Tuesday night
//   recycling  every other Tuesday night, in step with Dec 22, 2026
// Dates are local (the device's clock, like everything else in the app),
// so a DST change never shifts the fortnight. At a Glance (Needs
// Attention), the screensaver (Tuesday evenings) and the Sunday digest all
// ask the same schedule — one answer, never two reminders for one night:
//   Tuesday    "Garbage (and recycling) out tonight"
//   Wednesday  "Garbage (and recycling) collection today" (informational)
// The scene's bins (binsOutAt) follow the same nights: the green garbage
// bin every week, the blue recycling bin beside it on recycling weeks.

export const COLLECTION = {
  dow: 2,                          // Tuesday
  recyclingAnchor: '2026-12-22',   // a recycling Tuesday; every 14 days from it
  binsOutHour: 17,                 // bins appear in the scene that evening…
  binsInHour: 5,                   // …and are gone this hour, two mornings later (Thursday)
}

const toDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d) }

// What goes out on the night of `ds` ('YYYY-MM-DD' or a Date), or null
export function collectionOn(ds) {
  const date = typeof ds === 'string' ? toDate(ds) : toDate(dateParts(ds))
  if (date.getDay() !== COLLECTION.dow) return null
  const weeks = Math.round((date - toDate(COLLECTION.recyclingAnchor)) / 864e5 / 7)
  const recycling = ((weeks % 2) + 2) % 2 === 0
  return {
    garbage: true,
    recycling,
    label: recycling ? 'Garbage and recycling' : 'Garbage',
  }
}

const daysBefore = (t, k) => collectionOn(new Date(t.getFullYear(), t.getMonth(), t.getDate() - k))

// The reminder for moment `t`: the collection night itself (all of
// Tuesday) or collection day (all of Wednesday), or null
export function collectionNow(t) {
  const tonight = daysBefore(t, 0)
  if (tonight) return { ...tonight, phase: 'tonight', text: `${tonight.label} out tonight` }
  const today = daysBefore(t, 1)
  if (today) return { ...today, phase: 'today', text: `${today.label} collection today` }
  return null
}

// Which bins are at the curb at moment `t`, or null. From the collection
// night's evening, all the next day, until early the morning after that
// (Tuesday 5 PM → Thursday 5 AM).
export function binsOutAt(t) {
  const h = t.getHours()
  return (h >= COLLECTION.binsOutHour && daysBefore(t, 0)) || daysBefore(t, 1) || (h < COLLECTION.binsInHour && daysBefore(t, 2)) || null
}
