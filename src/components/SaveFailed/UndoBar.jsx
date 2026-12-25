import Icon from '../Icon/Icon'
import { useLatestRemoval, undoLast } from '../../api/undo'
import './SaveFailed.css'

// "Removed … Undo", in the same place and style as the "Couldn't save" bar
export default function UndoBar() {
  const last = useLatestRemoval()
  if (!last) return null
  return (
    <div className="save-failed is-undo" role="status">
      <span className="save-failed-text">{last.label}</span>
      <button type="button" className="save-failed-btn is-primary" onClick={undoLast}>Undo</button>
    </div>
  )
}
