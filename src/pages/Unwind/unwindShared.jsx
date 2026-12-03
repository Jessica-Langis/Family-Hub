import { useState } from 'react'
import Icon from '../../components/Icon/Icon'

// ── Bits shared by And Stuff's three columns ───────────────────────────

const readOpen = (id, dflt) => { try { const v = localStorage.getItem(`as_open_${id}`); return v == null ? dflt : v === '1' } catch { return dflt } }
const saveOpen = (id, v) => { try { localStorage.setItem(`as_open_${id}`, v ? '1' : '0') } catch { /* private mode */ } }

// A collapsible group with a count; open/closed is remembered per device
export function Section({ id, title, count, children, defaultOpen = true, empty, tone, actions }) {
  const [open, setOpen] = useState(() => readOpen(id, defaultOpen))
  const toggle = () => setOpen(o => { saveOpen(id, !o); return !o })
  const hasItems = Array.isArray(children) ? children.flat().filter(Boolean).length > 0 : !!children
  return (
    <section className={`as-section${open ? ' is-open' : ''}${tone ? ` is-${tone}` : ''}`}>
      <div className="as-section-head">
        <button className="as-section-toggle" aria-expanded={open} onClick={toggle}>
          <Icon name="chevron" size="0.9em" className="as-chev" />
          <span className="as-section-title">{title}</span>
          {count != null && <span className="as-count">{count}</span>}
        </button>
        {actions}
      </div>
      {open && <div className="as-section-body">{hasItems ? children : empty && <div className="as-empty">{empty}</div>}</div>}
    </section>
  )
}

// A poster: the picture when there is one, otherwise a colored card with
// the title's initials (a broken image link falls back the same way)
const HUES = [18, 200, 280, 140, 340, 40, 170, 230]
export function Poster({ title, src, className = '' }) {
  const [broken, setBroken] = useState(false)
  const hue = HUES[[...String(title || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length]
  const initials = String(title || '?').split(/\s+/).filter(w => /^[a-z0-9]/i.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase()
  if (src && !broken) return <img className={`as-poster ${className}`} src={src} alt="" loading="lazy" onError={() => setBroken(true)} />
  return <span className={`as-poster is-blank ${className}`} style={{ '--hue': hue }} aria-hidden="true">{initials}</span>
}

// Little service badge ("Netflix") with its own color
const SERVICE_COLOR = { Netflix: '#e50914', 'Prime Video': '#00a8e1', 'Disney+': '#2a6ad8', Hulu: '#1ce783', Max: '#7b5cff', 'Apple TV+': '#9aa0a6', 'Paramount+': '#2f6fe4', Peacock: '#f5b400' }
export const ServiceTag = ({ service }) => service
  ? <span className="as-service" style={{ '--svc': SERVICE_COLOR[service] || '#8891a8' }}>{service}</span>
  : null
