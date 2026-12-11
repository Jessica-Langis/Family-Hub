import { describe, it, expect, afterEach } from 'vitest'
import {
  timeContext, inWords, whenWords, flattenEvents, isOver, conflicts, dinnerInfo, tournamentInfo,
  occasionOf, deriveContext, saverMessages,
} from './context'
import { leaveBy } from '../utils/wrestling'
import { setNow, realTime, timed, allDay, calDays } from '../test/helpers'

afterEach(realTime)

describe('time of day', () => {
  it('splits the day into parts', () => {
    const part = iso => timeContext(new Date(iso)).part
    expect(part('2027-01-13T04:59')).toBe('night')
    expect(part('2027-01-13T05:00')).toBe('early')
    expect(part('2027-01-13T08:30')).toBe('morning')
    expect(part('2027-01-13T12:00')).toBe('afternoon')
    expect(part('2027-01-13T17:00')).toBe('evening')
    expect(part('2027-01-13T22:00')).toBe('night')
  })
  it('knows the weekend', () => {
    expect(timeContext(new Date('2027-01-15T12:00'))).toMatchObject({ isFriday: true, isWeekend: false })
    expect(timeContext(new Date('2027-01-17T12:00'))).toMatchObject({ isSunday: true, isWeekend: true })
  })
  it('words how long until something', () => {
    expect(inWords(20 * 1000)).toBe('now')
    expect(inWords(60 * 1000)).toBe('in 1 minute')
    expect(inWords(45 * 60e3)).toBe('in 45 minutes')
    expect(inWords(3 * 3600e3)).toBe('in three hours')
    expect(inWords(26 * 3600e3)).toBe('in one day')
    expect(whenWords('2027-01-13', '2027-01-13')).toBe('today')
    expect(whenWords('2027-01-14', '2027-01-13')).toBe('tomorrow')
    expect(whenWords('2027-01-16', '2027-01-13')).toBe('Saturday')
    expect(whenWords('2027-01-22', '2027-01-13')).toBe('in nine days')
  })
})

describe('reading the calendar', () => {
  it('sorts the kinds of events', () => {
    const t = setNow('2027-01-13T08:00')
    const evs = flattenEvents(calDays({
      '2027-01-13': [allDay("Nova's Birthday"), timed('Tori - Dentist appointment', '3:00 PM', '4:00 PM')],
      '2027-01-14': [timed('Tori - Wrestling practice', '5:00 PM', '6:30 PM')],
      '2027-01-16': [allDay('Districts @ Central High School'), allDay('Cabin trip')],
      '2027-01-21': [timed('Tori - Wrestling practice', '5:00 PM', '6:30 PM')],
    }), t)
    const kind = title => evs.find(e => e.summary.includes(title))
    expect(kind('Birthday')).toMatchObject({ kind: 'birthday', person: 'Nova', major: true, routine: false })
    expect(kind('Dentist')).toMatchObject({ kind: 'appointment', person: 'Tori', title: 'Dentist appointment' })
    expect(kind('Districts')).toMatchObject({ kind: 'tournament', major: true })
    expect(kind('Cabin')).toMatchObject({ kind: 'trip' })
    expect(kind('practice')).toMatchObject({ routine: true, major: false })
  })

  it('leaves out days already past', () => {
    const t = setNow('2027-01-13T08:00')
    const evs = flattenEvents(calDays({ '2027-01-12': [allDay('Yesterday thing')], '2027-01-13': [allDay('Today thing')] }), t)
    expect(evs.map(e => e.title)).toEqual(['Today thing'])
  })

  it('knows when an event is over', () => {
    const e = { date: '2027-01-13', time: '4:00 PM', endTime: '5:30 PM' }
    expect(isOver(e, new Date('2027-01-13T17:29'))).toBe(false)
    expect(isOver(e, new Date('2027-01-13T17:30'))).toBe(true)
    // No end time: over an hour after it starts
    expect(isOver({ date: '2027-01-13', time: '4:00 PM' }, new Date('2027-01-13T17:00'))).toBe(true)
    // All day: over once the day is
    expect(isOver({ date: '2027-01-13' }, new Date('2027-01-13T23:59'))).toBe(false)
    expect(isOver({ date: '2027-01-13' }, new Date('2027-01-14T00:00'))).toBe(true)
  })
})

