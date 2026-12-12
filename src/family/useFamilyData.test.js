import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { loadParts, reloadFamilyData, __test } from './useFamilyData'

// The shared store (Phase 0.4): out-of-order answers are dropped (DATA-4),
// a failed part keeps its last good value, and each part's last-success
// time is the true one (FRESH-1)
const later = (value, ms) => () => new Promise(r => setTimeout(() => r(value), ms))

describe('the shared store', () => {
  beforeEach(() => __test.reset())

  it('a slow older load never replaces a newer answer', async () => {
    __test.setLoader('dinners', later([{ name: 'old plan' }], 60))
    const slow = loadParts(['dinners'])          // a full refresh, started first
    __test.setLoader('dinners', later([{ name: 'tacos' }], 5))
    await loadParts(['dinners'])                  // a dinner just planned
    expect(__test.get().data.dinners).toEqual([{ name: 'tacos' }])
    await slow                                    // the old answer arrives last
    expect(__test.get().data.dinners).toEqual([{ name: 'tacos' }])
  })

  it('a failed load keeps the last good value, and its last-success time', async () => {
    __test.setLoader('chores', later([{ name: 'Mow' }], 1))
    await loadParts(['chores'])
    const { partAt } = __test.get().status
    const goodAt = partAt.chores
    expect(goodAt).toBeGreaterThan(0)

    __test.setLoader('chores', later(null, 1))    // an { error } reply comes back as null
    await new Promise(r => setTimeout(r, 5))
    await loadParts(['chores'])
    const { data, status } = __test.get()
    expect(data.chores).toEqual([{ name: 'Mow' }])
    expect(status.partAt.chores).toBe(goodAt)
    expect(status.failed.chores).toBe(true)
  })

  it('flags the calendar failing, and clears it once it loads', async () => {
    __test.setLoader('calDays', later(null, 1))
    await loadParts(['calDays'])
    expect(__test.get().status.calendarFailed).toBe(true)
    __test.setLoader('calDays', later([], 1))
    await loadParts(['calDays'])
    expect(__test.get().status.calendarFailed).toBe(false)
  })

  it('an older failure arriving late does not mark a newer success as failed', async () => {
    __test.setLoader('polls', later(null, 40))
    const slow = loadParts(['polls'])
    __test.setLoader('polls', later([{ q: 'Pizza?' }], 1))
    await loadParts(['polls'])
    await slow
    expect(__test.get().status.failed.polls).toBe(false)
    expect(__test.get().data.polls).toEqual([{ q: 'Pizza?' }])
  })
})

// Phase 0.5: a full refresh used to be 17 requests (13 parts, plus one per
// person's wishlist). It is now one bundled read.
describe('a full refresh', () => {
  beforeEach(() => { __test.reset(); globalThis.window = { __mockDelay: 1, __mockRequests: [] } })
  afterEach(() => { delete globalThis.window })

  it('asks the script once, for everything', async () => {
    await reloadFamilyData()
    const sent = globalThis.window.__mockRequests
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ method: 'POST', type: 'bundle', read: true, reads: 17 })
    const { data, status } = __test.get()
    expect(Object.keys(status.failed).filter(k => status.failed[k])).toEqual([])
    expect(Array.isArray(data.calDays) && Array.isArray(data.chores) && Array.isArray(data.grocery)).toBe(true)
    expect(Object.keys(data.wishlists).sort()).toEqual(['Dad', 'Mom', 'Nova', 'Tori'])
  })

  it('a part the script fails on is marked failed, and the rest still load', async () => {
    __test.setLoader('plans', async () => null)
    await loadParts(['plans', 'chores'])
    const { status, data } = __test.get()
    expect(status.failed.plans).toBe(true)
    expect(status.failed.chores).toBe(false)
    expect(Array.isArray(data.chores)).toBe(true)
  })
})
