// ── Local dev bypass (see AuthGate.jsx) ──
// Dev-only, gated on import.meta.env.DEV so it's structurally inert in a
// production build. When on, every SCRIPTS.* base below points at the
// in-memory mock backend instead of a real GAS deployment — see
// apiFetch() further down and mockBackend.js — regardless of whatever is
// (or isn't) set in .env. That means turning this on always fully
// disconnects from the real calendar/spreadsheets, even if real script
// URLs happen to be configured too.
export const MOCK_MODE = import.meta.env.DEV && import.meta.env.VITE_SKIP_AUTH === 'true'

// ── Google Apps Script endpoints ──
// Real values come from build-time env vars (see .env.example) so the
// actual deployment URLs never land in the git repo. Vite inlines these
// into the built JS bundle at build time — that part is unavoidable for a
// client-only app calling GAS directly (anyone can still view-source the
// live site), but they're at least not sitting in source control / repo
// history for anyone browsing GitHub to find.
// (The grocery list used to have its own script; it's in this one now.)
export const SCRIPTS = MOCK_MODE ? {
  CHORES:  'mock://chores',
} : {
  CHORES:  import.meta.env.VITE_SCRIPT_CHORES  || '',
}

// ── Weather config (National Weather Service, no key required) ──
// Home's location comes from VITE_WEATHER_LAT/LON, but rounded to about
// 1 km at build time (see vite.config.js): never read those env values
// here, or Vite would copy the precise ones into the public site.
/* global __HOME_LAT__, __HOME_LON__ */
export const WEATHER_CONFIG = {
  lat:      Number(__HOME_LAT__) || 0,
  lon:      Number(__HOME_LON__) || 0,
  timezone: import.meta.env.VITE_WEATHER_TZ || 'America/Los_Angeles',
}

if (import.meta.env.DEV && !MOCK_MODE) {
  const missing = Object.entries(SCRIPTS).filter(([, v]) => !v).map(([k]) => `VITE_SCRIPT_${k}`)
  if (!WEATHER_CONFIG.lat || !WEATHER_CONFIG.lon) missing.push('VITE_WEATHER_LAT/VITE_WEATHER_LON')
  if (missing.length) {
    console.warn(`[scripts.js] Missing env vars: ${missing.join(', ')} — copy .env.example to .env and fill in real values.`)
  }
}
if (MOCK_MODE) {
  console.info('[scripts.js] VITE_SKIP_AUTH is on — running fully offline against mock data, no calendar/spreadsheet connection.')
}

