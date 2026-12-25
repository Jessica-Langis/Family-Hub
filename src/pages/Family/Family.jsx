import Bulletin from '../Glance/Bulletin'
import './Family.css'

// ── Family: what we tell each other and decide together ───────────────
// This screen is the notes and votes. The rest of Family (outings, what to
// watch, wishlists) are the screens in the row above (tabs.js). Family
// holds only things between people: no settings, no records, no counts.
export default function Family() {
  return <div className="family-page"><Bulletin /></div>
}
