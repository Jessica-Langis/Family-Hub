import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../../components/Icon/Icon'

// ── Ingredient search + multi-select ──────────────────────────────────
// A search box; focusing or typing opens a checkbox list of every
// ingredient found in the recipes (with how many recipes use it). The
// list renders in a portal above the page — tiles have a fixed size and
// hide overflow, so an in-tile dropdown would get clipped.
//
// Props: options [{ name, count }], selected [names], onChange(names)

export default function IngredientPicker({ options, selected, onChange }) {
  const [query, setQuery] = useState('')
  const [open, setOpen]   = useState(false)
  const [rect, setRect]   = useState(null)
  const inputRef = useRef(null)
  const listRef  = useRef(null)

  const q = query.trim().toLowerCase()
  const matches = options.filter(o => !q || o.name.toLowerCase().includes(q))
  const isOn = (name) => selected.includes(name)
  const toggle = (name) => onChange(isOn(name) ? selected.filter(n => n !== name) : [...selected, name])

  // Keep the list pinned under the box while open
  useLayoutEffect(() => {
    if (!open) return
    const place = () => inputRef.current && setRect(inputRef.current.getBoundingClientRect())
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open])

  // Close on a tap outside, or Escape
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!inputRef.current?.contains(e.target) && !listRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  function onKeyDown(e) {
    // Enter ticks the top match and clears the box for the next one
    if (e.key === 'Enter' && matches.length) {
      e.preventDefault()
      toggle(matches[0].name)
      setQuery('')
    }
  }

  const top = rect ? rect.bottom + 4 : 0
  const width = rect ? Math.max(rect.width, 240) : 0
  const left = rect ? Math.min(rect.left, window.innerWidth - width - 8) : 0

  return (
    <div className="ip-wrap">
      <Icon name="carrot" size="1em" />
      <input
        ref={inputRef}
        className="rc-input ip-input"
        type="search"
        placeholder={selected.length ? `${selected.length} ingredient${selected.length > 1 ? 's' : ''} — add more…` : 'Search ingredients…'}
        aria-label="Search ingredients"
        aria-expanded={open}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={e => { setQuery(e.target.value); setOpen(true) }}
        onKeyDown={onKeyDown}
      />
      {open && rect && createPortal(
        <div ref={listRef} className="ip-list" role="listbox" aria-multiselectable="true"
          style={{ top, left, width, maxHeight: `calc(100vh - ${Math.round(top)}px - var(--nav-h) - 12px)` }}>
          {matches.length === 0
            ? <div className="ip-empty">No recipes use "{query}"</div>
            : matches.map(o => (
                <label key={o.name} className={`ip-option${isOn(o.name) ? ' on' : ''}`}>
                  <input type="checkbox" checked={isOn(o.name)} onChange={() => toggle(o.name)} />
                  <span className="ip-name">{o.name}</span>
                  <span className="ip-count">{o.count}</span>
                </label>
              ))}
          {selected.length > 0 && (
            <button className="ip-clear" onClick={() => onChange([])}>Clear ingredients</button>
          )}
        </div>,
        document.body
      )}
    </div>
  )
}
