// ── What this particular screen is ────────────────────────────────────
// Two choices kept on the device (Settings, "This device"):
//   screen  'wall' (read from across the room), 'personal', or '' to guess
//   me      who usually uses it, or '' for everyone
const SCREEN = 'hb-screen'
const ME = 'hb-me'
const read = k => { try { return localStorage.getItem(k) || '' } catch { return '' } }
const write = (k, v) => {
  try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('hb-device'))
}

export const getScreenChoice = () => read(SCREEN)
export const setScreenChoice = v => { write(SCREEN, v); applyScreen() }
export const getMe = () => read(ME)
export const setMe = v => write(ME, v)

// A large touch screen is taken to be the one on the wall
const guessWall = () => !!window.matchMedia?.('(min-width: 1000px) and (min-height: 600px) and (pointer: coarse)').matches
export const isWall = () => {
  const c = getScreenChoice()
  return c ? c === 'wall' : guessWall()
}
export function applyScreen() {
  document.documentElement.dataset.screen = isWall() ? 'wall' : 'personal'
}
