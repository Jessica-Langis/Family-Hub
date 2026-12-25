import { useEffect, useRef, useState } from 'react'
import './HScroll.css'

// A single row that scrolls sideways inside its own box, never the page.
// While something is out of view, that edge fades and an arrow brings it in.
export default function HScroll({ className = '', children, ...rest }) {
  const ref = useRef(null)
  const [more, setMore] = useState({ left: false, right: false })
  const check = () => {
    const el = ref.current
    if (!el) return
    const left = el.scrollLeft > 4
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setMore(m => (m.left === left && m.right === right ? m : { left, right }))
  }
  // After every render (the chips may have changed), and on any resize
  useEffect(check)
  useEffect(() => {
    if (!window.ResizeObserver || !ref.current) return
    const ro = new ResizeObserver(check)
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const go = dir => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7, behavior: 'smooth' })
  return (
    <div className={`hs${more.left ? ' has-left' : ''}${more.right ? ' has-right' : ''}`}>
      {more.left && <button type="button" className="hs-arrow is-left" onClick={() => go(-1)} aria-label="Scroll back">‹</button>}
      <div ref={ref} className={`hs-row ${className}`} onScroll={check} {...rest}>{children}</div>
      {more.right && <button type="button" className="hs-arrow is-right" onClick={() => go(1)} aria-label="Show more options">›</button>}
    </div>
  )
}