describe('conflicts: one person, two places', () => {
  const t = new Date('2027-01-13T08:00')
  const evs = byDate => flattenEvents(calDays(byDate), t)

  it('finds overlapping events for the same person', () => {
    const out = conflicts(evs({ '2027-01-14': [
      timed('Tori - Wrestling practice', '4:00 PM', '5:30 PM'),
      timed('Tori - Dentist appointment', '5:00 PM', '6:00 PM'),
    ] }), t)
    expect(out).toHaveLength(1)
    expect(out[0].a.person).toBe('Tori')
  })
  it('ignores different people, back-to-back events and next week', () => {
    expect(conflicts(evs({ '2027-01-14': [
      timed('Tori - Wrestling practice', '4:00 PM', '5:30 PM'),
      timed('Nova - Piano lesson', '4:30 PM', '5:00 PM'),
      timed('Tori - Dentist appointment', '5:30 PM', '6:00 PM'),
    ] }), t)).toHaveLength(0)
    expect(conflicts(evs({ '2027-01-25': [
      timed('Tori - Wrestling practice', '4:00 PM', '5:30 PM'),
      timed('Tori - Dentist appointment', '5:00 PM', '6:00 PM'),
    ] }), t)).toHaveLength(0)
  })
})

describe('dinner and prep reminders', () => {
  const recipes = [
    { id: 2, mealId: 'MSLOW1', name: 'Pot roast', category: 'Main', time: '480', method: 'Slow cooker', status: 'Tested', recipe: '' },
    { id: 3, mealId: 'MTHAW1', name: 'Chicken tacos', category: 'Main', time: '30', status: 'Tested', recipe: 'Thaw the chicken overnight. 1 lb chicken' },
    { id: 4, mealId: 'MQUICK', name: 'Quesadillas', category: 'Main', time: '15', status: 'Tested', kidPick: 'Yes' },
    { id: 5, mealId: 'MBIG01', name: 'Lasagna', category: 'Main', time: '120', status: 'Tested' },
  ]
  const data = dinners => ({ recipes, dinners })

  it('says when to start the slow cooker, urgently when close', () => {
    const plan = [{ date: '2027-01-13', name: 'Pot roast', mealId: 'MSLOW1' }]
    // 8 hours before 6 PM dinner = 10 AM
    const early = dinnerInfo(data(plan), [], new Date('2027-01-13T07:00'))
    expect(early.reminders[0]).toMatchObject({ when: 'today', text: 'Start the slow cooker by 10 AM', urgent: false })
    expect(dinnerInfo(data(plan), [], new Date('2027-01-13T09:00')).reminders[0].urgent).toBe(true)
    expect(dinnerInfo(data(plan), [], new Date('2027-01-13T10:31')).reminders).toHaveLength(0)
  })

  it("reminds the afternoon before to thaw tomorrow's dinner", () => {
    const plan = [{ date: '2027-01-14', name: 'Chicken tacos', mealId: 'MTHAW1' }]
    expect(dinnerInfo(data(plan), [], new Date('2027-01-13T13:00')).reminders).toHaveLength(0)
    expect(dinnerInfo(data(plan), [], new Date('2027-01-13T15:00')).reminders[0])
      .toMatchObject({ when: 'tonight', text: "Thaw for tomorrow's Chicken tacos", urgent: false })
    expect(dinnerInfo(data(plan), [], new Date('2027-01-13T18:00')).reminders[0].urgent).toBe(true)
  })

  it('knows eating out is not a recipe', () => {
    const d = dinnerInfo(data([{ date: '2027-01-13', name: 'Eating out' }]), [], new Date('2027-01-13T12:00'))
    expect(d.tonight.eatingOut).toBe(true)
  })

  it('suggests only quick dinners on a busy evening', () => {
    const t = new Date('2027-01-13T12:00')
    const evs = flattenEvents(calDays({ '2027-01-13': [timed('Tori - Wrestling practice', '5:00 PM', '6:30 PM')] }), t)
    const d = dinnerInfo(data([]), evs, t)
    expect(d.busy).toBe(true)
    expect(d.suggestions.map(r => r.name)).toEqual(expect.arrayContaining(['Quesadillas']))
    expect(d.suggestions.every(r => Number(r.time) <= 40)).toBe(true)
  })
})

describe('leave times', () => {
  const t = { time: '8:00 AM' }
  it('uses the time someone set', () => {
    expect(leaveBy(t, { depart: '06:45' })).toEqual({ time: '6:45 AM', estimated: false })
  })
  it('works it out from weigh-in, the drive and a 15 minute cushion', () => {
    expect(leaveBy(t, { drive: '45', weighIn: '07:30' })).toEqual({ time: '6:30 AM', estimated: true })
  })
  it('falls back to the calendar start time', () => {
    expect(leaveBy(t, { drive: '45' })).toEqual({ time: '7:00 AM', estimated: true })
  })
  it("says nothing when there's no drive time", () => {
    expect(leaveBy(t, {})).toBe(null)
    expect(leaveBy(t, null)).toBe(null)
  })
})

