import { describe, it, expect } from 'vitest'
import { kindFor, eventTitle, pastEvents, isMine } from './add'

describe('what Add opens on', () => {
  it('follows the screen, and a picked day means an event', () => {
    expect(kindFor('glance')).toBe('grocery')
    expect(kindFor('lists')).toBe('todo')
    expect(kindFor('lists', { lastList: 'shopping' })).toBe('grocery')
    expect(kindFor('week')).toBe('dinner')
    expect(kindFor('wrestling')).toBe('event')
    expect(kindFor('glance', { day: '2027-01-02' })).toBe('event')
  })
})

describe('who an event is for', () => {
  it('writes names the way the app reads them, once', () => {
    expect(eventTitle(' Dentist ', [])).toBe('Dentist')
    expect(eventTitle('Dentist', ['Ava'])).toBe('Ava - Dentist')
    expect(eventTitle('Pick up Ava', ['Ava'])).toBe('Pick up Ava')
    expect(eventTitle('Dentist', ['Ava', 'Mia'])).toBe('Dentist (Ava & Mia)')
  })

  it('reads earlier events back into title, person and time', () => {
    const days = [{ events: [{ summary: 'Ava - Dentist', startTime: '3:30 PM' }, { summary: 'Recycling' }] }, { events: [{ summary: 'dentist' }] }]
    expect(pastEvents(days, ['Ava'])).toEqual([{ title: 'Dentist', who: 'Ava', start: '15:30' }, { title: 'Recycling', who: '', start: '' }])
  })

  it('marks only your own events', () => {
    expect(isMine({ person: 'Ava', title: 'Piano' }, 'Ava')).toBe(true)
    expect(isMine({ person: '', title: 'Dinner (Ava & Mia)' }, 'Mia')).toBe(true)
    expect(isMine({ person: 'Ava', title: 'Piano' }, '')).toBe(false)
  })
})
