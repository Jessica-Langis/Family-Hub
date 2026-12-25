import CollectionArt, { outingArt } from '../../components/CollectionArt/CollectionArt'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import EmptyState from '../../components/EmptyState/EmptyState'
import Icon from '../../components/Icon/Icon'
import { personKey } from '../../components/PersonTag/PersonTag'
import { CATEGORIES, COSTS, EFFORTS, FAMILY, bestSeasons, driveOf, interestOf, isSaved, costOf, effortOf, dogsOf } from '../../utils/adventures'
import { hoursText } from '../../family/freeTime'

// ── Discovery Board: four places worth doing, each with a reason ──────
// The cards come from curateBoard (discover.js); this only draws them.

export const driveText = a => (driveOf(a) != null ? `${driveOf(a)} min drive` : 'Drive time not set')
export const seasonsText = a => (bestSeasons(a).length ? bestSeasons(a).join(', ') : 'Any season')

// The filters people can set (utils/outingRanking.js applies them)
export const FILTER_LABELS = {
  cost: i => (i === 0 ? 'Free only' : `${COSTS[i]} or less`),
  effort: i => (i === 0 ? 'Easy only' : `Up to ${EFFORTS[i].toLowerCase()}`),
  dogs: () => 'Dogs welcome',
}
export const activeFilters = f => Object.entries(f).filter(([, v]) => v != null && v !== false)

// Who wants to go: one initial per person, in their color. Tap your own
// to say you're in (or out). No "who's tapping?" step: on a shared
// kiosk the initial is the who.
export function InterestDots({ a, onToggle, size = '' }) {
  const fans = interestOf(a)
  return (
    <span className={`out-dots ${size}`} role="group" aria-label="Who wants to go">
      {FAMILY.map(n => {
        const on = fans.includes(n)
        return (
          <button key={n} type="button" className="out-dot" data-person={personKey(n)} aria-pressed={on}
            title={on ? `${n} wants to go (tap to take back)` : `${n}: tap if you want to go`}
            aria-label={`${n} ${on ? 'wants to go' : 'is not in yet'}`}
            onClick={e => { e.stopPropagation(); onToggle(a, n, !on) }}>
            {n[0]}
          </button>
        )
      })}
    </span>
  )
}

function AdventureCard({ card, onOpen, onPlan, onInterest, onSave, onNotToday }) {
  const { a, category, commitment, theme, why, notes } = card
  const extras = [costOf(a), effortOf(a) && `${effortOf(a)} effort`, dogsOf(a) && 'Dogs OK'].filter(Boolean)
  const saved = isSaved(a)
  return (
    <div className="out-card" style={{ '--tint': category.tint }}>
      <button type="button" className="out-card-body" onClick={() => onOpen(a)}>
        <CollectionArt scene={outingArt(a.name, category.label)} />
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
          {extras.map(t => ` · ${t}`)}
        </span>
        <span className="out-card-why">
          <Icon name="sparkle" size="1em" /> {why}
          {notes.length > 0 && <span className="out-card-unknown"> · {notes.join(', ')}</span>}
        </span>
      </button>
      <button type="button" className="out-card-skip" onClick={() => onNotToday(a)} title="Not today (back tomorrow)" aria-label={`Not today: ${a.name}`}>
        <Icon name="x" size="1em" />
      </button>
      <div className="out-card-actions">
        <button type="button" className="out-btn is-primary" onClick={() => onPlan(a)}>Plan it</button>
        <button type="button" className={`out-btn${saved ? ' is-on' : ''}`} aria-pressed={saved} onClick={() => onSave(a, !saved)}
          title={saved ? 'On the bucket list (tap to take off)' : 'Save to the bucket list'}>
          <Icon name="star" size="1em" /> {saved ? 'Saved' : 'Save'}
        </button>
        <InterestDots a={a} onToggle={onInterest} />
      </div>
    </div>
  )
}

