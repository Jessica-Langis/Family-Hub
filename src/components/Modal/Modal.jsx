import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../Icon/Icon'

// ── Pop-up with a corner close button ──────────────────────────────────
// Rendered at the end of <body>, so a tile's clipping or scaling never
// affects it. Closes on the X, a tap outside the box, or Escape. A tall
// form scrolls inside the box, which stays clear of the bottom nav.
export default function Modal({ title, onClose, children, actions, className = '' }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="overlay hub-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`overlay-box hub-modal ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        <button className="overlay-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        <div className="overlay-title">{title}</div>
        <div className="hub-modal-body">{children}</div>
        {actions && <div className="overlay-actions">{actions}</div>}
      </div>
    </div>,
    document.body
  )
}

// A labeled form row inside a Modal. Wraps a single input in a <label>;
// pass group for a row of buttons (Chips), where a <label> would make a
// tap on the label text press the first button.
export function Field({ label, hint, group = false, children }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="hub-field" role={group ? 'group' : undefined} aria-label={group ? label : undefined}>
      <span className="hub-field-label">{label}</span>
      {children}
      {hint && <span className="hub-field-hint">{hint}</span>}
    </Tag>
  )
}
