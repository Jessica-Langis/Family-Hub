import { describe, it, expect, afterEach } from 'vitest'
import { whenWords, isOver, startsAt, deriveContext, flattenEvents } from '../family/context'
import { freeDay } from '../family/freeTime'
import { addDays } from '../pages/Recipes/dinnerPlan'
import { getDayDiff, dateParts } from '../utils/calendar'
import { turnOf } from '../pages/Unwind/householdRules'
import { setNow, realTime, timed, allDay, calDays } from './helpers'

// The clocks change on Sunday March 14, 2027 (2 AM → 3 AM) and Sunday
// November 7, 2027 (2 AM → 1 AM). Those days are 23 and 25 hours long,
// which is where "add a day" and "how many days until" usually break.
afterEach(realTime)

describe('the 2027 clock changes', () => {
  it('runs in the family time zone, with both changes in it', () => {
    expect(new Date('2027-03-13T12:00').getTimezoneOffset()).toBe(480)
    expect(new Date('2027-03-15T12:00').getTimezoneOffset()).toBe(420)
    expect(new Date('2027-11-08T12:00').getTimezoneOffset()).toBe(480)
  })

  it('steps through a whole year one day at a time, with no skips or repeats', () => {
    const seen = []
    let d = '2027-01-01'
    for (let i = 0; i < 365; i++) { seen.push(d); d = addDays(d, 1) }
    expect(new Set(seen).size).toBe(365)
    expect(seen[364]).toBe('2027-12-31')
    expect(addDays('2027-03-13', 1)).toBe('2027-03-14')
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15')
    expect(addDays('2027-11-07', 1)).toBe('2027-11-08')
    expect(addDays('2027-11-08', -1)).toBe('2027-11-07')
  })

  it('counts days across the change', () => {
    expect(whenWords('2027-03-15', '2027-03-13')).toBe('Monday')
    expect(whenWords('2027-03-14', '2027-03-13')).toBe('tomorrow')
    expect(whenWords('2027-03-20', '2027-03-13')).toBe('in seven days')
    expect(whenWords('2027-11-08', '2027-11-07')).toBe('tomorrow')
    expect(whenWords('2027-11-14', '2027-11-06')).toBe('in eight days')
  })

  it('counts "days until" from the clock across the change, late at night', () => {
    setNow('2027-03-13T23:30')
    expect(getDayDiff('2027-03-14')).toBe(1)
    expect(getDayDiff('2027-03-15')).toBe(2)
    setNow('2027-11-06T23:30')
    expect(getDayDiff('2027-11-07')).toBe(1)
    expect(getDayDiff('2027-11-08')).toBe(2)
  })

  it('puts an event at its clock time on the day the clocks change', () => {
    const e = { date: '2027-03-14', time: '10:00 AM' }
    expect(startsAt(e).getHours()).toBe(10)
    // Half past midnight to 10 AM is 8½ real hours that day, not 9½
    expect((startsAt(e) - new Date('2027-03-14T00:30')) / 3600e3).toBe(8.5)
    const f = { date: '2027-11-07', time: '10:00 AM' }
    expect(startsAt(f).getHours()).toBe(10)
    expect((startsAt(f) - new Date('2027-11-07T00:30')) / 3600e3).toBe(10.5)
  })

  it('knows when an event that spans the change is over', () => {
    const e = { date: '2027-11-07', time: '12:30 AM', endTime: '3:00 AM' }
    expect(isOver(e, new Date('2027-11-07T02:30'))).toBe(false)
    expect(isOver(e, new Date('2027-11-07T03:00'))).toBe(true)
  })

  it('gives the full day of free time on a clock-change Sunday', () => {
    setNow('2027-03-10T10:00')
    expect(freeDay([], '2027-03-14').windows).toEqual([{ start: 9 * 60, end: 20 * 60, minutes: 660 }])
    setNow('2027-11-03T10:00')
    expect(freeDay([], '2027-11-07').windows).toEqual([{ start: 9 * 60, end: 20 * 60, minutes: 660 }])
  })

  it('keeps a weekly chore on its weekday across the change', () => {
    const task = { name: 'Trash', frequency: 'Weekly', completedAt: '2027-03-10T10:00:00-08:00' }
    const turn = turnOf(task, new Date('2027-03-16T09:00'))
    expect(dateParts(turn.due)).toBe('2027-03-17')
    expect(turn.due.getHours()).toBe(0)
  })

  it("counts last night's check-off for a daily chore on the change day", () => {
    const task = { name: 'Feed the dog', frequency: 'Daily', completedAt: '2027-11-06T20:00:00-07:00' }
    expect(turnOf(task, new Date('2027-11-07T08:00')).done).toBe(true)
  })
})

describe('midnight', () => {
  const feed = calDays({
    '2027-01-13': [timed('Late movie', '11:00 PM', '1:00 AM')],
    '2027-01-14': [timed('Tori - Dentist appointment', '9:00 AM', '10:00 AM')],
  })

  it('moves "today" over at midnight', () => {
    expect(deriveContext({ calDays: feed }, [], setNow('2027-01-13T23:59')).todayStr).toBe('2027-01-13')
    const after = deriveContext({ calDays: feed }, [], setNow('2027-01-14T00:00'))
    expect(after.todayStr).toBe('2027-01-14')
    expect(after.tomorrowStr).toBe('2027-01-15')
    // Yesterday's events have dropped off
    expect(after.events.map(e => e.title)).toEqual(['Dentist appointment'])
  })

  it("keeps an event running past midnight until it's over", () => {
    const [movie] = flattenEvents(feed, new Date('2027-01-13T22:00'))
    expect(isOver(movie, new Date('2027-01-14T00:30'))).toBe(false)
    expect(isOver(movie, new Date('2027-01-14T01:00'))).toBe(true)
  })

  it('switches tonight\'s dinner at midnight', () => {
    const data = { dinners: [{ date: '2027-01-13', name: 'Tacos' }, { date: '2027-01-14', name: 'Soup' }] }
    expect(deriveContext(data, [], setNow('2027-01-13T23:59')).dinner.tonight.name).toBe('Tacos')
    expect(deriveContext(data, [], setNow('2027-01-14T00:01')).dinner.tonight.name).toBe('Soup')
  })

  it('treats a whole-day event as lasting until midnight', () => {
    const evs = flattenEvents(calDays({ '2027-01-13': [allDay('Spirit day')] }), new Date('2027-01-13T08:00'))
    expect(isOver(evs[0], new Date('2027-01-13T23:59:59'))).toBe(false)
  })
})
