import { describe, it, expect } from 'vitest'
import { seasonName, isDoneNow, groupTasks } from '../pages/Unwind/householdRules'
import { seasonOf } from '../utils/adventures'

// Seasons go by month: spring March–May, summer June–August, fall
// September–November, winter December–February. Household seasonal jobs
// and outing seasons must agree.
const EDGES = [
  ['2027-02-28', 'Winter'], ['2027-03-01', 'Spring'], ['2027-05-31', 'Spring'], ['2027-06-01', 'Summer'],
  ['2027-08-31', 'Summer'], ['2027-09-01', 'Fall'], ['2027-11-30', 'Fall'], ['2027-12-01', 'Winter'],
  ['2027-01-15', 'Winter'],
]

describe('seasons', () => {
  it.each(EDGES)('%s is %s for chores and for outings', (ds, season) => {
    const d = new Date(`${ds}T12:00`)
    expect(seasonName(d)).toBe(season)
    expect(seasonOf(d)).toBe(season)
  })

  it('counts a winter job done in January as done for the whole winter', () => {
    const task = { name: 'Clean gutters', season: 'Winter', completedAt: '2027-01-05T10:00:00' }
    expect(isDoneNow(task, new Date('2027-02-20T12:00'))).toBe(true)
    // …but not next winter
    expect(isDoneNow(task, new Date('2027-12-05T12:00'))).toBe(false)
  })

  it('counts a December job as this winter in February', () => {
    const task = { name: 'Clean gutters', season: 'Winter', completedAt: '2026-12-10T10:00:00' }
    expect(isDoneNow(task, new Date('2027-02-10T12:00'))).toBe(true)
  })

  it('keeps a seasonal job done until its season comes round again', () => {
    const task = { id: 2, name: 'Winterize sprinklers', season: 'Fall', completedAt: '2026-10-10T10:00:00' }
    // Done last fall: still counts through the summer…
    expect(groupTasks([task], new Date('2027-08-31T12:00')).completed).toHaveLength(1)
    // …and is due again from the first day of fall
    const fall = groupTasks([task], new Date('2027-09-01T12:00'))
    expect(fall.dueSoon[0].when).toBe('Fall job')
  })

  it('shows a seasonal job never done as coming back in its season', () => {
    const task = { id: 3, name: 'Winterize sprinklers', season: 'Fall' }
    expect(groupTasks([task], new Date('2027-08-15T12:00')).recurring[0].when).toBe('Comes back in fall')
  })
})
