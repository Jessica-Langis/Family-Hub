import Icon from '../../components/Icon/Icon'
import { goTo } from '../../utils/intents'
import { collectionFor, heroFor } from '../../scene/almanac'
import { preview } from '../../scene/sky'
import { COLLECTION_ART } from '../../scene/almanacArt'
import { Card } from './glanceShared'

// ── The hero: what this day is about ─────────────────────────────────
// A parchment card with one of eight pictures. Which picture and what it
// says come from the family's real day (scene/almanac.js reads the same
// context the rest of the page uses); the button goes where the thing
// is handled — the tournament prep list, the watch list, the day's
// details.
export default function Hero({ ctx, onOpen, onDay }) {
  const id = collectionFor(ctx, preview('collection'))
  const h = heroFor(ctx, id)
  const go = a => {
    if (a.to.tab) goTo(a.to.tab, a.to.intent)
    else if (a.to.event) onOpen(a.to.event)
    else if (a.to.day) onDay(a.to.day)
  }
  return (
    <Card as="article" className="paper gl-hero" data-collection={id}>
      <img className="gl-hero-art" src={COLLECTION_ART[id]} alt="" />
      <div className="gl-hero-text">
        {h.occasion && <div className="gl-occasion"><Icon name="sparkle" size="1em" /> {h.occasion}</div>}
        <div className="gl-eyebrow">{h.kicker}</div>
        <h2 className="gl-hero-title">{h.title}</h2>
        {h.desc && <p className="gl-hero-desc">{h.desc}</p>}
        {(h.time || h.action) && (
          <div className="gl-hero-foot">
            {h.time && <strong className="gl-hero-time">{h.time}</strong>}
            {h.action && <button type="button" className="gl-cta" onClick={() => go(h.action)}>{h.action.label}</button>}
          </div>
        )}
        {h.detail && <p className="gl-hero-detail">{h.detail}</p>}
        {h.prep && h.prep.total > 0 && (
          <span className="gl-prep" title="From the Wrestling tab's packing lists">
            <span className="gl-prep-bar"><i style={{ width: `${Math.round((h.prep.done / h.prep.total) * 100)}%` }} /></span>
            Packed {h.prep.done} of {h.prep.total}
          </span>
        )}
      </div>
    </Card>
  )
}
