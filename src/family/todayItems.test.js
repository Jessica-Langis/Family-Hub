import { describe, it, expect, afterEach } from 'vitest'
import { deriveContext } from './context'
import { todayItems } from './todayItems'
import { setNow, realTime } from '../test/helpers'

afterEach(realTime)

// A day with no bin reminder in the sample household
const NOW = '2027-01-14T10:00'
const task = (id, extra) => ({ id, uid: `T${id}`, name: `Task ${id}`, who: '', dueDate: '2027-01-14', done: false, ...extra })
const list = (data, me = '') => todayItems(deriveContext(data, [], setNow(NOW)), data, me)
const ids = items => items.map(i => i.id)

describe('what matters now', () => {
  it('is empty on a quiet day', () => {
    expect(list({})).toEqual([])
  })

  it('names due and overdue tasks, and keeps only two of them near the top', () => {
    const items = list({ chores: [task(1), task(2), task(3), task(4, { dueDate: '2027-01-10' }), task(5, { done: true })] })
    expect(items.filter(i => i.urgency > 5)).toHaveLength(2)
    expect(items).toHaveLength(4)
    expect(ids(items)).not.toContain('due-today')
    expect(ids(items)).not.toContain('task-T5')
  })

  it('shows a person their own and unclaimed tasks, and votes they have not cast', () => {
    const data = {
      chores: [task(1, { who: 'ava' }), task(2, { who: 'Mia' }), task(3)],
      polls: [{ id: 2, question: 'Pizza?', status: 'Open', votes: 'Ava=0', closes: '2027-01-16' }],
    }
    expect(ids(list(data, 'Ava')).sort()).toEqual(['task-T1', 'task-T3'])
    expect(ids(list(data, 'Mia'))).toContain('vote-2')
    expect(ids(list(data))).toContain('vote-2')
  })

  it('puts a vote closing today above an ordinary task, and drops closed or finished ones', () => {
    const polls = [
      { id: 2, question: 'Tonight?', status: 'Open', votes: '', closes: '2027-01-14' },
      { id: 3, question: 'Old', status: 'Closed', votes: '', closes: '2027-01-14' },
      { id: 4, question: 'Past', status: 'Open', votes: '', closes: '2027-01-13' },
    ]
    expect(ids(list({ polls, chores: [task(1)] }))).toEqual(['vote-2', 'task-T1'])
  })

  it('carries one note: pinned before new, never an old, dismissed or expired one', () => {
    const note = (row, extra) => ({ row, text: `Note ${row}`, who: 'Mom', date: '1/14/2027', ...extra })
    expect(ids(list({ bulletin: [note(1, { date: '1/2/2027' }), note(2, { dismissed: 'Yes' }), note(3, { expires: '2027-01-13' })] }))).toEqual([])
    expect(ids(list({ bulletin: [note(5), note(4, { pinned: 'Yes', date: '1/2/2027' })] }))).toEqual(['note-4'])
  })
})
