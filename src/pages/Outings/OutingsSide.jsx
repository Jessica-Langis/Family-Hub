import CollectionArt, { outingArt } from '../../components/CollectionArt/CollectionArt'
import { useState } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import FitList from '../../components/FitList/FitList'
import Icon from '../../components/Icon/Icon'
import Modal from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import { personKey } from '../../components/PersonTag/PersonTag'
import { countdownLabel, DAY_ABBR } from '../../utils/calendar'
import { bucketGroups, categoryOf, interestOf, isBeen, isSaved, isSkipped, seasonFit } from '../../utils/adventures'
import { driveText } from './OutingsBoard'

// ── The side column: what's planned, who picks next, the bucket list ──

const dayBadge = ds => { const [y, m, d] = ds.split('-').map(Number); return `${DAY_ABBR[new Date(y, m - 1, d).getDay()]} ${m}/${d}` }

// Small initials of who wants to go (not buttons; the cards have those)
const Fans = ({ a }) => (
  <span className="out-fans">
    {interestOf(a).map(n => <i key={n} data-person={personKey(n)} title={`${n} wants to go`}>{n[0]}</i>)}
  </span>
)

// Outings planned from today on, soonest first (tap one to change it),
// and whose turn it is to pick the next one. Picking is a nice-to-have:
// tap the name to see their picks, or pass it on.
export function UpcomingPanel({ plans, loaded, failed, freshness, chooser, onChooser, onPass, onEdit }) {
  return (
    <Panel className="out-upcoming">
      <PanelHeader title="Coming up" note={freshness && <AsOf parts={freshness} />} />
      {chooser && (
        <div className="out-chooser">
          <Icon name="dice" size="1em" />
          <button type="button" className="out-chooser-name" data-person={personKey(chooser)} onClick={onChooser}
            title={`See ${chooser}’s picks`}>
            {chooser} picks next
          </button>
          <button type="button" className="out-chooser-pass" onClick={onPass} title="Let someone else pick">Pass</button>
        </div>
      )}
      {!loaded ? (
        <div className="reminder-empty">Loading…</div>
      ) : failed ? (
        <div className="reminder-empty" role="alert">Couldn't load the plans</div>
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

function BucketRow({ a, onOpen, onBeen, note }) {
  const been = isBeen(a)
  const cat = categoryOf(a)
  return (
    <div className={`out-bucket-row${isSkipped(a) ? ' is-skipped' : ''}`}>
      <button
        className={`chore-check-btn${been ? ' done' : ''}`}
        aria-pressed={been}
        aria-label={`Been to ${a.name}`}
        title="Been there"
        onClick={() => onBeen(a, !been)}
      ><Icon name="check" /></button>
      <button type="button" className="out-bucket-body" onClick={() => onOpen(a)}>
        <CollectionArt scene={outingArt(a.name, cat.label)} />
        <span className="out-bucket-name"><img src={cat.icon} alt="" /> {a.name}</span>
        <span className="out-bucket-meta">{note || `${cat.short} · ${driveText(a)}`}</span>
      </button>
      <Fans a={a} />
    </div>
  )
}

// The bucket list in groups (everyone's in, most wanted, just added,
// never tried, do it again). "All places" opens the whole collection.
export function BucketPanel({ table, todayStr, onOpen, onBeen, onAll }) {
  const groups = bucketGroups(table.rows, todayStr)
  return (
    <Panel className="out-bucket">
      <PanelHeader
        title="Bucket list"
        note={<AsOf source="adventures" at={table.loadedAt} />}
        actions={<button className="add-btn" onClick={onAll}>All places</button>}
      />
      {table.status === 'loading' ? (
        <div className="reminder-empty">Loading…</div>
      ) : table.status === 'error' ? (
        <div className="reminder-empty" role="alert">Couldn't load the places</div>
      ) : groups.length === 0 ? (
        <div className="out-quiet">
          {table.rows.length
            ? 'Tap your initial on a card to say you want to go, or Save a place to keep it here.'
            : 'Ideas you add show up here.'}
        </div>
      ) : (
        <FitList className="out-bucket-list" title="Bucket list" onMore={onAll}>
          {groups.flatMap(g => [
            <div key={`g-${g.id}`} className="out-group">{g.label}</div>,
            ...g.items.map(a => (
              <BucketRow key={a.id} a={a} onOpen={onOpen} onBeen={onBeen}
                note={g.id === 'wanted' || g.id === 'everyone' ? `${interestOf(a).join(', ')} want to go` : null} />
            )),
          ])}
        </FitList>
      )}
    </Panel>
  )
}

// Every place, in four piles: the bucket list, other ideas (suggested but
// not saved), been there, and "not for us" (which can come back).
const PILES = {
  'Bucket list': a => isSaved(a) && !isBeen(a) && !isSkipped(a),
  Ideas: a => !isSaved(a) && !isBeen(a) && !isSkipped(a),
  'Been there': a => isBeen(a) && !isSkipped(a),
  'Not for us': isSkipped,
}

export function CollectionModal({ rows, season, onOpen, onBeen, onClose }) {
  const [pile, setPile] = useState('Bucket list')
  const list = rows.filter(PILES[pile])
    .sort((a, b) => interestOf(b).length - interestOf(a).length || seasonFit(b, season) - seasonFit(a, season) || a.name.localeCompare(b.name))
  const count = k => rows.filter(PILES[k]).length
  return (
    <Modal title="All places" onClose={onClose} className="out-collection">
      <Chips label="Show" options={Object.keys(PILES).map(k => `${k} (${count(k)})`)} value={`${pile} (${count(pile)})`}
        onChange={v => v && setPile(v.replace(/ \(\d+\)$/, ''))} />
      {list.length === 0 ? (
        <div className="out-quiet">Nothing here.</div>
      ) : (
        <div className="out-bucket-list">
          {list.map(a => <BucketRow key={a.id} a={a} onOpen={x => { onClose(); onOpen(x) }} onBeen={onBeen} />)}
        </div>
      )}
    </Modal>
  )
}
