import { describe, it, expect, afterEach } from 'vitest'
import { FREE_TIME, clockText, rangeText, hoursText, freeDay, isOpenDay, dayWord, findOpportunities } from './freeTime'
import { flattenEvents } from './context'
import { setNow, realTime, timed, allDay, calDays } from '../test/helpers'

afterEach(realTime)

// Events the way the app reads them
const events = (byDate, t) => flattenEvents(calDays(byDate), t)

describe('time wording', () => {
  it('reads clock times and ranges', () => {
    expect(clockText(16 * 60 + 30)).toBe('4:30 PM')
    expect(clockText(9 * 60)).toBe('9 AM')
    expect(clockText(12 * 60)).toBe('12 PM')
    expect(rangeText(9 * 60, 20 * 60)).toBe('9 AM–8 PM')
    expect(rangeText(16 * 60, 20 * 60)).toBe('4–8 PM')
  })
  it('reads lengths of time', () => {
    expect(hoursText(45)).toBe('45 min')
    expect(hoursText(60)).toBe('1 hr')
    expect(hoursText(150)).toBe('2½ hrs')
    expect(hoursText(480)).toBe('8 hrs')
  })
})

describe('freeDay', () => {
  it('gives a school night 4–8 PM', () => {
    const t = setNow('2027-01-10T10:00')
    const d = freeDay(events({}, t), '2027-01-13') // Wednesday
    expect(d.type).toBe('weekday')
    expect(d.dayOff).toBe(false)
    expect(d.windows).toEqual([{ start: 16 * 60, end: 20 * 60, minutes: 240 }])
  })

  it('gives a weekend 9 AM–8 PM, which counts as an open day', () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({}, t)
    const d = freeDay(evs, '2027-01-16') // Saturday
    expect(d.type).toBe('weekend')
    expect(d.longest).toBe(11 * 60)
    expect(isOpenDay(evs, '2027-01-16')).toBe(true)
  })

  it('keeps a buffer for travel around every timed event', () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({ '2027-01-13': [timed('Tori - Wrestling practice', '4:00 PM', '5:00 PM')] }, t)
    const d = freeDay(evs, '2027-01-13')
    // busy 3:30–5:30 with the buffer, so 5:30–8 PM is what's left
    expect(d.windows).toEqual([{ start: 17 * 60 + FREE_TIME.buffer, end: 20 * 60, minutes: 150 }])
  })

  it("drops pieces too short to be an outing", () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({ '2027-01-13': [timed('Piano lesson', '5:00 PM', '6:30 PM')] }, t)
    // 4–4:30 and 7–8 PM are left: both under 90 minutes
    expect(freeDay(evs, '2027-01-13').windows).toEqual([])
  })

  it('treats an all-day tournament as taking the whole day', () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({ '2027-01-16': [allDay('Wrestling Tournament @ Central High School')] }, t)
    const d = freeDay(evs, '2027-01-16')
    expect(d.blockedBy).toBe('Wrestling Tournament @ Central High School')
    expect(d.windows).toEqual([])
    expect(d.longest).toBe(0)
  })

  it("doesn't let a birthday block the day", () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({ '2027-01-16': [allDay("Nova's Birthday")] }, t)
    expect(freeDay(evs, '2027-01-16').blockedBy).toBe(null)
  })

  it('counts federal holidays and school breaks as days off', () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({ '2027-01-20': [allDay('No School - teacher work day')] }, t)
    const mlk = freeDay(evs, '2027-01-18')
    expect(mlk.type).toBe('holiday')
    expect(mlk.holiday).toBe('Martin Luther King Jr. Day')
    expect(mlk.windows[0].start).toBe(FREE_TIME.weekendStart)
    const brk = freeDay(evs, '2027-01-20')
    expect(brk.type).toBe('break')
    expect(brk.dayOff).toBe(true)
  })

  it('starts today from now, on the next quarter hour', () => {
    const t = setNow('2027-01-13T17:07')
    const d = freeDay(events({}, t), '2027-01-13', { from: 17 * 60 + 7 })
    expect(d.windows).toEqual([{ start: 17 * 60 + 15, end: 20 * 60, minutes: 165 }])
  })

  it('handles an event that runs past midnight', () => {
    const t = setNow('2027-01-10T10:00')
    const evs = events({ '2027-01-16': [timed('Late show', '7:00 PM', '1:00 AM')] }, t)
    const d = freeDay(evs, '2027-01-16')
    // 9 AM until 6:30 PM (buffer before 7), nothing after
    expect(d.windows).toEqual([{ start: 9 * 60, end: 18 * 60 + 30, minutes: 570 }])
  })
})

describe('dayWord', () => {
  it('names days the way the strip shows them', () => {
    expect(dayWord('2027-01-13', '2027-01-13')).toBe('Today')
    expect(dayWord('2027-01-14', '2027-01-13')).toBe('Tomorrow')
    expect(dayWord('2027-01-16', '2027-01-13')).toBe('Saturday')
    expect(dayWord('2027-01-22', '2027-01-13')).toBe('Fri 1/22')
  })
})

describe('findOpportunities', () => {
  it('offers later today, a free evening and the weekend, soonest first', () => {
    const t = setNow('2027-01-13T10:00') // Wednesday morning
    const picks = findOpportunities(events({}, t), t)
    expect(picks.map(p => p.kind)).toEqual(['later', 'evening', 'weekend', 'weekend'])
    expect(picks[0]).toMatchObject({ date: '2027-01-13', label: 'Later today', when: '4–8 PM' })
    expect(picks[1]).toMatchObject({ date: '2027-01-14', label: 'Tomorrow evening' })
    expect(picks[2]).toMatchObject({ date: '2027-01-16', label: 'Saturday', when: '9 AM–8 PM' })
  })

  it("doesn't offer a day that already has an outing planned", () => {
    const t = setNow('2027-01-13T10:00')
    const picks = findOpportunities(events({}, t), t, { plans: { '2027-01-16': 'Sledding' } })
    expect(picks.some(p => p.date === '2027-01-16')).toBe(false)
  })

  it('offers "right now" when today is open now', () => {
    const t = setNow('2027-01-16T10:00') // Saturday
    const picks = findOpportunities(events({}, t), t)
    expect(picks[0]).toMatchObject({ kind: 'now', label: 'Right now', date: '2027-01-16' })
  })
})
