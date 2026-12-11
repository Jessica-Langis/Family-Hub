import { describe, it, expect, afterEach } from 'vitest'
import { getList, MOCK_MODE, SCRIPTS } from './scripts'

// The unit tests never depend on, or reach, the real script, whatever the
// local .env files say (vitest.config.js, src/test/env, src/test/setup.js)
describe('test setup', () => {
  it('runs on the test backend', () => {
    expect(MOCK_MODE).toBe(true)
    expect(Object.values(SCRIPTS).every(u => u.startsWith('mock://'))).toBe(true)
  })

  it('has no network', async () => {
    await expect(fetch('https://script.google.com/macros/s/x/exec')).rejects.toThrow(/no network/)
  })
})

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
