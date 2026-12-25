import { defineConfig, devices } from '@playwright/test'

// Browser tests (e2e/): the real app on the test backend (mock data, no
// sign-in, nothing sent to Google). A dev server is started on its own
// port, so one already running on 5180 isn't disturbed.
const PORT = 5181

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/Family-Hub/`,
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'kiosk', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/Family-Hub/`,
    reuseExistingServer: false,
    timeout: 60_000,
    // The test backend's household has no home location, so the tests
    // never call the real weather service
    env: { VITE_SKIP_AUTH: 'true' },
  },
})
