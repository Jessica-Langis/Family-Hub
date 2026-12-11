import { fileURLToPath } from 'node:url'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

// Unit tests for the family rules (src/**/*.test.js). They run in Node on
// the family's own time zone, so date math — clock changes, midnight —
// is tested the way the kiosk actually experiences it.
process.env.TZ = 'America/Los_Angeles'

// The tests always run on the test backend (mockBackend.js), the same on
// every machine and on GitHub: the local .env files (real script address,
// home location) are never read here, and the network is switched off
// (src/test/setup.js), so no test can reach the real script.
export default defineConfig(env => mergeConfig(viteConfig(env), {
  envDir: fileURLToPath(new URL('./src/test/env', import.meta.url)),
  define: {
    __HOME_LAT__: '0',
    __HOME_LON__: '0',
  },
  test: {
    include: ['src/**/*.test.js'],
    environment: 'node',
    setupFiles: ['src/test/setup.js'],
    env: { TZ: 'America/Los_Angeles' },
  },
}))