export default function DiscoveryBoard({
  board, opp, category, onCategory, present, only, onOnly, filters, onFilters, onClearFilter, onShuffle, onVote, onOpen, onPlan, onInterest, onSave, onNotToday,
  loading, failed, onRetry, isEmpty, starterCount, onAddStarters, onAdd, saveError,
}) {
  const picked = CATEGORIES.find(c => c.id === category && present.has(c.id))
  const count = activeFilters(filters).length + (picked ? 1 : 0)
  return (
    <Panel className="out-board">
      <PanelHeader
        title="Discover"
        badge={saveError
          ? <span className="hub-save-error"><Icon name="alert" size="1em" /> Not saved</span>
          : opp ? `${opp.label} · ${opp.minutes ? `${hoursText(opp.minutes)} free` : 'busy'}` : null}
        actions={<>
          <button className={`add-btn${count ? ' active' : ''}`} onClick={onFilters} title="Kind of outing, cost, effort, dogs">
            <Icon name="search" size="1em" /> Filters{count > 0 && ` · ${count}`}
          </button>
          {board.cards.length >= 2 && (
            <button className="add-btn" onClick={onVote} title="Start a family vote on these"><Icon name="vote" size="1em" /> Vote</button>
          )}
          {board.total > board.cards.length && (
            <button className="add-btn" onClick={onShuffle} title="Show other ideas"><Icon name="dice" size="1em" /> Shuffle</button>
          )}
        </>}
      />
      {/* Only what is narrowing the list; choosing happens under Filters */}
      {(count > 0 || only) && (
        <div className="out-cats" role="group" aria-label="Showing only">
          {picked && (
            <button type="button" className="out-cat" aria-pressed style={{ '--tint': picked.tint }} onClick={() => onCategory('')} title="Show every kind">
              <img src={picked.icon} alt="" /> {picked.short} <Icon name="x" size="0.9em" />
            </button>
          )}
          {activeFilters(filters).map(([k, v]) => (
            <button key={k} type="button" className="out-cat is-filter" aria-pressed onClick={() => onClearFilter(k)} title="Remove this filter">
              {FILTER_LABELS[k](v)} <Icon name="x" size="0.9em" />
            </button>
          ))}
          {only && (
            <button type="button" className="out-cat is-only" data-person={personKey(only)} aria-pressed onClick={() => onOnly('')}>
              {only}’s picks <Icon name="x" size="0.9em" />
            </button>
          )}
        </div>
      )}
      {loading ? (
        <div className="reminder-empty">Loading…</div>
      ) : failed ? (
        // Never "No places yet" (and the starter button) when the list just didn't load
        <div className="reminder-empty" role="alert">Couldn't load the places — <button className="gl-link-btn" onClick={onRetry}>try again</button></div>
      ) : isEmpty ? (
        <div className="out-board-empty">
          <EmptyState icon="mountain">No places yet. Add the hikes, cafés, drives and things you’ve been wanting to try.</EmptyState>
          <div className="out-board-empty-actions">
            {starterCount > 0 && <button className="wr-pack-starter" onClick={onAddStarters}><Icon name="plus" size="1em" /> Add {starterCount} nearby ideas</button>}
            <button className="wr-pack-starter" onClick={onAdd}><Icon name="plus" size="1em" /> Add an idea</button>
          </div>
        </div>
      ) : board.cards.length === 0 ? (
        <div className="out-board-empty">
          <EmptyState icon="mountain">
            {only ? `Nothing ${only} has picked fits right now. Tap the ${only[0]} on any card to add some.`
              : board.leftOff ? `Nothing fits${opp ? ` ${opp.label.toLowerCase()}` : ''}${category ? ' in this category' : ''}. Left off: ${board.leftOffWhy}.`
              : category ? 'Nothing in this category yet.' : 'Everything on the list is planned or put off for today.'}
          </EmptyState>
          <div className="out-board-empty-actions">
            {only && <button className="wr-pack-starter" onClick={() => onOnly('')}>Show everything</button>}
            <button className="wr-pack-starter" onClick={onAdd}><Icon name="plus" size="1em" /> Add an idea</button>
          </div>
        </div>
      ) : (
        <div className="out-cards" data-count={board.cards.length}>
          {board.cards.map(c => (
            <AdventureCard key={c.a.id ?? c.a.name} card={c} onOpen={onOpen} onPlan={onPlan}
              onInterest={onInterest} onSave={onSave} onNotToday={onNotToday} />
          ))}
        </div>
      )}
    </Panel>
  )
}
