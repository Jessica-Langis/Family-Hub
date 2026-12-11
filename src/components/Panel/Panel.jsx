import useAutoFit from '../../hooks/useAutoFit'
import './Panel.css'

/** Wrapper card used by every section — scales its text to fit (useAutoFit) */
export default function Panel({ className = '', children, style, ...rest }) {
  const ref = useAutoFit()
  return (
    <div ref={ref} className={`panel fit-scope ${className}`} style={style} {...rest}>
      {children}
    </div>
  )
}

/** Standardised section header — title, optional badge, optional note
 *  (e.g. an <AsOf> freshness note), optional action buttons */
export function PanelHeader({ title, badge, note, actions }) {
  return (
    <div className="section-header">
      <div className="section-header-left">
        <span className="section-title">{title}</span>
        {badge && <span className="section-badge">{badge}</span>}
        {note}
      </div>
      {actions && (
        <div className="section-header-actions">{actions}</div>
      )}
    </div>
  )
}
