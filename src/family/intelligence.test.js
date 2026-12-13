import { describe, it, expect, afterEach } from 'vitest'
import { deriveContext } from './context'
import { setNow, realTime, allDay, timed, calDays } from '../test/helpers'
import { weekOutlook, prepTimeline, sundayDigest, recommendations, briefing } from './intelligence'

// The shared household rules: the week's character, preparation, the digest.
afterEach(realTime)
const ctxAt = (iso, byDate = {}, data = {}) => deriveContext({ calDays: calDays(byDate), ...data }, [], setNow(iso))
const wrestling = [{ key: 'ev1', drive: '45', weighIn: '07:30', driver: 'Dad' }]
// Nothing known yet but the driver: no leave time, no weigh-in
const sparse = [{ key: 'ev1', driver: 'Dad' }]
const feed = {
  '2027-01-13': [timed('Piano lesson', '3:00 PM', '4:00 PM')],
  '2027-01-14': [timed('Dentist', '9:00 AM', '10:00 AM'), timed('Soccer', '4:00 PM', '5:00 PM'), timed('Band', '6:00 PM', '7:00 PM'), timed('Church group', '7:30 PM', '8:30 PM')],
  '2027-01-16': [allDay('Districts @ Central High School', { id: 'ev1' })],
}

describe('the week outlook', () => {
  const days = weekOutlook(ctxAt('2027-01-13T09:00', feed, { wrestling }))
  it('is seven days from today', () => {
    expect(days).toHaveLength(7)
    expect(days[0].isToday).toBe(true)
    expect(days.map(d => d.date)[6]).toBe('2027-01-19')
  })
  it('tells busy, important and preparation days apart', () => {
    const [, thu, , sat] = days
    expect(thu.tags.busy).toBe(true)
    expect(thu.tags.important).toBe(false)
    expect(sat.tags.important).toBe(true)
    // The tournament needs getting ready for: the day before and the day of
    expect(days[2].tags.prep).toBe(true)     // Fri 15th
    expect(sat.tags.prep).toBe(true)
    // …which is not the same as busy
    expect(days[2].tags.busy).toBe(false)
  })
  it('gives each day one tone, the most notable first', () => {
    expect(days[3].tone).toBe('important')
    expect(days[2].tone).toBe('prep')
    expect(days[1].tone).toBe('busy')
    expect(days[5].tone).toBe('open')
  })
  it('notices free time on a day with room', () => {
    expect(days[5].free).toBe(true)
  })
})

describe('preparation timelines', () => {
  it('works back from a tournament and flags what is missing', () => {
    const [t] = prepTimeline(ctxAt('2027-01-13T09:00', feed, { wrestling: sparse }))
    expect(t.kind).toBe('tournament')
    const by = id => t.steps.find(s => s.id === id)
    expect(by('leave').missing).toBe(true)          // no leave time or drive known yet
    expect(by('weighin').missing).toBe(true)
    expect(by('driver').done).toBe(true)
    expect(by('pack').done).toBe(false)
    expect(by('leave').due < by('pack').due || by('driver').due < by('pack').due).toBe(true)
    expect(t.open.length).toBeGreaterThan(0)
    // A leave time worked out from the drive is shown, but still "to confirm"
    const [e] = prepTimeline(ctxAt('2027-01-13T09:00', feed, { wrestling }))
    expect(e.steps.find(s => s.id === 'leave')).toMatchObject({ missing: false, done: false })
    expect(e.steps.find(s => s.id === 'leave').label).toMatch(/~/)
  })
  it('only looks a week ahead, and leaves routine days alone', () => {
    expect(prepTimeline(ctxAt('2027-01-13T09:00', { '2027-01-30': [allDay('Districts @ Central High School', { id: 'ev1' })] }, { wrestling }))).toEqual([])
    expect(prepTimeline(ctxAt('2027-01-13T09:00', { '2027-01-14': [timed('Piano lesson', '3:00 PM', '4:00 PM')] }))).toEqual([])
  })
})

describe('the Sunday digest', () => {
  it('says the big days, the busiest day and what to get ready', () => {
    const d = sundayDigest(ctxAt('2027-01-10T18:00', feed, { wrestling }))
    expect(d.lines.join(' ')).toMatch(/Saturday/)
    expect(d.lines.join(' ')).toMatch(/Getting ready/)
    expect(d.outlook).toHaveLength(7)
  })
})

describe('recommendations and the briefing', () => {
  it('points at missing tournament details when it is close', () => {
    const r = recommendations(ctxAt('2027-01-14T09:00', feed, { wrestling: sparse }))
    expect(r.some(x => /leave/i.test(x.text))).toBe(true)
    expect(r.length).toBeLessThanOrEqual(3)
  })
  it('says the tournament first on tournament morning', () => {
    const b = briefing(ctxAt('2027-01-16T05:00', feed, { wrestling: [{ ...wrestling[0], depart: '06:30' }] }))
    expect(b.kicker).toMatch(/tournament/i)
    expect(b.text).toMatch(/Leave by/)
  })
  it('turns to tomorrow in the evening', () => {
    expect(briefing(ctxAt('2027-01-13T20:00', feed)).kicker).toBe('Tomorrow')
  })
})
