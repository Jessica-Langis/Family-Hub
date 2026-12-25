import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('./scripts', () => ({ SCRIPTS: {}, apiFetch: vi.fn() }))
const { removeLater, undoLast, cancelRemoval, flushRemovals, latestRemoval, UNDO_MS } = await import('./undo')
const { savesPending } = await import('./saving')

describe('undo a removal', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(async () => { flushRemovals(); await vi.runAllTimersAsync(); vi.useRealTimers() })

  it('sends nothing until the time is up', async () => {
    const commit = vi.fn()
    removeLater({ keys: ['a:1'], label: 'One', commit })
    expect(savesPending()).toBe(1)
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1)
    expect(commit).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(savesPending()).toBe(0)
  })

  it('Undo takes back the latest and never sends it; the earlier one stays', async () => {
    const first = vi.fn(), second = vi.fn()
    removeLater({ keys: ['a:1'], label: 'One', commit: first })
    removeLater({ keys: ['a:2'], label: 'Two', commit: second })
    undoLast()
    expect(latestRemoval().label).toBe('One')
    await vi.advanceTimersByTimeAsync(UNDO_MS)
    expect(first).toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()
    expect(savesPending()).toBe(0)
  })

  it('adding it again cancels the removal, and leaving sends the rest', async () => {
    const gone = vi.fn(), kept = vi.fn()
    removeLater({ keys: ['shopping:Milk'], label: 'Milk', commit: kept })
    removeLater({ keys: ['a:3'], label: 'Three', commit: gone })
    cancelRemoval('shopping:Milk')
    flushRemovals()
    await vi.advanceTimersByTimeAsync(0)
    expect(gone).toHaveBeenCalled()
    expect(kept).not.toHaveBeenCalled()
    expect(savesPending()).toBe(0)
  })
})
