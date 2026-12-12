import { describe, it, expect, afterEach } from 'vitest'
import { deriveContext } from '../family/context'
import { setNow, realTime, timed, allDay, calDays } from '../test/helpers'
import {
  collectionFor, heroFor, lightBucket, weatherKind, landscapeOf, particleKind, dayTag, COLLECTIONS, SHELF,
} from './almanac'

// What the briefing and the screensaver look like (Family Almanac):
// which of eight collections, which light, which weather, what the hero says.
afterEach(realTime)

// The family's day as the app reads it (family/context.js), at a moment
const ctxAt = (iso, byDate = {}, data = {}) => {
  const t = setNow(iso)
  return deriveContext({ calDays: calDays(byDate), ...data }, [], t)
}
const wrestling = [{ key: 'ev1', drive: '45', weighIn: '07:30', driver: 'Dad' }]

describe('which collection', () => {
  it('is everyday on an ordinary day', () => {
    const ctx = ctxAt('2027-01-13T10:00', { '2027-01-13': [timed('Piano lesson', '3:00 PM', '4:00 PM')] })
    expect(collectionFor(ctx)).toBe('everyday')
  })

  it("is birthday on someone's birthday — ahead of everything else", () => {
    const ctx = ctxAt('2027-01-13T09:00', { '2027-01-13': [allDay("Nova's Birthday")], '2027-01-14': [allDay('Districts @ Central High School', { id: 'ev1' })] }, { wrestling })
    expect(collectionFor(ctx)).toBe('birthday')
  })

  it('is wrestling the day before a tournament, and on the day until it is over', () => {
    const feed = { '2027-01-16': [allDay('Districts @ Central High School', { id: 'ev1' })] }
    expect(collectionFor(ctxAt('2027-01-15T14:00', feed, { wrestling }))).toBe('wrestling')
    expect(collectionFor(ctxAt('2027-01-16T07:00', feed, { wrestling }))).toBe('wrestling')
    // Two days ahead isn't "tomorrow's tournament" yet
    expect(collectionFor(ctxAt('2027-01-14T14:00', feed, { wrestling }))).not.toBe('wrestling')
  })

  it('is travel when a trip is within the week', () => {
    const ctx = ctxAt('2027-01-13T10:00', { '2027-01-17': [allDay('Cabin trip')] })
    expect(collectionFor(ctx)).toBe('travel')
    expect(collectionFor(ctxAt('2027-01-13T10:00', { '2027-01-25': [allDay('Cabin trip')] }))).not.toBe('travel')
  })

  it('is celebration on a holiday, a season start, or a party', () => {
    expect(collectionFor(ctxAt('2027-12-25T09:00'))).toBe('celebration')
    expect(collectionFor(ctxAt('2027-03-20T09:00'))).toBe('celebration')
    expect(collectionFor(ctxAt('2027-01-13T09:00', { '2027-01-13': [allDay('Grandma’s anniversary party')] }))).toBe('celebration')
  })

  it('is movie on a movie night, or a Friday evening that has room for one', () => {
    expect(collectionFor(ctxAt('2027-01-13T17:00', { '2027-01-13': [timed('Family Movie Night', '7:00 PM', '9:00 PM')] }))).toBe('movie')
    // 2027-01-15 is a Friday: nothing on this evening, after 3 PM
    expect(collectionFor(ctxAt('2027-01-15T16:00'))).toBe('movie')
  })

  it('is adventure when the family has planned one, or Sunday is open', () => {
    expect(collectionFor(ctxAt('2027-01-17T10:00', {}, { plans: [{ date: '2027-01-17', plan: 'Sledding' }] }))).toBe('adventure')
    // Saturday morning, Sunday wide open
    expect(collectionFor(ctxAt('2027-01-16T10:00'))).toBe('adventure')
  })

  it('is relaxation once an evening has nothing left on it', () => {
    // A Wednesday night, nothing left
    expect(collectionFor(ctxAt('2027-01-13T20:30', { '2027-01-13': [timed('Piano lesson', '3:00 PM', '4:00 PM')] }))).toBe('relaxation')
    // …but not while something's still to come
    expect(collectionFor(ctxAt('2027-01-13T17:30', { '2027-01-13': [timed('Piano lesson', '7:00 PM', '8:00 PM')] }))).toBe('everyday')
  })

  it('always names one of the eight', () => {
    for (const iso of ['2027-01-13T10:00', '2027-01-15T18:00', '2027-01-16T10:00', '2027-01-17T21:00', '2027-12-25T09:00']) {
      expect(COLLECTIONS).toContain(collectionFor(ctxAt(iso)))
    }
  })
})

