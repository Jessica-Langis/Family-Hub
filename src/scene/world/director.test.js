import { describe, it, expect, afterEach } from 'vitest'
import { deriveContext } from '../../family/context'
import { setNow, realTime, allDay, calDays } from '../../test/helpers'
import { direct, glanceView, saverView, wrestlingStage } from './director'

// What the living world shows for the family's day. Pure rules.
afterEach(realTime)

const ctxAt = (iso, byDate = {}, data = {}) => deriveContext({ calDays: calDays(byDate), ...data }, [], setNow(iso))
const wrestling = [{ key: 'ev1', drive: '45', weighIn: '07:30', driver: 'Dad', depart: '06:30' }]
const tourney = { '2027-01-16': [allDay('Districts @ Central High School', { id: 'ev1' })] }
const ids = d => d.props.map(p => p.id)

describe('the wrestling gear follows the plan', () => {
  it('appears on the porch a few days ahead, and not before', () => {
    expect(wrestlingStage(ctxAt('2027-01-12T10:00', tourney, { wrestling }))).toBeNull()      // 4 days out
    expect(wrestlingStage(ctxAt('2027-01-13T10:00', tourney, { wrestling })).stage).toBe('porch') // 3 days
  })
  it('moves to the truck as the planned departure nears, and goes after it', () => {
    expect(wrestlingStage(ctxAt('2027-01-16T04:30', tourney, { wrestling })).stage).toBe('porch')
    expect(wrestlingStage(ctxAt('2027-01-16T05:30', tourney, { wrestling })).stage).toBe('vehicle')
    expect(wrestlingStage(ctxAt('2027-01-16T06:45', tourney, { wrestling }))).toBeNull()
  })
  it('puts the bag, shoes and headgear where the stage says', () => {
    const porch = direct({ ctx: ctxAt('2027-01-15T10:00', tourney, { wrestling }) })
    expect(porch.dominant.id).toBe('wrestling')
    expect(porch.props.find(p => p.id === 'duffel').slot).toBe('porch-left')
    expect(ids(porch)).toEqual(expect.arrayContaining(['duffel', 'shoes', 'headgear']))
    const truck = direct({ ctx: ctxAt('2027-01-16T05:30', tourney, { wrestling }) })
    expect(truck.props.find(p => p.id === 'duffel').slot).toBe('vehicle-side')
    expect(truck.dominant.view).toBe('property')
    // After the planned departure: gone (the plan, not a claim about anyone's location)
    expect(ids(direct({ ctx: ctxAt('2027-01-16T07:00', tourney, { wrestling }) }))).not.toContain('duffel')
  })
})

describe('which activity leads', () => {
  it('is a calm day when nothing is going on, with only the porch basics', () => {
    const d = direct({ ctx: ctxAt('2027-01-13T10:00') })
    expect(d.dominant.id).toBe('everyday')
    expect(ids(d).sort()).toEqual(['bench', 'plant'])
  })
  it('puts the day before a tournament ahead of a birthday three days out, by significance', () => {
    const ctx = ctxAt('2027-01-15T10:00', tourney, { wrestling })
    const d = direct({ ctx, moments: { birthday: ['Nova'] } })
    expect(d.dominant.id).toBe('wrestling')
    expect(d.secondary).toContain('birthday')
    // the secondary one is drawn smaller
    expect(d.props.find(p => p.id === 'presents').scale).toBeLessThan(1)
  })
  it('shows luggage by the truck before a trip, and camping gear for camping', () => {
    expect(direct({ ctx: ctxAt('2027-01-13T10:00'), moments: { trip: { state: 'upcoming' } } }).props.find(p => p.id === 'luggage').slot).toBe('vehicle-side')
    expect(ids(direct({ ctx: ctxAt('2027-01-13T10:00'), moments: { trip: { state: 'upcoming', camping: true } } }))).toContain('camping')
  })
  it('dresses for a birthday, the holidays and movie night', () => {
    expect(ids(direct({ ctx: ctxAt('2027-01-13T10:00'), moments: { birthday: ['Tori'], bunting: true } }))).toEqual(expect.arrayContaining(['presents', 'balloons', 'cake']))
    const xmas = direct({ ctx: ctxAt('2027-12-10T10:00'), moments: { december: true } })
    expect(ids(xmas)).toContain('tree'); expect(xmas.decor.lights).toBe(true); expect(xmas.decor.wreath).toBe(true)
    expect(ids(direct({ ctx: ctxAt('2027-01-13T19:00'), moments: { movie: true } }))).toEqual(expect.arrayContaining(['popcorn', 'blanket']))
  })
  it('never puts two things in one place', () => {
    const d = direct({ ctx: ctxAt('2027-01-15T10:00', tourney, { wrestling }), moments: { birthday: ['Nova'], bunting: true, december: true, movie: true, ladder: true, paintCans: true } })
    const slots = d.props.map(p => p.slot)
    expect(new Set(slots).size).toBe(slots.length)
  })
  it('previews an activity by name', () => {
    expect(direct({ ctx: ctxAt('2027-01-13T10:00'), force: 'wrestling' }).dominant.id).toBe('wrestling')
    expect(direct({ ctx: ctxAt('2027-01-13T10:00'), force: 'relax' }).dominant.id).toBe('relax')
  })
})

describe('which view', () => {
  const quiet = direct({ ctx: ctxAt('2027-01-13T10:00') })
  const big = direct({ ctx: ctxAt('2027-01-15T10:00', tourney, { wrestling }) })
  it('keeps At a Glance on the wide view unless something big is on', () => {
    expect(glanceView(quiet)).toBe('neighborhood')
    expect(glanceView(big)).toBe('property')
  })
  it('lets the screensaver look closer, changing slowly', () => {
    const at = h => saverView(quiet, new Date(2027, 0, 13, h, 0))
    expect(new Set([at(8), at(8.2), at(8.4)]).size).toBe(1)  // steady within a slot
    const seen = new Set(Array.from({ length: 24 }, (_, i) => saverView(quiet, new Date(2027, 0, 13, 8, i * 8))))
    expect(seen).toEqual(new Set(['porch', 'property', 'neighborhood']))
    // a big day keeps returning to its own view
    const mine = Array.from({ length: 12 }, (_, i) => saverView(big, new Date(2027, 0, 13, 8, i * 8))).filter(v => v === big.dominant.view).length
    expect(mine).toBeGreaterThanOrEqual(5)
  })
})
