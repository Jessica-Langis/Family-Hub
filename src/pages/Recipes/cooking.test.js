import { describe, it, expect } from 'vitest'
import { scaleLine, findTimers, timerName, clockText, curate } from './cooking'

describe('portions', () => {
  it('scales the amount and leaves the rest', () => {
    expect(scaleLine('2 cups flour', 2)).toBe('4 cups flour')
    expect(scaleLine('1 lb ground beef', 0.5)).toBe('½ lb ground beef')
    expect(scaleLine('1 cup sugar', 1.5)).toBe('1½ cups sugar')
    expect(scaleLine('salt to taste', 2)).toBe('salt to taste')
    expect(scaleLine('2 cups flour', 1)).toBe('2 cups flour')
  })
})
describe('timers', () => {
  it('finds the times in a step', () => {
    expect(findTimers('Simmer for 20 minutes, then rest 5 min')).toEqual([{ seconds: 1200, label: '20 min' }, { seconds: 300, label: '5 min' }])
    expect(findTimers('Bake 25-30 minutes')).toEqual([{ seconds: 1800, label: '30 min' }])
    expect(findTimers('Slow cook 6 hours')).toEqual([{ seconds: 21600, label: '6 hr' }])
    expect(findTimers('Stir until smooth')).toEqual([])
    expect(findTimers('')).toEqual([])
  })
  it('names a timer from its step, and shows a clock', () => {
    expect(timerName('Simmer: cook the sauce 20 minutes')).toBe('Simmer')
    expect(timerName('Bake until golden brown and bubbly')).toBe('Bake until golden')
    expect(clockText(75)).toBe('1:15')
    expect(clockText(3725)).toBe('1:02:05')
    expect(clockText(-3)).toBe('0:00')
  })
})
describe('the landing', () => {
  const r = (id, name, extra = {}) => ({ id, name, category: 'Main', ...extra })
  const recipes = [r(1, 'Chili', { kidPick: 'Yes', time: '60' }), r(2, 'Tacos', { time: '25' }), r(3, 'Soup', { status: 'Untested', time: '45' }), r(4, 'Pasta', { time: '20', kidPick: 'Yes' })]
  const dinners = [{ date: '2027-01-08', name: 'Tacos' }, { date: '2026-11-01', name: 'Soup' }, { date: '2027-01-12', name: 'Chili' }]
  const groups = curate(recipes, dinners, '2027-01-13')
  const ids = id => groups.find(g => g.id === id)?.items.map(x => x.name)
  it('lists recently cooked from past dinners, newest first, within four weeks', () => {
    expect(ids('recent')).toEqual(['Chili', 'Tacos'])
  })
  it('shows each recipe once, in the first group that wants it', () => {
    expect(ids('favorites')).toEqual(['Pasta'])      // Chili was already "recent"
    expect(ids('quick')).toBeUndefined()             // Tacos and Pasta are already shown
    expect(ids('new')).toEqual(['Soup'])
    const all = groups.flatMap(g => g.items.map(x => x.id))
    expect(new Set(all).size).toBe(all.length)
  })
  it('drops empty groups and copes with nothing', () => {
    expect(curate([], [], '2027-01-13')).toEqual([])
  })
})
