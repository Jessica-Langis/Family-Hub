import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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

export default defineConfig(({ command }) => {
  const version = command === 'build' ? BUILD_VERSION : 'dev'
  return {
    base: '/Family-Hub/',
    plugins: [react(), versionFile(version)],
    define: {
      __APP_VERSION__: JSON.stringify(version),
    },
  }
})
