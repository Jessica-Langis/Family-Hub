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
    // No home location, as on GitHub (no secrets there): the tests never
    // call the real weather service, and must pass without it
    env: { VITE_SKIP_AUTH: 'true', VITE_WEATHER_LAT: '', VITE_WEATHER_LON: '' },
  },
})
