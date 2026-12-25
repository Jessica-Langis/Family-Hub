import { describe, it, expect, afterAll } from 'vitest'
import { mergeProfile, profileGap, applyHousehold, COLLECTION, PEOPLE, PACKING_LIBRARY } from './household'
import { SAMPLE_HOUSEHOLD } from '../test/sampleHousehold'

afterAll(() => applyHousehold(SAMPLE_HOUSEHOLD))
const full = { ...SAMPLE_HOUSEHOLD, peopleFrom: 'sheet', location: { lat: 1, lon: 1 } }
const bare = { people: [{ name: 'Mom', role: 'parent' }], peopleFrom: 'tabs', collection: null, packing: null, kidSuggestions: null, outingStarters: null, location: null }

describe('keeping what a device already knows', () => {
  it('takes the first answer as it is', () => {
    expect(mergeProfile(undefined, bare)).toBe(bare)
  })

  it('does not let an incomplete answer erase saved details', () => {
    expect(mergeProfile(full, bare)).toEqual(full)
  })

  it('takes new values, and empty ones given on purpose', () => {
    const next = mergeProfile(full, { ...full, collection: {}, outingStarters: [], packing: [['Tent', 'Pack', 'T']] })
    applyHousehold(next)
    expect(COLLECTION.dow).toBeNull()
    expect(next.outingStarters).toEqual([])
    expect(PACKING_LIBRARY.map(p => p.item)).toEqual(['Tent'])
    expect(PEOPLE).toEqual(full.people.map(p => p.name))
  })

  it('says what is missing, and nothing when all is there', () => {
    expect(profileGap(undefined)).toMatch(/haven’t loaded/)
    expect(profileGap(bare)).toMatch(/names, packing list, bin night, home location/)
    expect(profileGap(full)).toBe('')
  })
})
