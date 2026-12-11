import { describe, it, expect } from 'vitest'
import { categorize, shoppingItems, recentlyBought } from './shoppingRules'
import { mockFetch } from '../../api/mockBackend'

describe('shopping list', () => {
  it('files items by name', () => {
    expect(categorize('Milk')).toBe('Groceries')
    expect(categorize('Paper towels')).toBe('Household Essentials')
    expect(categorize('Dog food')).toBe('Pets')
    expect(categorize('Light bulbs')).toBe('Home & Hardware')
    expect(categorize('Birthday card')).toBe('Other')
  })

  it("joins the list with each item's details, whatever the case", () => {
    const rows = [{ item: 'milk', qty: '2', purchased: 'Yes', category: 'Groceries' }]
    const [milk, eggs] = shoppingItems(['Milk', 'Eggs'], rows)
    expect(milk).toMatchObject({ name: 'Milk', qty: '2', purchased: true })
    expect(eggs).toMatchObject({ name: 'Eggs', purchased: false, category: 'Groceries' })
  })

  it('lists recently bought items that are off the list, newest first', () => {
    const now = new Date('2027-01-13T12:00')
    const rows = [
      { item: 'Milk', purchasedAt: '2027-01-12T10:00:00' },
      { item: 'Eggs', purchasedAt: '2027-01-10T10:00:00' },
      { item: 'Bread', purchasedAt: '2026-11-01T10:00:00' }, // too long ago
      { item: 'Coffee', purchasedAt: '2027-01-11T10:00:00' }, // back on the list
    ]
    expect(recentlyBought(['coffee'], rows, now).map(r => r.item)).toEqual(['Milk', 'Eggs'])
  })
})

// The grocery list lives in the Shopping table (rows marked On List). The
// test backend must answer the way the Apps Script does.
describe('grocery list in the test backend', () => {
  const get = async () => (await mockFetch('mock://chores?type=grocery')).json()
  const post = async fields => {
    const body = new FormData()
    for (const [k, v] of Object.entries({ type: 'grocery', ...fields })) body.append(k, v)
    return (await mockFetch('mock://chores', { method: 'POST', body })).json()
  }

  it('adds, re-adds in any case, and removes', async () => {
    const before = await get()
    expect(before).toContain('Milk')
    await post({ action: 'add', item: 'Oat milk' })
    await post({ action: 'add', item: 'oat MILK' })
    let list = await get()
    expect(list.filter(n => n.toLowerCase() === 'oat milk')).toEqual(['Oat milk'])
    await post({ action: 'delete', item: 'OAT MILK' })
    list = await get()
    expect(list).not.toContain('Oat milk')
    expect(await post({ action: 'add', item: '  ' })).toHaveProperty('error')
  })
})
