import { useState, useMemo } from 'react'
import Icon from '../../components/Icon/Icon'
import WeatherIcon from '../../components/WeatherIcon/WeatherIcon'
import useHubTable from '../../api/useHubTable'
import useCalendarDays from '../../hooks/useCalendarDays'
import { useClock } from '../../hooks/useClock'
import { useWeather } from '../../hooks/useWeather'
import { dateParts } from '../../utils/calendar'
import { useIntent } from '../../utils/intents'
import { now, flattenEvents } from '../../family/context'
import { findOpportunities, opportunityFor, hoursText, clockText } from '../../family/freeTime'
import { ADVENTURE_STARTERS, categoryOf, seasonOf } from '../../utils/adventures'
import { curateBoard } from './discover'
import DiscoveryBoard from './OutingsBoard'
import { UpcomingPanel, BucketPanel } from './OutingsSide'
import { PlanForm, AdventureDetail, AdventureForm, PickDay } from './OutingsForms'
import './Outings.css'

// ── Outings — find something to do together ───────────────────────────
// Free time (top strip): the next few windows the family calendar leaves
// open (family/freeTime.js): right now, later today, this weekend, a free
// evening, a holiday, the next open day, or any day picked. Picking one
// re-ranks the board for it; nothing picked shows the best ideas for the
// season. Open time is never shown as something left undone.
// Discover (main): four varied cards from the family's places, with why
// each one is a good idea now (discover.js). Coming up + Bucket list
// (side): what's planned, and every place with a been-there check.
// Places: the Adventures sheet tab. Plans: the SundayPlans tab (one per
// day, any day of the week; the name is from when it was Sundays only).
const PLAN_DAYS = 91
const addDays = (ds, k) => { const [y, m, d] = ds.split('-').map(Number); return dateParts(new Date(y, m - 1, d + k)) }
const localDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d) }

function OppChip({ o, active, weather, onClick }) {
  return (
    <button type="button" className={`out-opp is-${o.kind}`} aria-pressed={active} onClick={onClick}>
      <b>{o.label}</b>
      <small>
        {o.minutes ? `${o.when} · ${hoursText(o.minutes)}` : o.when}
        {weather && (
          <span className="out-opp-wx" title={weather.condition}>
            <WeatherIcon emoji={weather.icon} />{weather.high != null && `${weather.high}°`}
          </span>
        )}
      </small>
    </button>
  )
}

