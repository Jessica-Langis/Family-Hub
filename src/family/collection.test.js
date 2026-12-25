import { describe, it, expect, afterEach } from 'vitest'
import { collectionOn, binsOutAt } from './collection'
import { deriveContext, saverMessages } from './context'
import { sundayDigest } from './intelligence'
import { direct } from '../scene/world/director'
import { setNow, realTime, allDay, calDays } from '../test/helpers'

afterEach(realTime)

describe('garbage and recycling night', () => {
  it('is every Monday, with recycling every other week from Dec 21, 2026', () => {
    expect(collectionOn('2026-12-21')).toMatchObject({ garbage: true, recycling: true, label: 'Garbage and recycling' })
    expect(collectionOn('2026-12-28')).toMatchObject({ garbage: true, recycling: false, label: 'Garbage' })
    expect(collectionOn('2027-01-04').recycling).toBe(true)
    // Across the March DST change and a year out
    expect(collectionOn('2027-03-15').recycling).toBe(true)
    expect(collectionOn('2027-12-20').recycling).toBe(true)
    expect(collectionOn('2027-12-27').recycling).toBe(false)
    expect(collectionOn('2026-12-22')).toBeNull()
    expect(collectionOn('2026-12-20')).toBeNull()
  })

  it('needs attention all Monday, once, even with a garbage event on the calendar', () => {
    const t = setNow('2026-12-21T18:00')
    const ctx = deriveContext({ calDays: calDays({ '2026-12-21': [allDay('Garbage night')], '2026-12-22': [allDay('Trash pickup')] }) }, [], t)
    const bins = ctx.attention.filter(a => a.id === 'garbage')
    expect(bins).toHaveLength(1)
    expect(bins[0]).toMatchObject({ text: 'Garbage and recycling out tonight', urgency: 78 })
    expect(deriveContext({}, [], setNow('2026-12-28T09:00')).attention.find(a => a.id === 'garbage')).toMatchObject({ text: 'Garbage out tonight', urgency: 60 })
  })

  it('stays all Tuesday as collection day, low priority, once', () => {
    const at = (iso, data = {}) => deriveContext(data, [], setNow(iso)).attention.filter(a => a.id === 'garbage')
    expect(at('2026-12-22T00:30')).toEqual([expect.objectContaining({ text: 'Garbage and recycling collection today', urgency: 25 })])
    expect(at('2026-12-29T21:00')).toEqual([expect.objectContaining({ text: 'Garbage collection today' })])
    expect(at('2026-12-22T09:00', { calDays: calDays({ '2026-12-22': [allDay('Trash pickup')] }) })).toHaveLength(1)
    expect(at('2026-12-23T09:00')).toHaveLength(0)
  })

  it('is on the screensaver Monday evening and all Tuesday, once', () => {
    // As the screensaver asks: nothing from Needs Attention
    const lines = iso => { const ctx = deriveContext({}, [], setNow(iso)); return saverMessages({ ...ctx, attention: [] }).filter(l => /out tonight|collection today/.test(l.text)) }
    expect(lines('2026-12-21T17:30')).toEqual([expect.objectContaining({ id: 'collection', text: 'Garbage and recycling out tonight' })])
    expect(lines('2026-12-28T21:00')).toEqual([expect.objectContaining({ text: 'Garbage out tonight' })])
    expect(lines('2026-12-21T14:00')).toHaveLength(0)
    expect(lines('2026-12-22T07:00')).toEqual([expect.objectContaining({ text: 'Garbage and recycling collection today' })])
    expect(lines('2026-12-29T19:00')).toEqual([expect.objectContaining({ text: 'Garbage collection today' })])
    expect(lines('2026-12-23T19:00')).toHaveLength(0)
    // Given Needs Attention too, still one line for the night
    const full = saverMessages(deriveContext({}, [], setNow('2026-12-21T18:00')))
    expect(full.filter(l => /out tonight/.test(l.text))).toHaveLength(1)
  })

  it('puts the bins out in the scene from Monday evening until Wednesday morning', () => {
    const out = iso => !!binsOutAt(new Date(iso))
    expect(out('2026-12-21T16:59')).toBe(false)
    expect(out('2026-12-21T17:00')).toBe(true)
    expect(out('2026-12-22T00:30')).toBe(true)
    expect(out('2026-12-22T23:59')).toBe(true)
    expect(out('2026-12-23T04:59')).toBe(true)
    expect(out('2026-12-23T05:00')).toBe(false)
    expect(out('2026-12-20T20:00')).toBe(false)
  })

  it('draws the green garbage bin every week and the blue recycling bin every other', () => {
    const bins = iso => {
      const t = setNow(iso), b = binsOutAt(t)
      return direct({ ctx: deriveContext({}, [], t), moments: b ? { binNight: b } : {}, now: t }).props.filter(p => /bin/i.test(p.id)).map(p => p.id)
    }
    expect(bins('2026-12-22T12:00')).toEqual(['bins'])        // recycling week: both
    expect(bins('2026-12-29T12:00')).toEqual(['garbageBin'])  // garbage only
    expect(bins('2026-12-30T12:00')).toEqual([])
  })

  it('is in the Sunday digest for the week ahead', () => {
    const lines = iso => sundayDigest(deriveContext({}, [], setNow(iso))).lines.filter(l => /night$/.test(l))
    expect(lines('2026-12-20T18:00')).toEqual(['Garbage and recycling: Monday night'])
    expect(lines('2026-12-27T18:00')).toEqual(['Garbage: Monday night'])
  })
})
