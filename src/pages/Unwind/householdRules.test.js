import { describe, it, expect } from 'vitest'
import { lensOf, roomOf, LENSES } from './householdRules'

describe('the four kinds of household work', () => {
  it('sorts by what the task is, with no new fields', () => {
    expect(lensOf({ name: 'Take out the garbage', frequency: 'Weekly' })).toBe('Responsibilities')
    expect(lensOf({ name: 'Clean the dryer vent', category: 'Seasonal maintenance', frequency: 'Yearly' })).toBe('Maintenance')
    expect(lensOf({ name: 'Winterize the RV', season: 'Fall' })).toBe('Maintenance')
    expect(lensOf({ name: 'Paint the hallway', category: 'Home improvement', dueDate: '2027-03-01' })).toBe('Projects')
    expect(lensOf({ name: 'Build a shed', subtasks: '[ ] Permit|[ ] Slab' })).toBe('Projects')
    expect(lensOf({ name: 'Someday redo the bathroom', category: 'Home improvement' })).toBe('Someday')
    expect(lensOf({ name: 'Learn to bake bread' })).toBe('Someday')
    expect(lensOf({ name: 'Call the plumber', dueDate: '2027-01-12' })).toBe('Responsibilities')
  })
  it('only ever answers with one of the four', () => {
    for (const t of [{}, { name: 'x' }, { name: 'mow the lawn', frequency: 'Weekly' }, { name: 'fix gutters', dueDate: '2027-01-01' }]) expect(LENSES).toContain(lensOf(t))
  })
  it('reads the room from the words', () => {
    expect(roomOf({ name: 'Clean the dishwasher filter' })).toBe('Kitchen')
    expect(roomOf({ name: 'Mow the lawn' })).toBe('Yard')
    expect(roomOf({ name: 'Sort the toys', notes: 'in the garage' })).toBe('Garage')
    expect(roomOf({ name: 'Call Grandma' })).toBe('')
  })
})
