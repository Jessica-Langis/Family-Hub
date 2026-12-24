import { describe, it, expect, afterEach } from 'vitest'
import { deriveContext } from './context'
import { setNow, realTime } from '../test/helpers'

afterEach(realTime)

const at = chores => deriveContext({ chores }, [], setNow('2026-12-24T09:00')).attention
const task = (name, more) => ({ id: name, name, dueDate: '2026-12-20', done: false, ...more })

describe('tasks in Needs Attention', () => {
  it('calls only a dated one-off task overdue', () => {
    const list = at([task('Return library books'), task('Trash', { frequency: 'Weekly' }), task('Gutters', { season: 'Fall' })])
    expect(list.find(a => a.id === 'overdue').text).toBe('Return library books is overdue')
  })

  it('keeps an overdue task below the things happening today', () => {
    const list = at([task('Return library books'), task('Sign form', { dueDate: '2026-12-24' })])
    expect(list.find(a => a.id === 'overdue').urgency).toBeLessThan(list.find(a => a.id === 'due-today').urgency)
  })

  it('drops a repeating task from due today once it is done', () => {
    const chore = task('Feed cat', { dueDate: '2026-12-24', frequency: 'Daily' })
    expect(at([chore]).some(a => a.id === 'due-today')).toBe(true)
    expect(at([{ ...chore, completedAt: '2026-12-24T08:00:00' }]).some(a => a.id === 'due-today')).toBe(false)
  })
})
