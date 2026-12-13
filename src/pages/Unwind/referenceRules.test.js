import { describe, it, expect } from 'vitest'
import { searchReference, warrantyState } from './referenceRules'

const rows = [
  { title: 'Dishwasher', category: 'Appliance', room: 'Kitchen', model: 'DW80R5060US', details: 'Run the cleaner cycle every 3 months' },
  { title: 'Living room paint', category: 'Paint', room: 'Living room', details: 'Agreeable Gray SW 7029' },
  { title: 'Water heater', category: 'Appliance', room: 'Garage', model: 'XG40T06', maintenance: 'Flush yearly' },
]
describe('searching the reference', () => {
  it('finds by any word, anywhere on the entry', () => {
    expect(searchReference(rows, 'gray').map(r => r.title)).toEqual(['Living room paint'])
    expect(searchReference(rows, 'dw80').map(r => r.title)).toEqual(['Dishwasher'])
    expect(searchReference(rows, 'garage flush').map(r => r.title)).toEqual(['Water heater'])
    expect(searchReference(rows, 'nothing here')).toEqual([])
  })
  it('puts title matches first, and lists everything A–Z with no search', () => {
    expect(searchReference(rows, 'kitchen')[0].title).toBe('Dishwasher')
    expect(searchReference(rows, '').map(r => r.title)).toEqual(['Dishwasher', 'Living room paint', 'Water heater'])
  })
})
describe('warranties', () => {
  const today = new Date(2027, 0, 10)
  it('says expired, soon or active, and nothing without a date', () => {
    expect(warrantyState({ warranty: '2026-12-31' }, today).state).toBe('expired')
    expect(warrantyState({ warranty: '2027-02-15' }, today).state).toBe('soon')
    expect(warrantyState({ warranty: '2028-01-01' }, today).state).toBe('active')
    expect(warrantyState({}, today)).toBeNull()
  })
})
