import { useState } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import FitList from '../../components/FitList/FitList'
import EmptyState from '../../components/EmptyState/EmptyState'
import Icon from '../../components/Icon/Icon'
import Chips from '../../components/Chips/Chips'
import { countdownLabel, DAY_ABBR } from '../../utils/calendar'
import { categoryOf, isBeen, inSeason, seasonFit } from '../../utils/adventures'
import { driveText } from './OutingsBoard'

// ── The side column: what's planned, and the family's list of places ──

const dayBadge = ds => { const [y, m, d] = ds.split('-').map(Number); return `${DAY_ABBR[new Date(y, m - 1, d).getDay()]} ${m}/${d}` }

// Outings planned from today on, soonest first. Tap one to change it.
export function UpcomingPanel({ plans, loaded, onEdit }) {
  return (
    <Panel className="out-upcoming">
      <PanelHeader title="Coming up" />
      {!loaded ? (
        <div className="reminder-empty">Loading…</div>
      ) : plans.length === 0 ? (
        <div className="out-quiet">Nothing planned yet. Pick something from the board.</div>
      ) : (
        <FitList className="out-plan-list" title="Planned outings">
          {plans.map(p => (
            <button key={p.date} type="button" className="out-plan" onClick={() => onEdit(p)}>
              <span className="out-plan-date">
                <b>{dayBadge(p.date)}</b>
                <small>{countdownLabel(p.date)}</small>
              </span>
              <span className="out-plan-what">
                {p.plan}
                {p.time && <small> · {p.time}</small>}
              </span>
            </button>
          ))}
        </FitList>
      )}
    </Panel>
  )
}

// The places: ones to try first (best for the season at the top), with a
// been-there check. Tap a place for everything about it.
const FILTERS = { 'To go': a => !isBeen(a), Been: isBeen, All: () => true }

export function BucketPanel({ table, season, onOpen }) {
  const [filter, setFilter] = useState('To go')
  const list = table.rows
    .filter(FILTERS[filter])
    .sort((a, b) => isBeen(a) - isBeen(b) || seasonFit(b, season) - seasonFit(a, season) || a.name.localeCompare(b.name))
  return (
    <Panel className="out-bucket">
      <PanelHeader
        title="Bucket list"
        actions={<Chips label="Show" options={Object.keys(FILTERS)} value={filter} onChange={v => setFilter(v || filter)} />}
      />
      {table.status === 'loading' ? (
        <div className="reminder-empty">Loading…</div>
      ) : list.length === 0 ? (
        <EmptyState icon="mountain">{filter === 'Been' ? 'Nowhere checked off yet' : table.rows.length ? 'You’ve been everywhere on the list!' : 'Ideas you add show up here'}</EmptyState>
      ) : (
        <FitList className="out-bucket-list" title="Bucket list">
          {list.map(a => {
            const been = isBeen(a)
            const cat = categoryOf(a)
            return (
              <div key={a.id} className={`out-bucket-row${inSeason(a, season) ? '' : ' is-off-season'}`}>
                <button
                  className={`chore-check-btn${been ? ' done' : ''}`}
                  aria-pressed={been}
                  aria-label={`Been to ${a.name}`}
                  title="Been there"
                  onClick={() => table.update(a, { been: been ? '' : 'Yes' })}
                ><Icon name="check" /></button>
                <button type="button" className="out-bucket-body" onClick={() => onOpen(a)}>
                  <span className="out-bucket-name"><img src={cat.icon} alt="" /> {a.name}</span>
                  <span className="out-bucket-meta">{cat.short} · {driveText(a)}</span>
                </button>
              </div>
            )
          })}
        </FitList>
      )}
    </Panel>
  )
}
