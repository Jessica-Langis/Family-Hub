import { describe, it, expect } from 'vitest'
import { parseInbox, findDates, findTimes, defaultChecked } from './inboxRules'
import { collectTournaments } from '../../utils/wrestling'

const today = new Date(2027, 0, 10) // Sunday, Jan 10 2027
const ANNOUNCE = `Valley Classic Wrestling Tournament
Saturday, January 16
Weigh-ins 7:30 AM - 8:30 AM
Wrestling begins 10:00 AM
Location: Wenatchee High School Gym
Entry fee $25
Bring: singlet, headgear, wrestling shoes, water bottle`
const cal = [{ date: '2027-01-16', events: [{ id: 'ev9', summary: 'Valley Classic Wrestling Tournament', isAllDay: false, startTime: '9:00 AM', endTime: '4:00 PM', location: 'Wenatchee High School' }] }]
const known = (extra = {}) => ({ today, tournaments: collectTournaments(cal), wrestling: [], packing: [], onList: [], reference: [], ...extra })

describe('finding dates and times', () => {
  it('reads the common ways of writing a date', () => {
    const d = (t, now = today) => findDates(t, now).map(x => x.date)
    expect(d('Saturday, January 16')).toEqual(['2027-01-16'])
    expect(d('Jan 16th, 2027')).toEqual(['2027-01-16'])
    expect(d('on 1/16 at the gym')).toEqual(['2027-01-16'])
    expect(d('2027-01-16')).toEqual(['2027-01-16'])
    expect(d('16 January')).toEqual(['2027-01-16'])
    expect(d('Dec 20')).toEqual(['2027-12-20'])           // the next one, this year
    expect(d('Dec 20', new Date(2027, 11, 28))).toEqual(['2027-12-20']) // a week ago: still this year
    expect(d('Jan 3', new Date(2027, 11, 28))).toEqual(['2028-01-03'])  // next year
    expect(d('February 31')).toEqual([])                   // not a date
  })
  it('labels times by what they are', () => {
    expect(findTimes(ANNOUNCE)).toEqual({ weighIn: '07:30', start: '10:00' })
    expect(findTimes('Doors open 6pm')).toEqual({ doors: '18:00' })
    expect(findTimes('Be there at some point')).toEqual({})
  })
})

describe('a tournament announcement', () => {
  const r = parseInbox(ANNOUNCE, known())
  const by = id => r.suggestions.find(s => s.id === id)
  it('is recognised and matched to the calendar event', () => {
    expect(r.kind).toBe('tournament')
    expect(by('match').label).toMatch(/Valley Classic/)
  })
  it('proposes the weigh-in time, the notes and the packing list', () => {
    expect(by('weighin')).toMatchObject({ type: 'wrestling', fields: { weighIn: '07:30' }, status: 'new' })
    expect(by('notes').detail).toMatch(/Entry fee \$25/)
    const pack = r.suggestions.filter(s => s.type === 'packing').map(s => s.fields.item)
    expect(pack).toEqual(['singlet', 'headgear', 'wrestling shoes', 'water bottle'])
    expect(r.suggestions.find(s => s.type === 'packing').fields).toMatchObject({ kid: 'Family', event: 'ev9', section: 'Pack' })
  })
  it('flags a start time that differs from the calendar, and never offers to change the calendar', () => {
    const diff = by('start-differs')
    expect(diff.status).toBe('conflict')
    expect(diff.consequential).toBe(true)
    expect(r.suggestions.some(s => s.type === 'calendar')).toBe(false)
    expect(defaultChecked(diff)).toBe(false)
  })
  it('knows what it already has, and what differs', () => {
    const same = parseInbox(ANNOUNCE, known({ wrestling: [{ key: 'ev9', weighIn: '07:30' }], packing: [{ kid: 'Family', event: 'ev9', item: 'Headgear' }] }))
    expect(same.suggestions.find(s => s.id === 'weighin').status).toBe('duplicate')
    expect(same.suggestions.find(s => s.id === 'pack-headgear').status).toBe('duplicate')
    const differs = parseInbox(ANNOUNCE, known({ wrestling: [{ key: 'ev9', weighIn: '08:00' }] }))
    expect(differs.suggestions.find(s => s.id === 'weighin')).toMatchObject({ status: 'conflict', current: '8:00 AM' })
    expect(defaultChecked(differs.suggestions.find(s => s.id === 'weighin'))).toBe(false)
  })
  it('only ticks the new, non-consequential things by default', () => {
    const ticked = r.suggestions.filter(defaultChecked).map(s => s.id)
    expect(ticked).toContain('weighin')
    expect(ticked).not.toContain('keep')
    expect(ticked).not.toContain('start-differs')
  })
  it('proposes a calendar entry (to approve in Google Calendar) when it is not on the calendar', () => {
    const r2 = parseInbox(ANNOUNCE, known({ tournaments: [] }))
    const c = r2.suggestions.find(s => s.type === 'calendar')
    expect(c.consequential).toBe(true)
    expect(c.link).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?/)
    expect(c.link).toMatch(/20270116/)
    expect(defaultChecked(c)).toBe(false)
  })
  it('says what is missing rather than inventing it', () => {
    const r3 = parseInbox('Spring wrestling tournament coming soon, details to follow', known({ tournaments: [] }))
    expect(r3.missing).toEqual(['the date', 'the weigh-in time', 'the location'])
    expect(r3.suggestions.map(s => s.type)).toEqual(['keep'])
  })
})

describe('other things people hand over', () => {
  it('finds a shopping list and skips what is already on it', () => {
    const r = parseInbox('Need: milk, eggs, paper towels\n- bananas', known({ onList: ['Eggs'] }))
    expect(r.kind).toBe('shopping')
    const items = Object.fromEntries(r.suggestions.filter(s => s.type === 'shopping').map(s => [s.fields.name, s.status]))
    expect(items).toEqual({ milk: 'new', eggs: 'duplicate', 'paper towels': 'new', bananas: 'new' })
  })
  it('keeps a product label with its model and serial numbers', () => {
    const r = parseInbox('Bosch Dishwasher\nModel No: SHPM65Z55N\nSerial: FD9201-33412\n2 year warranty until 2028-03-01', known())
    expect(r.kind).toBe('reference')
    expect(r.suggestions[0].fields).toMatchObject({ model: 'SHPM65Z55N', serial: 'FD9201-33412', category: 'Warranty', warranty: '2028-03-01' })
  })
  it('recognises a receipt, and a plain note, and a dated event', () => {
    expect(parseInbox('Costco\nMilk $4.99\nEggs $3.49\nBread $2.99\nSubtotal $11.47\nTax $0.00\nTotal $11.47', known()).kind).toBe('receipt')
    expect(parseInbox('Remember to call Grandma about the holidays', known()).kind).toBe('note')
    const e = parseInbox('Dentist for Tori Thursday Jan 14 at 3:30 PM', known())
    expect(e.kind).toBe('event')
    expect(e.suggestions[0].type).toBe('calendar')
  })
  it('never fails on empty or odd input', () => {
    expect(() => parseInbox('', known())).not.toThrow()
    expect(parseInbox(undefined, known()).kind).toBe('note')
    expect(parseInbox('\n\n  \n', known()).suggestions.map(s => s.type)).toEqual(['keep'])
  })
})
