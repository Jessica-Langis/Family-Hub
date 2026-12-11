import { useEffect, useState } from 'react'
import Icon from '../Icon/Icon'
import { saveMessage, canRetry } from '../../api/saving'
import './SaveFailed.css'

// ── The one "Couldn't save" message (Phase 0.4) ────────────────────────
// Any screen reports a failed save with reportSaveFailure() (api/saving);
// this bar shows it over every tab until it's retried or closed. Retry is
// offered only when sending the change again can help.
export default function SaveFailed() {
  const [shown, setShown] = useState(null) // { message, retry }
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onFail = e => { setShown(e.detail); setBusy(false) }
    window.addEventListener('fh-save-failed', onFail)
    return () => window.removeEventListener('fh-save-failed', onFail)
  }, [])

  if (!shown) return null

  async function retry() {
    const again = shown.retry
    setBusy(true)
    try {
      const out = await again()
      // Failed again: the retry has already reported it (or says so here)
      if (out && out.error) { setBusy(false); return }
      setShown(s => (s && s.retry === again ? null : s))
    } catch (e) {
      setShown({ message: saveMessage(e), retry: canRetry(e) ? again : null })
    } finally { setBusy(false) }
  }

  return (
    <div className="save-failed" role="alert">
      <Icon name="alert" size="1.1em" />
      <span className="save-failed-text">{shown.message}</span>
      {shown.retry && (
        <button className="save-failed-btn is-primary" onClick={retry} disabled={busy}>
          {busy ? 'Saving…' : 'Retry'}
        </button>
      )}
      <button className="save-failed-btn" onClick={() => setShown(null)} disabled={busy} aria-label="Close">
        <Icon name="x" size="1em" />
      </button>
    </div>
  )
}
