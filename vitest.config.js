import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

// Unit tests for the family rules (src/**/*.test.js). They run in Node on
// the family's own time zone, so date math — clock changes, midnight —
// is tested the way the kiosk actually experiences it.
process.env.TZ = 'America/Los_Angeles'

export default defineConfig(env => mergeConfig(viteConfig(env), {
  test: {
    include: ['src/**/*.test.js'],
    environment: 'node',
    env: { TZ: 'America/Los_Angeles' },
  },
}))