export default function Outings() {
  useClock() // re-render each minute, so "Right now" stays true
  const t = now()
  const todayStr = dateParts(t)
  const { calDays, loaded, failed } = useCalendarDays(PLAN_DAYS)
  const adventures = useHubTable('adventures', { identity: ['name'] })
  const planTable = useHubTable('sunday_plans', { key: 'date' })
  const { days: weather } = useWeather()

  const [oppId, setOppId] = useState(null)
  const [picked, setPicked] = useState(null) // a day chosen under "More dates"
  const [category, setCategory] = useState('')
  const [shuffle, setShuffle] = useState(0)
  const [planning, setPlanning] = useState(null) // { initial, origDate }
  const [editing, setEditing] = useState(null)   // a place, or {} for a new one
  const [detail, setDetail] = useState(null)     // a place's id
  const [pickingDay, setPickingDay] = useState(false)

  const events = useMemo(() => flattenEvents(calDays, t), [calDays, todayStr])
  const planRows = useMemo(() => planTable.rows.filter(r => r.plan), [planTable.rows])
  const planText = useMemo(() => Object.fromEntries(planRows.map(r => [r.date, r.plan])), [planRows])
  const upcoming = planRows.filter(r => r.date >= todayStr).sort((a, b) => (a.date < b.date ? -1 : 1))
  const forecast = useMemo(() => Object.fromEntries(weather.filter(w => w.date).map(w => [w.date, w])), [weather])
  const minute = t.getHours() * 60 + t.getMinutes()
  const opps = useMemo(
    () => (loaded ? findOpportunities(events, t, { plans: planText, horizon: PLAN_DAYS }) : []),
    [events, planText, loaded, todayStr, minute]
  )
  const chips = picked && !opps.some(o => o.date === picked.date) ? [...opps, picked] : opps
  const opp = chips.find(o => o.id === oppId) || null

  const freeOn = ds => {
    if (!loaded) return ''
    const o = opportunityFor(events, ds, t)
    return o.minutes ? `Free ${o.when} (${hoursText(o.minutes)})` : `Busy: ${o.when}`
  }

  const season = seasonOf(opp ? localDate(opp.date) : t)
  const planned = useMemo(
    () => new Set(upcoming.map(p => (p.adventure || p.plan).toLowerCase())),
    [upcoming]
  )
  const board = curateBoard(adventures.rows, { opp, category, planned, season, seed: todayStr, shuffle })
  const present = new Set(adventures.rows.map(a => categoryOf(a).id))
  const have = new Set(adventures.rows.map(a => a.name.toLowerCase()))
  const starters = ADVENTURE_STARTERS.filter(a => !have.has(a.name.toLowerCase()))
  const addStarters = () => adventures.addMany(starters.map(a => ({ ...a, been: '', drive: '' })))
  const detailRow = detail != null ? adventures.rows.find(a => a.id === detail) : null

  const selectOpp = id => { setOppId(id); setShuffle(0) }
  const pickDay = ds => {
    const o = opportunityFor(events, ds, t)
    setPicked(o)
    selectOpp(o.id)
  }

  // Plan a place: for the free time picked, or the next free weekend day
  const nextOpenDay = () => (opps.find(o => ['weekend', 'open', 'holiday'].includes(o.kind)) || opps[0])?.date || addDays(todayStr, (7 - t.getDay()) % 7)
  const planPlace = a => {
    setDetail(null)
    const when = opp || null
    const time = when && when.date === todayStr && when.start != null ? when.start : null
    setPlanning({
      initial: {
        date: when?.date || nextOpenDay(),
        plan: a?.name || '',
        adventure: a?.name || '',
        time: time != null ? clockText(time).replace(/^(\d+) /, '$1:00 ') : '',
      },
      origDate: null,
    })
  }
  const savePlan = (origDate, { date, plan, time }) => {
    const match = adventures.rows.find(a => a.name.toLowerCase() === plan.toLowerCase())
    if (origDate && origDate !== date) planTable.upsert({ date: origDate, plan: '', time: '', adventure: '' })
    planTable.upsert({ date, plan, time, adventure: match ? match.name : '' })
  }

  // "Plan Sunday" (At a Glance, the week strip): plan the next open day
  useIntent('outings', intent => {
    if (intent !== 'plan-sunday' && intent !== 'plan') return false
    planPlace(null)
    return true
  })

  return (
    <div className="out-page">
      <div className="out-strip">
        <div className="out-opps" role="group" aria-label="Free time">
          <button type="button" className="out-opp is-any" aria-pressed={!opp} onClick={() => selectOpp(null)}>
            <b>Anytime</b><small>Browse everything</small>
          </button>
          {!loaded && <span className="out-strip-note">{failed ? 'Couldn’t load the calendar' : 'Finding free time…'}</span>}
          {chips.map(o => (
            <OppChip key={o.id} o={o} active={opp?.id === o.id} weather={forecast[o.date]}
              onClick={() => selectOpp(opp?.id === o.id ? null : o.id)} />
          ))}
          {loaded && (
            <button type="button" className="out-opp is-more" onClick={() => setPickingDay(true)}>
              <b><Icon name="calendar" size="1em" /> More dates</b><small>Pick any day</small>
            </button>
          )}
        </div>
        <button type="button" className="out-add" onClick={() => setEditing({})}>
          <Icon name="plus" size="1em" /> Add an idea
        </button>
      </div>

      <div className="out-main">
        <DiscoveryBoard
          board={board}
          opp={opp}
          category={category}
          onCategory={c => { setCategory(c); setShuffle(0) }}
          present={present}
          onShuffle={() => setShuffle(s => s + 1)}
          onOpen={a => setDetail(a.id)}
          onPlan={planPlace}
          loading={adventures.status === 'loading'}
          isEmpty={adventures.rows.length === 0}
          starterCount={starters.length}
          onAddStarters={addStarters}
          onAdd={() => setEditing({})}
          saveError={adventures.saveError || planTable.saveError}
        />
        <div className="out-side">
          <UpcomingPanel
            plans={upcoming}
            loaded={planTable.status !== 'loading'}
            onEdit={p => setPlanning({ initial: p, origDate: p.date })}
          />
          <BucketPanel table={adventures} season={seasonOf(t)} onOpen={a => setDetail(a.id)} />
        </div>
      </div>

      {planning && (
        <PlanForm
          initial={planning.initial}
          origDate={planning.origDate}
          adventures={adventures.rows}
          todayStr={todayStr}
          freeOn={freeOn}
          planFor={ds => planText[ds] || ''}
          onSave={fields => savePlan(planning.origDate, fields)}
          onClear={() => planTable.upsert({ date: planning.origDate, plan: '', time: '', adventure: '' })}
          onClose={() => setPlanning(null)}
        />
      )}
      {detailRow && (
        <AdventureDetail
          a={detailRow}
          onPlan={() => planPlace(detailRow)}
          onEdit={() => { setEditing(detailRow); setDetail(null) }}
          onBeen={() => adventures.update(detailRow, { been: /^(yes|true|y|1)$/i.test(detailRow.been || '') ? '' : 'Yes' })}
          onClose={() => setDetail(null)}
        />
      )}
      {editing && (
        <AdventureForm
          adventure={editing}
          starters={starters}
          onAddStarters={() => { addStarters(); setEditing(null) }}
          onSave={fields => (editing.id ? adventures.update(editing, fields) : adventures.add({ been: '', ...fields }))}
          onDelete={() => adventures.remove(editing)}
          onClose={() => setEditing(null)}
        />
      )}
      {pickingDay && (
        <PickDay todayStr={todayStr} lastDay={addDays(todayStr, PLAN_DAYS - 1)} freeOn={freeOn} onPick={pickDay} onClose={() => setPickingDay(false)} />
      )}
    </div>
  )
}
