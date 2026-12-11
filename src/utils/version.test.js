import { describe, it, expect } from 'vitest'
import { newerVersion } from './version'

describe('new version check', () => {
  it('notices a different published version', () => {
    expect(newerVersion({ version: 'b2c3d4' }, 'a1b2c3')).toBe('b2c3d4')
  })
  it('ignores the same version, and anything unreadable', () => {
    expect(newerVersion({ version: 'a1b2c3' }, 'a1b2c3')).toBe(null)
    expect(newerVersion({ version: ' ' }, 'a1b2c3')).toBe(null)
    expect(newerVersion(null, 'a1b2c3')).toBe(null)
    expect(newerVersion({ error: 'x' }, 'a1b2c3')).toBe(null)
  })
})
