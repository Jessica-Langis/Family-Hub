import { defineConfig, devices } from '@playwright/test'

// Failure behaviour (e2e-failures/) on a real production build, with real
// sign-in gating. The script's address is a made-up one; each test answers
// for it, so nothing is ever sent to Google.
const PORT = 5182

export default defineConfig({
  testDir: 'e2e-failures',
  timeout: 60_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}/Family-Hub/`,
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
  },
  webServer: {
    command: `npx vite build --outDir dist-failures && npx vite preview --outDir dist-failures --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/Family-Hub/`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_SCRIPT_CHORES: 'https://script.invalid/exec', VITE_GOOGLE_CLIENT_ID: 'test-client' },
  },
})
