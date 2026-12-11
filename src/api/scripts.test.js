import { describe, it, expect, afterEach } from 'vitest'
import { getList } from './scripts'

// An { error } reply is a failed load, never an empty list (Phase 0.4,
// FRESH-2). Run against the test backend (mockBackend.js).
describe('getList', () => {
  afterEach(() => { delete globalThis.window })

  it('passes a list through', async () => {
    const rows = await getList('mock://chores?type=chores')
    expect(Array.isArray(rows) && rows.length > 0).toBe(true)
  })

  it('throws on an { error } reply, or when nothing gets through', async () => {
    globalThis.window = { __mockFail: 'load', __mockDelay: 1 }
    await expect(getList('mock://chores?type=chores')).rejects.toThrow(/mock failure/)
    globalThis.window.__mockFail = 'offline'
    await expect(getList('mock://chores?type=chores')).rejects.toThrow()
  })

  it('throws on an answer that is not a list', async () => {
    await expect(getList('mock://chores?type=nonsense')).rejects.toThrow()
  })
})
