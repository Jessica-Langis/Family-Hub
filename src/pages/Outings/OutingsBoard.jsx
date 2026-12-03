import Panel, { PanelHeader } from '../../components/Panel/Panel'
import EmptyState from '../../components/EmptyState/EmptyState'
import Icon from '../../components/Icon/Icon'
import { CATEGORIES, bestSeasons, driveOf } from '../../utils/adventures'
import { directionsUrl } from '../../utils/wrestling'
import { hoursText } from '../../family/freeTime'

// ── Discovery Board: four places worth doing, each with a reason ──────
// The cards come from curateBoard (discover.js); this only draws them.

export const driveText = a => (driveOf(a) != null ? `${driveOf(a)} min drive` : 'Drive time not set')
export const seasonsText = a => (bestSeasons(a).length ? bestSeasons(a).join(', ') : 'Any season')

function AdventureCard({ card, onOpen, onPlan }) {
  const { a, category, commitment, theme, why, fit } = card
  const where = a.place || a.name
  return (
    <div className="out-card" style={{ '--tint': category.tint }}>
      <button type="button" className="out-card-body" onClick={() => onOpen(a)}>
        <span className="out-card-top">
          <img className="out-card-icon" src={category.icon} alt="" />
          <span className="out-card-theme">{theme}</span>
          <span className="out-card-cat">{category.label}</span>
        </span>
        <span className="out-card-name">{a.name}</span>
        {(a.about || a.notes) && <span className="out-card-about">{a.about || a.notes}</span>}
        <span className="out-card-meta">
          <span className={driveOf(a) == null ? 'is-unknown' : ''}>{driveText(a)}</span>
          {' · '}{commitment.level.label}{' · '}{seasonsText(a)}
        </span>
        <span className="out-card-why">
          <Icon name="sparkle" size="1em" /> {why}
          {fit === 'unknown' && <span className="out-card-unknown"> · add a drive time to check it fits</span>}
        </span>
      </button>
      <div className="out-card-actions">
        <button type="button" className="out-btn is-primary" onClick={() => onPlan(a)}>Plan it</button>
        <a className="out-btn" href={directionsUrl(where)} target="_blank" rel="noreferrer" aria-label={`Directions to ${a.name}`}>
          <Icon name="pin" size="1em" /> Map
        </a>
      </div>
    </div>
  )
}

export default function DiscoveryBoard({
  board, opp, category, onCategory, present, onShuffle, onOpen, onPlan,
  loading, isEmpty, starterCount, onAddStarters, onAdd, saveError,
}) {
  const cats = CATEGORIES.filter(c => present.has(c.id))
  return (
    <Panel className="out-board">
      <PanelHeader
        title="Discover"
        badge={saveError
          ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span>
          : opp ? `${opp.label} · ${opp.minutes ? `${hoursText(opp.minutes)} free` : 'busy'}` : null}
        actions={board.total > board.cards.length && (
          <button className="add-btn" onClick={onShuffle} title="Show other ideas"><Icon name="dice" size="1em" /> Shuffle</button>
        )}
      />
      {cats.length > 1 && (
        <div className="out-cats" role="group" aria-label="Kind of outing">
          <button type="button" className="out-cat" aria-pressed={!category} onClick={() => onCategory('')}>All</button>
          {cats.map(c => (
            <button key={c.id} type="button" className="out-cat" aria-pressed={category === c.id} style={{ '--tint': c.tint }}
              onClick={() => onCategory(category === c.id ? '' : c.id)}>
              <img src={c.icon} alt="" /> {c.short}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <div className="reminder-empty">Loading…</div>
      ) : isEmpty ? (
        <div className="out-board-empty">
          <EmptyState icon="mountain">No places yet. Add the hikes, cafés, drives and things you’ve been wanting to try.</EmptyState>
          <div className="out-board-empty-actions">
            {starterCount > 0 && <button className="wr-pack-starter" onClick={onAddStarters}><Icon name="plus" size="1em" /> Add {starterCount} Chelan County ideas</button>}
            <button className="wr-pack-starter" onClick={onAdd}><Icon name="plus" size="1em" /> Add an idea</button>
          </div>
        </div>
      ) : board.cards.length === 0 ? (
        <div className="out-board-empty">
          <EmptyState icon="mountain">
            {opp && board.tooLong
              ? `Nothing on the list fits in ${hoursText(opp.minutes)}. Try another day, or add something close by.`
              : category ? 'Nothing in this category yet.' : 'Everything on the list is already planned.'}
          </EmptyState>
          <div className="out-board-empty-actions">
            <button className="wr-pack-starter" onClick={onAdd}><Icon name="plus" size="1em" /> Add an idea</button>
          </div>
        </div>
      ) : (
        <div className="out-cards" data-count={board.cards.length}>
          {board.cards.map(c => <AdventureCard key={c.a.id ?? c.a.name} card={c} onOpen={onOpen} onPlan={onPlan} />)}
        </div>
      )}
    </Panel>
  )
}
