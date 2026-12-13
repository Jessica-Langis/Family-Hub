import { describe, it, expect } from 'vitest'
import {
  lightBucket, weatherKind, particleKind, envState, uiPalette, uiVars, worldPalette, contrast, luminance,
} from './environment'

// The environment: one shared state for the world and the interface.

describe('the light, the weather and the particles', () => {
  const sun = { rise: 7.5, set: 16.5 } // a December day
  it('moves through the day', () => {
    const at = h => lightBucket({ ...sun, h })
    expect(at(3)).toBe('night')
    expect(at(7.2)).toBe('sunrise')
    expect(at(10)).toBe('morning')
    expect(at(13)).toBe('afternoon')
    expect(at(15.5)).toBe('sunset')
    expect(at(17)).toBe('sunset')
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
    expect(weatherKind('Sunny', 'snow')).toBe('snow') // ?weather=snow preview
  })

  it('chooses what drifts through the scene', () => {
    expect(particleKind({ season: 'winter', weather: 'snow', light: 'afternoon' })).toBe('snow')
    expect(particleKind({ season: 'summer', weather: 'clear', light: 'night' })).toBe('firefly')
    expect(particleKind({ season: 'winter', weather: 'clear', light: 'night' })).toBe('star')
    expect(particleKind({ season: 'fall', weather: 'clear', light: 'morning' })).toBe('leaf')
    expect(particleKind({ season: 'spring', weather: 'cloudy', light: 'morning' })).toBe('petal')
    expect(particleKind({ season: 'winter', weather: 'clear', light: 'morning' })).toBe('none')
    expect(particleKind({ season: 'fall', weather: 'rain', light: 'morning' })).toBe('rain')
  })
})

describe('the state', () => {
  const day = { e: 0.5, h: 12, rise: 7, set: 17 }, night = { e: -0.3, h: 23, rise: 7, set: 17 }
  it('is day mode in daylight and night mode after dark', () => {
    expect(envState({ sun: day, season: 'summer' }).mode).toBe('day')
    expect(envState({ sun: night, season: 'summer' }).mode).toBe('night')
  })
  it('lets a chosen appearance win', () => {
    expect(envState({ sun: day, season: 'summer', override: 'night' }).mode).toBe('night')
    expect(envState({ sun: night, season: 'summer', override: 'day' }).mode).toBe('day')
  })
})

describe('the interface palettes', () => {
  const seasons = ['winter', 'spring', 'summer', 'fall'], modes = ['day', 'night']
  for (const season of seasons) for (const mode of modes) {
    it(`${season} ${mode} is readable`, () => {
      for (const occasion of ['', 'birthday', 'holiday']) {
        const p = uiPalette({ season, mode, occasion })
        // All page backgrounds and form surfaces stay dark, even at noon.
        const vars = uiVars(p, mode)
        for (const surface of [p.bg, p.surface, p.surface2]) {
          expect(luminance(surface)).toBeLessThan(.08)
          for (const key of ['--muted', '--person-mom', '--person-dad']) {
            expect(contrast(vars[key], surface), key).toBeGreaterThanOrEqual(4.5)
          }
        }
        // Body text on the page and on cards
        expect(contrast(p.text, p.bg)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(p.text, p.surface)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(p.text, p.surface2)).toBeGreaterThanOrEqual(4.5)
        // Accents are used as text and icons on the cards and the page
        for (const k of ['accent', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'danger']) {
          expect(contrast(p[k], p.surface2), `${k} on secondary surface`).toBeGreaterThanOrEqual(4.5)
          expect(contrast(p[k], p.surface), `${k} on surface`).toBeGreaterThanOrEqual(4.5)
          expect(contrast(p[k], p.bg), `${k} on bg`).toBeGreaterThanOrEqual(4.5)
        }
        // Text on a filled accent button
        expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5)
        expect(contrast('#ffffff', p.dangerFill)).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
  it('swaps one accent for an occasion', () => {
    const base = uiPalette({ season: 'winter', mode: 'day' }), bday = uiPalette({ season: 'winter', mode: 'day', occasion: 'birthday' })
    expect(bday.accent).not.toBe(base.accent)
    expect(bday.text).toBe(base.text)
  })
  it('writes CSS variables for every token the pages use', () => {
    const v = uiVars(uiPalette({ season: 'fall', mode: 'night' }), 'night')
    for (const k of ['--bg', '--surface', '--surface2', '--border', '--accent', '--text', '--muted', '--danger', '--on-accent', '--page-bg']) expect(v[k]).toBeTruthy()
  })
})

describe('the world palette', () => {
  it('is darker at night than at noon, and greyer in rain', () => {
    const bright = c => c.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0)
    const noon = worldPalette({ season: 'summer', e: 0.8 }), dark = worldPalette({ season: 'summer', e: -0.3 })
    expect(bright(dark['--w-grass'])).toBeLessThan(bright(noon['--w-grass']) * 0.7)
    // Windows glow in the dark and not at noon
    expect(+dark['--w-glow']).toBeGreaterThan(0.8)
    expect(+noon['--w-glow']).toBe(0)
    const rain = worldPalette({ season: 'summer', e: 0.8, weather: 'rain' })
    expect(rain['--w-sky-top']).not.toBe(noon['--w-sky-top'])
  })
  it('covers winter ground with snow and gives every season its own leaves', () => {
    const w = worldPalette({ season: 'winter', e: 0.8 }), s = worldPalette({ season: 'summer', e: 0.8 })
    const g = c => c.match(/\d+/g).map(Number)
    expect(g(w['--w-grass'])[0]).toBeGreaterThan(g(s['--w-grass'])[0])
    const leaves = ['winter', 'spring', 'summer', 'fall'].map(season => worldPalette({ season, e: 0.8 })['--w-leaf'])
    expect(new Set(leaves).size).toBe(4)
  })
})
