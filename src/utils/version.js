/* global __APP_VERSION__ */

// ── Is a newer version of the app published? ──────────────────────────
// Every build writes version.json next to the app (see vite.config.js).
// A screen that's been running since before the last deploy is on the
// old code; this notices that, every half hour and whenever the screen
// is woken. It only notices: nothing reloads. While a newer version is
// waiting, <html data-update-ready="…"> carries its version and an
// "fh-update-ready" event fires once. Reload the kiosk after each deploy
// (a safe automatic reload comes later).

export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
const EVERY_MS = 30 * 60 * 1000

// A published version that isn't this one, or null
export function newerVersion(published, running = APP_VERSION) {
  const v = published && typeof published.version === 'string' ? published.version.trim() : ''
  return v && v !== running ? v : null
}

async function check() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const v = newerVersion(await res.json())
    if (!v || document.documentElement.dataset.updateReady === v) return
    document.documentElement.dataset.updateReady = v
    console.info(`[Home Base] A newer version (${v}) is published; this screen is running ${APP_VERSION}. Reload to update.`)
    window.dispatchEvent(new CustomEvent('fh-update-ready', { detail: { version: v, running: APP_VERSION } }))
  } catch { /* offline: try again later */ }
}

export function startVersionCheck() {
  if (APP_VERSION === 'dev') return // the dev server has no version.json
  document.documentElement.dataset.appVersion = APP_VERSION
  setTimeout(check, 60 * 1000)
  setInterval(check, EVERY_MS)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
}
