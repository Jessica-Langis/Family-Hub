import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Home's location, rounded to 2 decimals (about 1 km) at build time.
// Vite copies every VITE_ value into the public site's code exactly as
// written, so the precise coordinates must never be read by the app
// directly: scripts.js uses these rounded constants instead. The weather
// forecast grid is 2.5 km, and sunrise/sunset barely move over 1 km, so
// nothing the family sees changes.
const round2 = v => (Number.isFinite(Number(v)) && String(v).trim() !== '' ? Math.round(Number(v) * 100) / 100 : 0)

// Which build this is: the commit on GitHub, or the time of a local build.
// Each build writes it to version.json and into the app, so a running
// screen can tell when a newer version has been published
// (src/utils/version.js).
const BUILD_VERSION = (process.env.GITHUB_SHA || '').slice(0, 12) || `local-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`

function versionFile(version) {
  return {
    name: 'home-base-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, builtAt: new Date().toISOString() }) + '\n' })
    },
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const version = command === 'build' ? BUILD_VERSION : 'dev'
  return {
    base: '/Family-Hub/',
    plugins: [react(), versionFile(version)],
    define: {
      __HOME_LAT__: JSON.stringify(round2(env.VITE_WEATHER_LAT)),
      __HOME_LON__: JSON.stringify(round2(env.VITE_WEATHER_LON)),
      __APP_VERSION__: JSON.stringify(version),
    },
  }
})
