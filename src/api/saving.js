import { SCRIPTS, apiFetch } from './scripts'

// ── Saving, and what the family sees when it fails (Phase 0.4) ─────────
// Every change goes through postForm(), which throws when the sheet didn't
// take it — a failed save never looks like a successful one. The script
// answers a failure as { error, code } (see withErrorCode_ in the GAS
// script); code says whether sending it again can help:
//   changed / conflict / invalid / auth — no: reload, fix the sheet, or
//     sign in (sending the same thing again would be refused again)
//   server, or no answer at all (offline, timed out) — yes: Retry
//
// One shared message for all of it: reportSaveFailure() shows the
// "Couldn't save" bar (components/SaveFailed) with a Retry button when a
// retry can help. Forms that stay open show the same words themselves,
// and their Save button is the retry.

export const SAVE_FAILED = "Couldn't save — check the connection and try again"

// The script answered, but couldn't do it: say which kind of problem it is,
// so nobody goes looking at the wifi for a permission or an old script
export const SAVE_NOT_ALLOWED = "Couldn't save — the family script isn't allowed to do that. Check its permissions"
export const SAVE_OUTDATED = "Couldn't save — the family script needs updating"
export const SAVE_SHEET = "Couldn't save — the sheet had a problem. Try again"

export class SaveError extends Error {
  constructor(message, code) {
    super(message)
    this.code = code || ''
  }
}

const NO_RETRY = new Set(['changed', 'conflict', 'invalid', 'auth'])
const codeOf = e => e?.code || (/another device/i.test(e?.message || '') ? 'changed' : '')

/** Whether sending the same change again could work */
export const canRetry = e => !NO_RETRY.has(codeOf(e))

/** The words to show for a failed save */
export function saveMessage(e) {
  const code = codeOf(e)
  if (code === 'changed' || code === 'conflict' || code === 'invalid') return e.message
  if (code === 'auth') return 'Signed out — sign in again, then save'
  const said = e?.message || e?.error || ''
  if (/^unhandled:/.test(said)) return SAVE_OUTDATED
  if (/permission|writer access|not authorized|authorization/i.test(said)) return SAVE_NOT_ALLOWED
  if (code === 'server') return SAVE_SHEET
  return SAVE_FAILED
}

// How many saves are on their way right now (sent, or waiting their turn).
// The kiosk's automatic update never reloads while this isn't zero
// (utils/safeReload).
let savesInFlight = 0
export const savesPending = () => savesInFlight
export function trackSave() {
  savesInFlight++
  let done = false
  return () => { if (!done) { done = true; savesInFlight-- } }
}

/** Sends one change to the script; resolves with its answer or throws a SaveError */
export async function postForm(fields) {
  const end = trackSave()
  try { return await sendForm(fields) } finally { end() }
}

async function sendForm(fields) {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => fd.append(k, v == null ? '' : String(v)))
  let res
  try { res = await apiFetch(SCRIPTS.CHORES, { method: 'POST', body: fd }) }
  catch (e) { throw new SaveError(e.message, 'network') }
  let data
  try { data = await res.json() } catch { throw new SaveError('The sheet sent back something unreadable', 'server') }
  if (data && data.error) throw new SaveError(data.error, data.code || (/another device/i.test(data.error) ? 'changed' : 'server'))
  return data
}

/**
 * Show the shared "Couldn't save" bar. `retry` (optional) sends the change
 * again; it's offered only when sending again can help. It should resolve
 * once saved, or throw (or resolve { error }) if it failed again.
 */
export function reportSaveFailure(err, retry) {
  console.warn('save failed:', err?.message || err)
  window.dispatchEvent(new CustomEvent('fh-save-failed', {
    detail: { message: saveMessage(err), retry: canRetry(err) && typeof retry === 'function' ? retry : null },
  }))
}
