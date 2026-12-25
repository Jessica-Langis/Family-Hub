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
import { announceChange } from '../../family/useFamilyData'
import { ADVENTURE_STARTERS, FAMILY, categoryOf, seasonOf } from '../../utils/adventures'
import { PollForm } from '../Glance/Bulletin'
import { curateBoard } from './discover'
import DiscoveryBoard from './OutingsBoard'
import { UpcomingPanel, BucketPanel, CollectionModal } from './OutingsSide'
import HScroll from '../../components/HScroll/HScroll'
import { PlanForm, AdventureDetail, AdventureForm, PickDay, FiltersModal } from './OutingsForms'
import { readSky, assess } from '../../utils/outingRanking'
import { sunTimes } from '../../scene/sky'
import SurpriseUs from './OutingsSurprise'
import './Outings.css'

// ── Outings — find something to do together ───────────────────────────
// Free time (top strip): the next few windows the family calendar leaves
// open (family/freeTime.js): right now, later today, this weekend, a free
// evening, a holiday, the next open day, or any day picked. Picking one
// re-ranks the board for it; nothing picked shows the best ideas for the
// season. Open time is never shown as something left undone.
// Discover (main): four varied cards from the family's places, with why
// each one is a good idea now (discover.js). Everyone says what they'd
// like by tapping their initial on a card; Save puts a place on the
// bucket list; Not today hides it on this screen until tomorrow; Not for
// us stops suggesting it. Surprise Us spins for one; Vote starts a family
// vote on the board (it shows on the Bulletin Board).
// Coming up + Bucket list (side): what's planned, whose turn it is to
// pick, and the bucket list in groups (All places opens every one).
// Places: the Adventures sheet tab. Plans: the SundayPlans tab (one per
// day, any day of the week; the name is from when it was Sundays only).
const PLAN_DAYS = 91
const addDays = (ds, k) => { const [y, m, d] = ds.split('-').map(Number); return dateParts(new Date(y, m - 1, d + k)) }
const localDate = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d) }

