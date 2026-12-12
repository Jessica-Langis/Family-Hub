import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { getList, readData, MOCK_MODE, SCRIPTS } from './scripts'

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

// Reads are sent by POST and bundled (Phase 0.5): reads asked for in the
// same moment go out as ONE request, each still answered (or failed) on
// its own. The test backend records every request it gets.
describe('bundled reads', () => {
  const sent = () => globalThis.window.__mockRequests
  beforeEach(() => { globalThis.window = { __mockDelay: 1, __mockRequests: [] } })
  afterEach(() => { delete globalThis.window })

  it('sends reads asked for together as one request, answers in place', async () => {
    const [chores, plans, wishes] = await Promise.all([
      getList('mock://chores?type=chores'),
      getList('mock://chores?type=sunday_plans'),
      getList('mock://chores?type=tori_wishlist'),
    ])
    expect(sent()).toHaveLength(1)
    expect(sent()[0]).toMatchObject({ method: 'POST', type: 'bundle', reads: 3, read: true })
    expect(chores.length).toBeGreaterThan(0)
    expect(Array.isArray(plans) && Array.isArray(wishes)).toBe(true)
  })

  it('sends a lone read as a plain read, not a bundle', async () => {
    await getList('mock://chores?type=chores')
    expect(sent()).toHaveLength(1)
    expect(sent()[0]).toMatchObject({ method: 'POST', type: 'chores', read: true })
  })

  it('answers the same read asked twice at once with one read', async () => {
    const [a, b] = await Promise.all([getList('mock://chores?type=chores'), getList('mock://chores?type=chores')])
    expect(sent()).toHaveLength(1)
    expect(sent()[0].type).toBe('chores')
    expect(a).toEqual(b)
  })

  it('keeps reads with different settings apart', async () => {
    const [short, long] = await Promise.all([readData('mock://chores?type=upcoming&days=3'), readData('mock://chores?type=upcoming&days=9')])
    expect(sent()).toHaveLength(1)
    expect(short).toHaveLength(3)
    expect(long).toHaveLength(9)
  })

  it('a read asked for after the bundle went out is a new request', async () => {
    await getList('mock://chores?type=chores')
    await getList('mock://chores?type=chores')
    expect(sent()).toHaveLength(2)
  })

  it("one read failing in a bundle fails only that one, with the script's code", async () => {
    const [good, bad] = await Promise.allSettled([getList('mock://chores?type=chores'), getList('mock://chores?type=nonsense')])
    expect(sent()).toHaveLength(1)
    expect(good.status).toBe('fulfilled')
    expect(bad.status).toBe('rejected')
    expect(bad.reason.code).toBe('invalid')
  })

  it('a bundle that fails as a whole fails every read in it, and nothing else', async () => {
    globalThis.window.__mockFail = 'load'
    const results = await Promise.allSettled([getList('mock://chores?type=chores'), getList('mock://chores?type=bulletin')])
    expect(results.map(r => r.status)).toEqual(['rejected', 'rejected'])
    expect(results[0].reason.code).toBe('server')
    globalThis.window.__mockFail = ''
    await expect(getList('mock://chores?type=chores')).resolves.toBeTruthy()
  })

  it('never puts the session token in the address', async () => {
    await getList('mock://chores?type=chores&session=SECRET')
    expect(JSON.stringify(sent())).not.toMatch(/SECRET/)
  })

  it('splits more reads than one bundle can hold', async () => {
    const reads = Array.from({ length: 35 }, (_, i) => getList(`mock://chores?type=upcoming&days=${i + 1}`))
    await Promise.all(reads)
    expect(sent().map(r => r.reads || 1).sort((a, b) => a - b)).toEqual([5, 30])
  })
})
