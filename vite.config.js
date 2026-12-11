import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Home's location, rounded to 2 decimals (about 1 km) at build time.
// Vite copies every VITE_ value into the public site's code exactly as
// written, so the precise coordinates must never be read by the app
// directly: scripts.js uses these rounded constants instead. The weather
// forecast grid is 2.5 km, and sunrise/sunset barely move over 1 km, so
// nothing the family sees changes.
const round2 = v => (Number.isFinite(Number(v)) && String(v).trim() !== '' ? Math.round(Number(v) * 100) / 100 : 0)

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    base: '/Family-Hub/',
    plugins: [react()],
    define: {
      __HOME_LAT__: JSON.stringify(round2(env.VITE_WEATHER_LAT)),
      __HOME_LON__: JSON.stringify(round2(env.VITE_WEATHER_LON)),
    },
  }
})