// ── Auth session (Google Sign-In gate) ──
// The GAS backend now rejects any request without a valid ?session= token
// (see chores_gas_script.gs's checkSession/createSession). The session is
// issued once by verify_token and lasts 30 days — long enough that the
// At a Glance kiosk screen only needs a fresh sign-in monthly, not hourly.
const SESSION_KEY = 'fh_session'

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.token || !parsed?.expiresAt) return null
    if (new Date(parsed.expiresAt) <= new Date()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function storeSession({ token, expiresAt, email }) {
  const value = { token, expiresAt, email }
  localStorage.setItem(SESSION_KEY, JSON.stringify(value))
  return value
}

export function clearStoredSession() {
  localStorage.removeItem(SESSION_KEY)
}

// ── Response → array ──
// List endpoints answer with a bare array, but older script versions
// wrapped it ({ result | items | data: [...] }). Anything else is empty.
export function toArr(d) {
  if (Array.isArray(d)) return d
  if (d && Array.isArray(d.result)) return d.result
  if (d && Array.isArray(d.items))  return d.items
  if (d && Array.isArray(d.data))   return d.data
  return []
}

// ── Reads: by POST, and several at once (Phase 0.5) ────────────────────
// Every read is sent by POST with the session token in the body, so the
// token never appears in a URL (or the script's logs). Reads asked for in
// the same moment — a refresh of everything, or a tab opening three
// tables — are collected for a few milliseconds and sent as ONE bundled
// request: one script run and one session check instead of one each.
//
// readData('<script url>?type=chores') resolves the answer or throws (an
// { error, code } answer throws, with `code` on the error). Two reads
// asking for exactly the same thing before the bundle is sent share one
// answer; a read asked for after that is a new request, so one made after
// a save always sees the save.
const BATCH_MS = 25
const BATCH_MAX = 30 // the script refuses more than this in one bundle
let pendingReads = new Map() // key → { base, spec, waiters: [{ resolve, reject }] }
let flushTimer = 0

function readError(d, fallback) {
  const e = new Error(d?.error || fallback)
  if (d?.code) e.code = d.code
  return e
}

export function readData(url) {
  const [base, qs = ''] = url.split('?')
  const spec = Object.fromEntries(new URLSearchParams(qs))
  // The session travels in the body, not the address
  delete spec.session
  const key = base + '|' + JSON.stringify(Object.keys(spec).sort().map(k => [k, spec[k]]))
  return new Promise((resolve, reject) => {
    let entry = pendingReads.get(key)
    if (!entry) { entry = { base, spec, waiters: [] }; pendingReads.set(key, entry) }
    entry.waiters.push({ resolve, reject })
    if (!flushTimer) flushTimer = setTimeout(flushReads, BATCH_MS)
  })
}

function flushReads() {
  flushTimer = 0
  const entries = [...pendingReads.values()]
  pendingReads = new Map()
  const byBase = new Map()
  entries.forEach(en => { if (!byBase.has(en.base)) byBase.set(en.base, []); byBase.get(en.base).push(en) })
  byBase.forEach((list, base) => {
    for (let i = 0; i < list.length; i += BATCH_MAX) sendReads(base, list.slice(i, i + BATCH_MAX))
  })
}

async function sendReads(base, list) {
  const settle = (en, d) => en.waiters.forEach(w => (d && d.error ? w.reject(readError(d, 'read failed')) : w.resolve(d)))
  try {
    const fd = new FormData()
    fd.append('action', 'read')
    if (list.length === 1) {
      Object.entries(list[0].spec).forEach(([k, v]) => fd.append(k, v))
    } else {
      fd.append('type', 'bundle')
      fd.append('reads', JSON.stringify(list.map(en => en.spec)))
    }
    // A bundle runs its reads one after another in one script run, so it may
    // take longer than a single read (which keeps the usual 20 seconds)
    const d = await apiFetch(base, { method: 'POST', body: fd, timeoutMs: list.length > 1 ? 45000 : undefined }).then(r => r.json())
    if (list.length === 1) return settle(list[0], d)
    // The whole bundle refused (not signed in, a bad request): every read failed
    if (!d || d.error || !Array.isArray(d.results) || d.results.length !== list.length) {
      throw readError(d, 'unexpected response')
    }
    list.forEach((en, i) => settle(en, d.results[i]))
  } catch (e) {
    list.forEach(en => en.waiters.forEach(w => w.reject(e)))
  }
}

// A list from the script, or a throw: an { error } reply (or anything
// that isn't a list) is a failed load, never an empty list (Phase 0.4)
export async function getList(url) {
  const d = await readData(url)
  if (Array.isArray(d)) return d
  if (d && !d.error && [d.result, d.items, d.data].some(Array.isArray)) return toArr(d)
  throw new Error(d?.error || 'unexpected response')
}

// ── One-time request IDs ──
// Sent with every add (as `rid`), so a submission that's sent twice — a
// retry after a timeout, a second tap on Save — is added once: the script
// answers a repeat with the first result. A form keeps one for as long as
// it's open; anything else makes a new one per add.
export function requestId() {
  try { if (crypto?.randomUUID) return crypto.randomUUID() } catch { /* older browser */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

// ── Shared fetch wrapper ──
// GAS web apps occasionally hang instead of erroring — without a timeout a
// stuck request just leaves the UI spinning forever with no way to recover.
// 20s is generous (GAS cold starts can be slow) but guarantees callers
// eventually get an error they can show/retry instead of an endless spinner.
const DEFAULT_TIMEOUT_MS = 20000

export async function apiFetch(url, options = {}) {
  // In mock mode, every SCRIPTS.* base is a mock:// URL (see above) — hand
  // off to the in-memory mock backend instead of touching the network at
  // all. No session juggling, no timeout, no real GAS/calendar/sheet ever
  // gets called.
  if (MOCK_MODE) {
    const { mockFetch } = await import('./mockBackend')
    return mockFetch(url, options)
  }

  // Auto-attach the session token to every request so individual call
  // sites throughout the app don't each need to remember to do it.
  const session = getStoredSession()
  let finalUrl = url
  const finalOptions = { ...options }
  if (session) {
    if (finalOptions.body instanceof FormData) {
      finalOptions.body.append('session', session.token)
    } else {
      const sep = finalUrl.includes('?') ? '&' : '?'
      finalUrl = `${finalUrl}${sep}session=${encodeURIComponent(session.token)}`
    }
  }

  // An add carrying a request ID is safe to send again (the script answers
  // a repeat with the first result), so one that times out or can't get
  // through is retried once
  const canRetry = finalOptions.body instanceof FormData && finalOptions.body.has('rid')
  for (let attempt = 0; ; attempt++) {
    try {
      return await sendOnce(finalUrl, finalOptions)
    } catch (e) {
      if (!canRetry || attempt >= 1 || /^API error 4/.test(e.message)) throw e
    }
  }
}

async function sendOnce(finalUrl, finalOptions) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), finalOptions.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  try {
    const res = await fetch(finalUrl, { ...finalOptions, signal: finalOptions.signal ?? controller.signal })
    if (!res.ok) throw new Error(`API error ${res.status}: ${finalUrl}`)
    // GAS always answers HTTP 200 even when our own auth gate rejects a
    // request, so peek at the body for that case and force a re-login
    // rather than letting callers silently render empty data.
    res.clone().json().then(body => {
      if (body && body.authRequired) {
        clearStoredSession()
        window.dispatchEvent(new CustomEvent('fh-auth-required'))
      }
    }).catch(() => { /* not JSON, or already consumed — ignore */ })
    return res
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`Request timed out: ${finalUrl}`)
    throw e
  } finally {
    clearTimeout(timer)
  }
}