describe('what the hero says', () => {
  it('names the tournament, when to leave, weigh-in and who is driving', () => {
    const ctx = ctxAt('2027-01-15T14:00', { '2027-01-16': [allDay('Districts @ Central High School', { id: 'ev1', location: 'Central High School, Wenatchee' })] }, { wrestling })
    const h = heroFor(ctx)
    expect(h.id).toBe('wrestling')
    expect(h.title).toBe("Tomorrow we're headed to Central High School.")
    expect(h.desc).toBe('Central tournament')
    expect(h.time).toMatch(/^Leave by /)
    expect(h.detail).toContain('Weigh-in 7:30 AM')
    expect(h.action).toMatchObject({ label: 'Tournament prep →', to: { tab: 'wrestling', intent: 'prep:ev1' } })
  })

  it('wishes a happy birthday by name', () => {
    const h = heroFor(ctxAt('2027-01-13T09:00', { '2027-01-13': [allDay("Nova's Birthday")] }))
    expect(h).toMatchObject({ id: 'birthday', title: 'Happy Birthday, Nova!' })
  })

  it('uses the day’s own headline for an ordinary day, with a way to see the day', () => {
    const ctx = ctxAt('2027-01-13T10:00', { '2027-01-13': [timed('Piano lesson', '3:00 PM', '4:00 PM')] })
    const h = heroFor(ctx)
    expect(h.title).toBe(ctx.headline.text)
    expect(h.action).toMatchObject({ to: { day: '2027-01-13' } })
  })

  it('points a movie night at the watch list, and an open day at planning one', () => {
    expect(heroFor(ctxAt('2027-01-15T16:00')).action.to).toEqual({ tab: 'unwind', intent: 'watch' })
    expect(heroFor(ctxAt('2027-01-16T10:00')).action.to).toEqual({ tab: 'outings', intent: 'plan-sunday' })
  })

  it('says a holiday even when another collection leads', () => {
    const ctx = ctxAt('2027-03-20T09:00', { '2027-03-20': [allDay('Cabin trip')] })
    expect(collectionFor(ctx)).toBe('travel')
    expect(heroFor(ctx).occasion).toBe('First day of spring')
  })

  it('has something to say for every collection, with no empty title', () => {
    for (const iso of ['2027-01-13T10:00', '2027-01-15T16:00', '2027-01-16T10:00', '2027-01-13T20:30', '2027-12-25T09:00']) {
      const h = heroFor(ctxAt(iso, { '2027-01-13': [timed('Piano lesson', '3:00 PM', '4:00 PM')] }))
      expect(h.title.length).toBeGreaterThan(0)
    }
  })
})

describe('the light, the weather and the season', () => {
  const sun = { rise: 7.5, set: 16.5 }  // a December day
  it('moves through the day', () => {
    const at = h => lightBucket({ ...sun, h })
    expect(at(3)).toBe('night')
    expect(at(7.2)).toBe('sunrise')
    expect(at(10)).toBe('morning')
    expect(at(13)).toBe('afternoon')
    expect(at(15.5)).toBe('sunset')
    expect(at(17)).toBe('sunset')   // just after the sun is down
    expect(at(19)).toBe('night')
  })

  it('reads the forecast words', () => {
    expect(weatherKind('Light Rain')).toBe('rain')
    expect(weatherKind('Snow Showers')).toBe('snow')
    expect(weatherKind('Chance Thunderstorms')).toBe('rain')
    expect(weatherKind('Patchy Fog')).toBe('fog')
    expect(weatherKind('Sunny and Windy')).toBe('wind')
    expect(weatherKind('Mostly Cloudy')).toBe('cloudy')
    expect(weatherKind('Mostly Sunny')).toBe('clear')
    expect(weatherKind('')).toBe('clear')
    expect(weatherKind('Sunny', 'snow')).toBe('snow')       // ?weather=snow preview
  })

  it('knows fall is autumn', () => {
    expect(landscapeOf('fall')).toBe('autumn')
    expect(landscapeOf('winter')).toBe('winter')
  })

  it('chooses what drifts through the scene', () => {
    expect(particleKind({ season: 'winter', weather: 'snow', light: 'noon' })).toBe('snow')
    expect(particleKind({ season: 'summer', weather: 'clear', light: 'night' })).toBe('firefly')
    expect(particleKind({ season: 'winter', weather: 'clear', light: 'night' })).toBe('star')
    expect(particleKind({ season: 'fall', weather: 'clear', light: 'morning' })).toBe('leaf')
    expect(particleKind({ season: 'spring', weather: 'cloudy', light: 'morning' })).toBe('petal')
    expect(particleKind({ season: 'winter', weather: 'clear', light: 'morning' })).toBe('none')
    expect(particleKind({ season: 'fall', weather: 'rain', light: 'morning' })).toBe('rain')
  })

  it('places every collection on the shelf of every season', () => {
    for (const c of COLLECTIONS) expect(SHELF.width[c]).toBeGreaterThan(0)
    for (const s of ['spring', 'summer', 'autumn', 'winter']) { expect(SHELF.left[s]).toBeGreaterThan(0); expect(SHELF.baseline[s]).toBeGreaterThan(0) }
  })
})

describe('the day cards', () => {
  it('says the big thing, the busy-ness, or that the day is open', () => {
    expect(dayTag({ events: [{ title: 'wrestling tournament', major: true, leave: '6:40 AM' }] })).toEqual({ text: 'Wrestling tournament · leave 6:40 AM', tone: 'major' })
    expect(dayTag({ events: [{ title: 'Dentist', routine: false, time: '3:30 PM' }, { title: 'Piano', routine: false, time: '5:00 PM' }] })).toEqual({ text: 'Busy · 2 events', tone: 'busy' })
    expect(dayTag({ events: [{ title: 'Wrestling practice', routine: true, time: '3:30 PM' }] })).toEqual({ text: 'Wrestling practice · 3:30 PM', tone: 'normal' })
    expect(dayTag({ events: [] })).toEqual({ text: 'Open day', tone: 'open' })
    expect(dayTag({ events: [], plan: 'Sledding' })).toEqual({ text: 'Sledding', tone: 'plan' })
  })
})
