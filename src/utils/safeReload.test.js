import { describe, it, expect, vi } from 'vitest'
import { reloadDecision, reloadIfSafe, actions, IDLE_MS } from './safeReload'

// When the screen may reload itself to a new version (Phase 0.6): only
// when nothing is being used, and only once per published version.
const calm = { version: 'abc123', idleMs: IDLE_MS + 1 }

describe('reloadDecision', () => {
  it('reloads an untouched screen once a newer version is waiting', () => {
    expect(reloadDecision(calm)).toEqual({ go: true })
  })

  it('does nothing when no newer version is waiting', () => {
    expect(reloadDecision({ ...calm, version: '' })).toMatchObject({ go: false })
  })

  it('waits for a pending save, however long the screen has been idle', () => {
    expect(reloadDecision({ ...calm, savesPending: 1 })).toMatchObject({ go: false, why: 'a save is pending' })
    expect(reloadDecision({ ...calm, savesPending: 3, saverShowing: true })).toMatchObject({ go: false })
  })

  it('waits while a form, dialog, picker or recipe is open — even under the screensaver', () => {
    expect(reloadDecision({ ...calm, openThing: 'something (overlay)' })).toMatchObject({ go: false, why: 'something (overlay) is open' })
    expect(reloadDecision({ ...calm, openThing: 'something (overlay)', saverShowing: true })).toMatchObject({ go: false })
  })

  it('waits while someone is typing', () => {
    expect(reloadDecision({ ...calm, typing: true })).toMatchObject({ go: false })
  })

  it('needs the screensaver, or 5 untouched minutes', () => {
    expect(reloadDecision({ version: 'v', idleMs: IDLE_MS - 1 })).toMatchObject({ go: false })
    expect(reloadDecision({ version: 'v', idleMs: IDLE_MS })).toEqual({ go: true })
    // The screensaver is showing: it counts as rest, however recent the last touch
    expect(reloadDecision({ version: 'v', idleMs: 1000, saverShowing: true })).toEqual({ go: true })
  })

  it('goes through as soon as the save and the form are both done', () => {
    const busy = { ...calm, savesPending: 1, openThing: 'something (overlay)' }
    expect(reloadDecision(busy).go).toBe(false)
    expect(reloadDecision({ ...busy, savesPending: 0 }).go).toBe(false)
    expect(reloadDecision({ ...busy, savesPending: 0, openThing: '' }).go).toBe(true)
  })

  it('reloads once per version, so a stale copy never loops', () => {
    const now = Date.now()
    expect(reloadDecision({ ...calm, now, lastReload: { version: 'abc123', at: now - 60_000 } })).toMatchObject({ go: false })
    // A different (newer) version goes through; so does the same one much later
    expect(reloadDecision({ ...calm, now, lastReload: { version: 'older', at: now - 60_000 } }).go).toBe(true)
    expect(reloadDecision({ ...calm, now, lastReload: { version: 'abc123', at: now - 7 * 3600_000 } }).go).toBe(true)
  })
})

describe('an update while the network is down', () => {
  it('does not reload until the site can be reached', async () => {
    const real = { ...actions }
    let online = false, reloads = 0
    actions.reachable = async () => online
    actions.reload = () => { reloads++ }
    const page = { documentElement: { dataset: { updateReady: 'next' } }, body: null, activeElement: null, querySelector: () => null }
    vi.stubGlobal('document', page)
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + IDLE_MS + 1000)
    expect(await reloadIfSafe()).toMatchObject({ go: false, why: 'the site can’t be reached' })
    online = true
    expect(await reloadIfSafe()).toMatchObject({ go: true })
    expect(reloads).toBe(1)
    clock.mockRestore()
    vi.unstubAllGlobals()
    Object.assign(actions, real)
  })
})