describe('tournaments', () => {
  const feed = calDays({ '2027-01-16': [allDay('Districts @ Central High School', { id: 'ev1' })] })
  const wrestling = [{ key: 'ev1', drive: '45', weighIn: '07:30' }]

  it('is "before" the day before, with a leave time', () => {
    const [x] = tournamentInfo({ calDays: feed, wrestling }, new Date('2027-01-15T18:00'))
    expect(x).toMatchObject({ dayIn: 1, today: false, state: 'before', name: 'Central tournament' })
    expect(x.leave.time).toBe('6:30 AM')
  })
  it('is "during" once it is time to leave on the day', () => {
    expect(tournamentInfo({ calDays: feed, wrestling }, new Date('2027-01-16T06:00'))[0].state).toBe('before')
    expect(tournamentInfo({ calDays: feed, wrestling }, new Date('2027-01-16T06:30'))[0].state).toBe('during')
  })
  it('counts packing across the family and each kid', () => {
    const packing = [
      { kid: 'Tori', item: 'Singlet' }, { kid: 'Nova', item: 'Headgear' },
      { kid: 'Family', item: 'Cooler', event: 'ev1' },
    ]
    const [x] = tournamentInfo({ calDays: feed, wrestling: [{ key: 'ev1', packedTori: 'Singlet' }], packing }, new Date('2027-01-15T18:00'))
    expect(x.prep).toEqual({ done: 1, total: 3 })
  })
})

describe('special days', () => {
  const at = iso => occasionOf([], new Date(iso))
  it('knows holidays and the start of each season', () => {
    setNow('2027-12-25T09:00')
    expect(at('2027-12-25T09:00')?.text).toBe('Merry Christmas!')
    setNow('2027-03-20T09:00')
    expect(at('2027-03-20T09:00')?.text).toBe('First day of spring')
    setNow('2027-06-21T09:00')
    expect(at('2027-06-21T09:00')?.text).toBe('First day of summer')
    setNow('2027-03-21T09:00')
    expect(at('2027-03-21T09:00')).toBe(null)
  })
  it('wishes a happy birthday by name', () => {
    const t = setNow('2027-01-13T09:00')
    const evs = flattenEvents(calDays({ '2027-01-13': [allDay("Nova's Birthday")] }), t)
    expect(occasionOf(evs, t).text).toBe('Happy Birthday, Nova!')
  })
})

describe('the whole picture and the screensaver', () => {
  it('heads the Today panel with the next thing in words', () => {
    const t = setNow('2027-01-13T14:30')
    const ctx = deriveContext({ calDays: calDays({ '2027-01-13': [timed('Tori - Wrestling practice', '4:00 PM', '5:30 PM')] }) }, [], t)
    expect(ctx.headline.text).toBe('Wrestling practice in 90 minutes')
    expect(ctx.next.title).toBe('Wrestling practice')
  })

  it('puts tomorrow\'s tournament and tonight\'s dinner on the screensaver', () => {
    const t = setNow('2027-01-15T13:00')
    const ctx = deriveContext({
      calDays: calDays({ '2027-01-16': [allDay('Districts @ Central High School', { id: 'ev1' })] }),
      wrestling: [{ key: 'ev1', drive: '45', weighIn: '07:30' }],
      dinners: [{ date: '2027-01-15', name: 'Tacos' }],
    }, [], t)
    const lines = saverMessages(ctx)
    expect(lines.length).toBeLessThanOrEqual(3)
    expect(lines[0]).toMatchObject({ id: 'tourney', text: 'Tournament tomorrow — leave by 6:30 AM' })
    expect(lines.map(l => l.text)).toContain('Tonight: Tacos')
  })

  it('shows "Dinner undecided" only in the late afternoon', () => {
    const lines = iso => { const t = setNow(iso); return saverMessages(deriveContext({}, [], t)).map(l => l.text) }
    expect(lines('2027-01-13T15:00')).toContain('Dinner undecided')
    expect(lines('2027-01-13T10:00')).not.toContain('Dinner undecided')
    expect(lines('2027-01-13T19:00')).not.toContain('Dinner undecided')
  })

  it('never shows more than three lines', () => {
    const t = setNow('2027-12-25T15:00')
    const ctx = deriveContext({
      calDays: calDays({ '2027-12-25': [allDay("Nova's Birthday"), timed('Tori - Dentist appointment', '3:30 PM', '4:00 PM')] }),
      chores: [{ id: 2, name: 'Gutters', dueDate: '2027-12-01' }, { id: 3, name: 'Filters', dueDate: '2027-12-25' }],
    }, [], t)
    expect(saverMessages(ctx).length).toBeLessThanOrEqual(3)
  })
})
