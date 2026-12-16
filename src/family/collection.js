import { dateParts } from '../utils/calendar'

// ── Garbage and recycling night ───────────────────────────────────────
// The bins go out on a fixed schedule, so the reminder is worked out from
// the date rather than read from the calendar:
//   garbage    every Tuesday night
//   recycling  every other Tuesday night, in step with Dec 22, 2026
// Dates are local (the device's clock, like everything else in the app),
// so a DST change never shifts the fortnight. At a Glance (Needs
// Attention), the screensaver (Tuesday evenings) and the Sunday digest all
// ask collectionOn() — one answer, never two reminders for one night.

export const COLLECTION = {
  dow: 2,                          // Tuesday
  recyclingAnchor: '2026-12-22',   // a recycling Tuesday; every 14 days from it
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
