import { describe, it, expect, vi, beforeEach } from 'vitest'

// Failed saves reach the caller, labelled so the app knows whether a
// retry can help (Phase 0.4, DATA-5)
// What the script answers next (a plain stub: vi.fn's own tracking of a
// rejected promise trips vitest's unhandled-rejection check)
let answerWith = () => {}
const calls = []
vi.mock('./scripts', async (orig) => ({
  ...(await orig()),
  SCRIPTS: { CHORES: 'mock://chores' },
  apiFetch: (...args) => { calls.push(args); return answerWith(...args) },
}))
const answer = {
  mockReturnValue: v => { answerWith = () => v },
  mockImplementation: fn => { answerWith = fn },
}
const { postForm, canRetry, saveMessage, SAVE_FAILED, SAVE_SHEET, SAVE_NOT_ALLOWED, SAVE_OUTDATED, SaveError, reportSaveFailure } = await import('./saving')

const reply = body => Promise.resolve({ json: () => Promise.resolve(body) })

describe('postForm', () => {
  beforeEach(() => { calls.length = 0 })

  it('resolves with the answer when the sheet took it', async () => {
    answer.mockReturnValue(reply({ status: 'ok', uid: 'T00001' }))
    await expect(postForm({ type: 'chores', action: 'add', name: 'Mow' })).resolves.toEqual({ status: 'ok', uid: 'T00001' })
    const fd = calls[0][1].body
    expect([fd.get('type'), fd.get('action'), fd.get('name')]).toEqual(['chores', 'add', 'Mow'])
  })

  it('throws on an { error } answer, keeping its code', async () => {
    answer.mockReturnValue(reply({ error: 'This changed on another device — reload and try again', code: 'changed' }))
    await expect(postForm({})).rejects.toMatchObject({ code: 'changed' })
    answer.mockReturnValue(reply({ error: 'The sheet had a problem: boom', code: 'server' }))
    await expect(postForm({})).rejects.toMatchObject({ code: 'server' })
  })

  it('labels an answer from an older script, with no code', async () => {
    answer.mockReturnValue(reply({ error: 'This changed on another device — reload and try again' }))
    await expect(postForm({})).rejects.toMatchObject({ code: 'changed' })
    answer.mockReturnValue(reply({ error: 'something odd' }))
    await expect(postForm({})).rejects.toMatchObject({ code: 'server' })
  })

  it('throws a network failure when nothing got through', async () => {
    answer.mockImplementation(() => Promise.reject(new Error('Request timed out')))
    const err = await postForm({}).catch(e => e)
    expect([err instanceof SaveError, err.code]).toEqual([true, 'network'])
  })

  it('throws when the answer is unreadable', async () => {
    answer.mockReturnValue(Promise.resolve({ json: () => Promise.reject(new SyntaxError('bad')) }))
    await expect(postForm({})).rejects.toMatchObject({ code: 'server' })
  })
})

describe('what a failed save says, and whether Retry is offered', () => {
  it('offers Retry only when sending again can help', () => {
    expect(['server', 'network', ''].map(c => canRetry(new SaveError('x', c)))).toEqual([true, true, true])
    expect(['changed', 'conflict', 'invalid', 'auth'].map(c => canRetry(new SaveError('x', c)))).toEqual([false, false, false, false])
  })

  it('one shared message for connection and server trouble; the reason otherwise', () => {
    expect(saveMessage(new SaveError('boom', 'server'))).toBe(SAVE_SHEET)
    expect(saveMessage(new SaveError('You need to have writer access to this calendar.', 'server'))).toBe(SAVE_NOT_ALLOWED)
    expect(saveMessage(new SaveError('Specified permissions are not sufficient', 'server'))).toBe(SAVE_NOT_ALLOWED)
    expect(saveMessage(new SaveError('unhandled: calendar_event/add', 'server'))).toBe(SAVE_OUTDATED)
    expect(saveMessage(new SaveError('timed out', 'network'))).toBe(SAVE_FAILED)
    expect(saveMessage(new SaveError('Two rows in shopping are both "Milk"', 'conflict'))).toMatch(/Two rows/)
    expect(saveMessage(new SaveError('x', 'auth'))).toMatch(/sign in/i)
  })

  it('reports to the shared bar, with Retry only when it can help', () => {
    const seen = []
    globalThis.window = { dispatchEvent: e => seen.push(e.detail) }
    globalThis.CustomEvent ||= class { constructor(type, init) { this.type = type; this.detail = init?.detail } }
    const retry = () => {}
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    reportSaveFailure(new SaveError('boom', 'server'), retry)
    reportSaveFailure(new SaveError('changed', 'changed'), retry)
    expect(seen[0]).toEqual({ message: SAVE_SHEET, retry })
    expect(seen[1].retry).toBeNull()
    delete globalThis.window
  })
})
