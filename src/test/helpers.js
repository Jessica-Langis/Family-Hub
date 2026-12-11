import { vi } from 'vitest'

// Shared by the unit tests. Times are local (the tests run on the
// family's time zone; see vitest.config.js).

// Pretend it's this moment: "2027-01-13T10:00" → that Date. Code that
// reads the clock itself (holidays, "days until") sees it too.
export function setNow(iso) {
  const t = new Date(iso)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(t)
  return t
}
export const realTime = () => vi.useRealTimers()

// A timed calendar event the way the script sends it
export const timed = (summary, startTime, endTime, extra = {}) =>
  ({ summary, isAllDay: false, startTime, endTime: endTime || null, ...extra })
// An all-day one
export const allDay = (summary, extra = {}) => ({ summary, isAllDay: true, ...extra })

// { '2027-01-13': [events…], … } → the calendar feed (calDays)
export const calDays = byDate => Object.entries(byDate)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([date, events]) => ({ date, events }))
