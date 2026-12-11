import { describe, it, expect } from 'vitest'
import { TIERS, limitFor, isStale, asOfLabel, oldest } from './freshness'

// Honest freshness tiers (Phase 0.4, F-4)
const now = new Date(2027, 0, 13, 10, 0).getTime() // Wed Jan 13 2027, 10:00 AM
const min = 60 * 1000

describe('freshness tiers', () => {
  it('puts each kind of data in its tier', () => {
    expect(['calendar', 'calDays', 'dinners', 'departures'].map(limitFor)).toEqual(Array(4).fill(TIERS.soon))
    expect(['chores', 'shopping', 'polls', 'bulletin'].map(limitFor)).toEqual(Array(4).fill(TIERS.today))
    expect(['recipes', 'wishlists', 'adventures', 'watch'].map(limitFor)).toEqual(Array(4).fill(TIERS.slow))
    expect(limitFor('something new')).toBe(TIERS.today)
  })

  it('is stale only once past its tier, and never before anything loaded', () => {
    expect(isStale('calendar', now - 30 * min, now)).toBe(false)
    expect(isStale('calendar', now - 31 * min, now)).toBe(true)
    expect(isStale('chores', now - 119 * min, now)).toBe(false)
    expect(isStale('chores', now - 121 * min, now)).toBe(true)
    expect(isStale('recipes', now - 23 * 60 * min, now)).toBe(false)
    expect(isStale('recipes', now - 25 * 60 * min, now)).toBe(true)
    expect(isStale('calendar', 0, now)).toBe(false)
  })

  it('takes the oldest of several, ignoring never-loaded ones', () => {
    expect(oldest(now, now - 5 * min, 0)).toBe(now - 5 * min)
    expect(oldest(0, 0)).toBe(0)
  })
})

describe('"as of" labels', () => {
  it('says the time today, "yesterday", the weekday, then the date', () => {
    expect(asOfLabel(new Date(2027, 0, 13, 9, 42).getTime(), now)).toBe('as of 9:42 AM')
    expect(asOfLabel(new Date(2027, 0, 12, 21, 5).getTime(), now)).toBe('as of yesterday 9:05 PM')
    expect(asOfLabel(new Date(2027, 0, 10, 8, 0).getTime(), now)).toBe('as of Sun 8:00 AM')
    expect(asOfLabel(new Date(2027, 0, 3, 8, 0).getTime(), now)).toBe('as of Jan 3')
  })
})