// Remembered on this screen only (localStorage)
const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback } catch { return fallback } }
const writeJson = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
// "Not today": names put off, for today's date only
const NOT_TODAY_KEY = 'out_not_today'
// Who picks next takes turns with every outing that's happened; "Pass"
// moves it along here until the next outing resets the turn
const PASS_KEY = 'out_chooser_pass'
// Cost / effort / dogs filters
const FILTERS_KEY = 'out_filters'
const NO_FILTERS = { cost: null, effort: null, dogs: false }
// The four ways in (remembered on this screen)
const VIEWS = [
  { id: 'go', label: 'Let’s Go', hint: 'What suits right now' },
  { id: 'explore', label: 'Explore', hint: 'Places and ideas' },
  { id: 'horizon', label: 'On the Horizon', hint: 'Coming up and seasonal' },
  { id: 'ours', label: 'Our Adventures', hint: 'Saved places and memories' },
]
const VIEW_KEY = 'out_view'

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
  const [view, setViewState] = useState(() => { const v = readJson(VIEW_KEY, 'go'); return VIEWS.some(x => x.id === v) ? v : 'go' })
  const setView = v => { setViewState(v); writeJson(VIEW_KEY, v) }
  useClock() // re-render each minute, so "Right now" stays true
  const t = now()
  const todayStr = dateParts(t)
  const { calDays, loaded, loadedAt: calAt, failed } = useCalendarDays(PLAN_DAYS)
  const adventures = useHubTable('adventures')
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
  const [only, setOnly] = useState('')               // a family member's picks only
  const [surprise, setSurprise] = useState(false)
  const [voting, setVoting] = useState(null)         // initial PollForm fields
  const [collection, setCollection] = useState(false)
  const [note, setNote] = useState('')               // a short "done" message
  const [filters, setFiltersState] = useState(() => ({ ...NO_FILTERS, ...readJson(FILTERS_KEY, {}) }))
  const [editingFilters, setEditingFilters] = useState(false)
  const setFilters = f => { setFiltersState(f); writeJson(FILTERS_KEY, f); setShuffle(0) }
  const [notToday, setNotToday] = useState(() => readJson(NOT_TODAY_KEY, { date: '', names: [] }))
  const [pass, setPass] = useState(() => readJson(PASS_KEY, { count: -1, skips: 0 }))
  const polls = useHubTable('polls')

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
  const hidden = useMemo(() => new Set(notToday.date === todayStr ? notToday.names : []), [notToday, todayStr])
  // What the ranking needs to know (utils/outingRanking.js): the free time
  // picked, its forecast and daylight, the last few outings, the filters
  const recent = useMemo(() => planRows.filter(r => r.date < todayStr).map(r => {
    const name = r.adventure || r.plan
    const place = adventures.rows.find(a => a.name.toLowerCase() === name.toLowerCase())
    return { date: r.date, name, category: place ? categoryOf(place).id : null }
  }), [planRows, adventures.rows, todayStr])
  const ctxFor = o => {
    const sun = o ? sunTimes(localDate(o.date)) : null
    return {
      opp: o, season: seasonOf(o ? localDate(o.date) : t), todayStr,
      sky: o ? readSky(forecast[o.date]) : null,
      sun: sun ? { rise: sun.rise * 60, set: sun.set * 60 } : null,
      recent, filters, planned, hidden, only,
    }
  }
  const ctx = ctxFor(opp)
  const board = curateBoard(adventures.rows, { ...ctx, category, shuffle })

  // Whose turn to pick: one turn per outing that's happened
  const pastCount = planRows.filter(r => r.date < todayStr).length
  const skips = pass.count === pastCount ? pass.skips : 0
  const chooser = FAMILY[(pastCount + skips) % FAMILY.length]
  const passTurn = () => { const next = { count: pastCount, skips: skips + 1 }; setPass(next); writeJson(PASS_KEY, next) }

  const flash = text => { setNote(text); setTimeout(() => setNote(n => (n === text ? '' : n)), 4000) }
  const putOff = a => {
    const next = { date: todayStr, names: [...(notToday.date === todayStr ? notToday.names : []), a.name] }
    setNotToday(next); writeJson(NOT_TODAY_KEY, next)
    setDetail(null)
    flash(`${a.name} is off the board until tomorrow`)
  }
  const interest = (a, who, on) => adventures.toggleMember(a, 'interested', who, on)
  const save = (a, on) => adventures.update(a, { saved: on ? 'Yes' : 'No' })
  const skip = (a, on) => { adventures.update(a, { skip: on ? 'Yes' : '' }); if (on) { setDetail(null); flash(`Won’t suggest ${a.name} again (it’s under All places)`) } }
  const been = (a, on) => adventures.update(a, { been: on ? 'Yes' : '' })
  const startVote = () => setVoting({
    question: opp ? `Where should we go ${opp.kind === 'now' ? 'right now' : opp.label}?` : 'Where should we go next?',
    kind: 'Outing',
    options: board.cards.map(c => c.a.name).slice(0, 4),
  })
  const present = new Set(adventures.rows.map(a => categoryOf(a).id))
  const have = new Set(adventures.rows.map(a => a.name.toLowerCase()))
  const starters = ADVENTURE_STARTERS.filter(a => !have.has(a.name.toLowerCase()))
  // Starter ideas are suggestions, not the family's list: not saved
  const addStarters = () => adventures.addMany(starters.map(a => ({ ...a, been: '', drive: '', added: todayStr, saved: '' })))
  const detailRow = detail != null ? adventures.rows.find(a => a.id === detail) : null

  const selectOpp = id => { setOppId(id); setShuffle(0) }
  const pickDay = ds => {
    const o = opportunityFor(events, ds, t)
    setPicked(o)
    selectOpp(o.id)
  }

  // Plan a place: for the free time picked, or the next free weekend day
  const nextOpenDay = () => (opps.find(o => ['weekend', 'open', 'holiday'].includes(o.kind)) || opps[0])?.date || addDays(todayStr, (7 - t.getDay()) % 7)
  const planPlace = (a, when = opp) => {
    setDetail(null)
    setSurprise(false)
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
    <div className="out-page" data-view={view}>
      <nav className="out-views" aria-label="Outings">
        {VIEWS.map(v => (
          <button key={v.id} type="button" className={`out-view${view === v.id ? ' is-on' : ''}`} aria-pressed={view === v.id} onClick={() => setView(v.id)}>
            <b>{v.label}</b><small>{v.hint}</small>
          </button>
        ))}
        {view === 'explore' && <button type="button" className="out-view out-view-all" onClick={() => setCollection(true)}><b>Browse all places</b><small>Every saved idea</small></button>}
      </nav>
      <div className="out-strip">
        <HScroll className="out-opps" role="group" aria-label="Free time">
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
        </HScroll>
        <div className="out-strip-actions">
          <button type="button" className="out-add is-surprise" onClick={() => setSurprise(true)} disabled={!adventures.rows.length}>
            <Icon name="dice" size="1em" /> Surprise us
          </button>
          <button type="button" className="out-add" onClick={() => setEditing({})}>
            <Icon name="plus" size="1em" /> Add an idea
          </button>
        </div>
      </div>

      <div className="out-main">
        <DiscoveryBoard
          board={board}
          opp={opp}
          category={category}
          onCategory={c => { setCategory(c); setShuffle(0) }}
          present={present}
          only={only}
          onOnly={o => { setOnly(o); setShuffle(0) }}
          onShuffle={() => setShuffle(s => s + 1)}
          onVote={startVote}
          onOpen={a => setDetail(a.id)}
          onPlan={a => planPlace(a)}
          onInterest={interest}
          onSave={save}
          onNotToday={putOff}
          loading={adventures.status === 'loading'}
          failed={adventures.status === 'error'}
          onRetry={adventures.reload}
          isEmpty={adventures.rows.length === 0}
          starterCount={starters.length}
          onAddStarters={addStarters}
          onAdd={() => setEditing({})}
          filters={filters}
          onFilters={() => setEditingFilters(true)}
          onClearFilter={k => setFilters({ ...filters, [k]: NO_FILTERS[k] })}
          saveError={adventures.saveError || planTable.saveError}
        />
        <div className="out-side">
          <UpcomingPanel
            plans={upcoming}
            loaded={planTable.status !== 'loading'}
            failed={planTable.status === 'error'}
            freshness={[['calendar', calAt], ['plans', planTable.loadedAt]]}
            chooser={adventures.rows.length ? chooser : null}
            onChooser={() => { setOnly(only === chooser ? '' : chooser); setShuffle(0) }}
            onPass={passTurn}
            onEdit={p => setPlanning({ initial: p, origDate: p.date })}
          />
          <BucketPanel table={adventures} todayStr={todayStr} onOpen={a => setDetail(a.id)} onBeen={been} onAll={() => setCollection(true)} />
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
          check={opp ? { label: opp.label, x: assess(detailRow, ctx) } : null}
          onPlan={() => planPlace(detailRow)}
          onEdit={() => { setEditing(detailRow); setDetail(null) }}
          onBeen={() => been(detailRow, !/^(yes|true|y|1)$/i.test(detailRow.been || ''))}
          onSave={on => save(detailRow, on)}
          onSkip={on => skip(detailRow, on)}
          onNotToday={() => putOff(detailRow)}
          onInterest={interest}
          onClose={() => setDetail(null)}
        />
      )}
      {editing && (
        <AdventureForm
          adventure={editing}
          starters={starters}
          onAddStarters={() => { addStarters(); setEditing(null) }}
          // Someone adding a place themselves puts it on the bucket list
          onSave={fields => (editing.id ? adventures.update(editing, fields) : adventures.add({ been: '', saved: 'Yes', added: todayStr, ...fields }))}
          onDelete={() => adventures.remove(editing)}
          onClose={() => setEditing(null)}
        />
      )}
      {surprise && (
        <SurpriseUs adventures={adventures.rows} opp={opp} opps={opps} ctxFor={ctxFor}
          onPlan={(a, when) => planPlace(a, when)} onOpen={a => { setSurprise(false); setDetail(a.id) }} onClose={() => setSurprise(false)} />
      )}
      {collection && (
        <CollectionModal rows={adventures.rows} season={seasonOf(t)} onOpen={a => setDetail(a.id)} onBeen={been} onClose={() => setCollection(false)} />
      )}
      {voting && (
        <PollForm initial={voting} onClose={() => setVoting(null)}
          onSave={p => {
            polls.add(p); setVoting(null)
            setTimeout(() => announceChange('polls'), 1500)
            flash('Vote started. It’s on the Bulletin Board on At a Glance.')
          }} />
      )}
      {note && <div className="out-toast" role="status">{note}</div>}
      {editingFilters && <FiltersModal filters={filters} onChange={setFilters} present={present} category={category}
        onCategory={c => { setCategory(c); setShuffle(0) }} onClose={() => setEditingFilters(false)} />}
      {pickingDay && (
        <PickDay todayStr={todayStr} lastDay={addDays(todayStr, PLAN_DAYS - 1)} freeOn={freeOn} onPick={pickDay} onClose={() => setPickingDay(false)} />
      )}
    </div>
  )
}
