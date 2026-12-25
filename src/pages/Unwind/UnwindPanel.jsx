import { KIDS, PARENTS } from '../../family/household'
import CollectionArt from '../../components/CollectionArt/CollectionArt'
import { useMemo, useState } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import AsOf from '../../components/AsOf/AsOf'
import Icon from '../../components/Icon/Icon'
import Modal, { Field } from '../../components/Modal/Modal'
import Chips from '../../components/Chips/Chips'
import useHubTable from '../../api/useHubTable'
import useFamilyContext from '../../family/useFamilyContext'
import { announceChange } from '../../family/useFamilyData'
import { useIntent } from '../../utils/intents'
import { appNow } from '../../scene/sky'
import { dateParts } from '../../utils/calendar'
import { PollForm, PollModal, parseVotes, pollLeader } from '../Glance/Bulletin'
import {
  SERVICES, MOODS, AUDIENCES, FLAGS, STATUSES, GROUPS, RATINGS, DURATIONS,
  listOf, watchStatus, isShow, runtimeOf, mergeActivities, pickCandidates, pickReason, freeEvening, eveningHeadline, contentNote,
} from './unwindRules'
import { Section, Poster, ServiceTag } from './unwindShared'

// ── Unwind: what sounds fun tonight? ───────────────────────────────────
//   Tonight's Pick    one suggestion that fits the evening (see
//                     unwindRules.js), with Something Else / Movie Instead /
//                     Surprise Us. A suggestion, never a plan, until someone
//                     taps "Let's…" — then it's tonight's plan (and the
//                     house in the header gets the popcorn out).
//   Now Watching      series in progress: +1 episode, pause, finish…
//   Watchlist         everything to watch, searchable and filterable
//   Coming Soon       unreleased movies and next seasons
//   Beyond the Screen low-effort things to do together
//   Family Favorites  what the family loved
// Votes use the same family voting as the Bulletin Board.
const today = () => dateParts(appNow())
const nowIso = () => appNow().toISOString()
// A saved date or timestamp as a local date (a timestamp's UTC day can be tomorrow's)
const asDate = v => { const s = String(v || ''); return new Date(s.length <= 10 ? `${s}T12:00:00` : s) }

export default function UnwindPanel() {
  const watch = useHubTable('watch')
  const acts = useHubTable('activities', { key: 'name' })
  const polls = useHubTable('polls')
  const { ctx } = useFamilyContext()
  const now = appNow()
  const [time, setTime] = useState('')
  const [choosing, setChoosing] = useState(false) // the other ways to pick
  const [prefer, setPrefer] = useState('')
  const [skip, setSkip] = useState(0)
  const [surprise, setSurprise] = useState(null)
  const [editing, setEditing] = useState(null)      // watch item or {} new
  const [activity, setActivity] = useState(null)    // activity to act on
  const [newAct, setNewAct] = useState(false)
  const [voteOpen, setVoteOpen] = useState(null)    // initial options for a new vote
  const [poll, setPoll] = useState(null)
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState({ services: '', moods: '', audience: '', duration: '', noFlags: '', status: 'Want to Watch', type: '' })
  const [showFilters, setShowFilters] = useState(false)

  useIntent('unwind', intent => { if (intent !== 'watch') return false; document.querySelector('.as-unwind')?.scrollIntoView({ behavior: 'smooth' }); return true })

  const activities = useMemo(() => mergeActivities(acts.rows), [acts.rows])
  const avail = time ? DURATIONS.find(d => d.id === time).max : freeEvening(ctx, now)
  const candidates = useMemo(() => pickCandidates({ ctx, watch: watch.rows, activities, now, minutes: time ? avail : undefined, prefer }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, watch.rows, activities, time, prefer, Math.floor(now.getTime() / 600000)])
  const pick = candidates.length ? (surprise != null ? candidates[surprise % Math.min(candidates.length, 6)] : candidates[skip % candidates.length]) : null

  // Tonight's plan: whatever's been picked for today
  const planned = [...watch.rows.filter(w => w.planned === today()).map(item => ({ kind: isShow(item) ? 'series' : 'movie', item })),
    ...activities.filter(a => a.planned === today()).map(item => ({ kind: 'activity', item }))][0]
  const changed = () => announceChange('watch', 'activities')
  const saveWatch = (w, fields) => { if (w.id) watch.update(w, fields); else watch.add(fields); changed() }
  const saveAct = (a, fields) => { acts.upsert({ name: a.name, ...fields }); changed() }
  const planIt = c => (c.kind === 'activity' ? saveAct(c.item, { planned: today() }) : saveWatch(c.item, { planned: today() }))
  const unplan = c => (c.kind === 'activity' ? saveAct(c.item, { planned: '' }) : saveWatch(c.item, { planned: '' }))
  const episodeDone = w => saveWatch(w, { episode: String((parseInt(w.episode, 10) || 0) + 1), status: 'Watching', lastWatched: nowIso(), planned: '' })

  // Votes about entertainment: open ones, and one decided today waiting to be confirmed
  const funPolls = polls.rows.filter(p => /movie|show|game|activity/i.test(p.kind || '') || /watch|tonight|game/i.test(p.question || ''))
  const openPolls = funPolls.filter(p => !/closed/i.test(p.status))
  const decided = funPolls.find(p => /closed/i.test(p.status) && p.closes === today() && pollLeader(p).leaders.length === 1)
  const decidedItem = decided && (watch.rows.find(w => w.title.toLowerCase() === pollLeader(decided).leaders[0].toLowerCase()) || activities.find(a => a.name.toLowerCase() === pollLeader(decided).leaders[0].toLowerCase()))

  const st = watchStatus
  const nowWatching = watch.rows.filter(w => isShow(w) && ['Watching', 'Paused'].includes(st(w))).sort((a, b) => (st(a) === 'Paused') - (st(b) === 'Paused'))
  const comingSoon = watch.rows.filter(w => ['Awaiting Release', 'Awaiting Another Season'].includes(st(w))).sort((a, b) => String(a.release || '9').localeCompare(String(b.release || '9')))
  const favorites = [...watch.rows.filter(w => /loved|pretty good/i.test(w.rating || '')).map(i => ({ kind: 'watch', i })), ...activities.filter(a => /loved|pretty good/i.test(a.rating || '') || /yes/i.test(a.favorite || '')).map(i => ({ kind: 'act', i }))]
  const dur = DURATIONS.find(d => d.id === filters.duration)
  const listed = watch.rows.filter(w => {
    if (filters.status && st(w) !== filters.status) return false
    if (filters.type && (filters.type === 'Show') !== isShow(w)) return false
    if (q && !`${w.title} ${w.description || ''} ${w.notes || ''}`.toLowerCase().includes(q.toLowerCase())) return false
    if (filters.services && !listOf(filters.services).includes(w.service || 'Other')) return false
    if (filters.moods && !listOf(filters.moods).some(m => listOf(w.moods).includes(m))) return false
    if (filters.audience && !listOf(w.audience).includes(filters.audience)) return false
    if (dur && !(runtimeOf(w) >= dur.min && runtimeOf(w) < dur.max)) return false
    // "Leave out": anything flagged with these — and anything not checked yet, since unknown isn't safe
    if (filters.noFlags && (!listOf(w.flags).length || listOf(filters.noFlags).some(f => listOf(w.flags).includes(f)))) return false
    return true
  })
  const filterCount = ['services', 'moods', 'audience', 'duration', 'noFlags', 'type'].filter(k => filters[k]).length

  const pickVerb = c => (c.kind === 'activity' ? "Let's Do It" : "Let's Watch")
  const pickTitle = c => c.item.title || c.item.name

  return (
    <Panel className="as-panel as-unwind">
      <PanelHeader title="Watch"
        note={<AsOf parts={[['watch', watch.loadedAt], ['activities', acts.loadedAt], ['polls', polls.loadedAt]]} />}
        actions={<>
        <button className="add-btn" onClick={() => setVoteOpen(candidates.slice(0, 3).map(pickTitle))} title="Let the family vote"><Icon name="vote" size="1em" /> Vote</button>
        <button className="add-btn" onClick={() => setEditing({})}><Icon name="plus" size="1em" /> Title</button>
      </>} />
      <div className="as-scroll" data-fit-scroll>
        {/* ── Tonight's Pick ── */}
        <div className="un-pick-card">
          <CollectionArt scene="cinema" />
          {planned ? (
            <>
              <span className="un-kicker"><Icon name="sparkle" size="1em" /> Tonight's plan</span>
              <div className="un-pick-main">
                {planned.kind !== 'activity' && <Poster title={planned.item.title} src={planned.item.poster} className="is-feature" />}
                <div className="un-pick-text">
                  <div className="un-pick-title">{pickTitle(planned)}</div>
                  <div className="un-pick-why">{pickReason(planned)}</div>
                </div>
              </div>
              <div className="un-pick-btns">
                {planned.kind === 'series'
                  ? <button className="gl-btn is-primary" onClick={() => episodeDone(planned.item)}><Icon name="check" size="1em" /> Watched an episode</button>
                  : planned.kind === 'movie'
                    ? <button className="gl-btn is-primary" onClick={() => saveWatch(planned.item, { status: 'Finished', lastWatched: nowIso(), planned: '' })}><Icon name="check" size="1em" /> We watched it</button>
                    : <button className="gl-btn is-primary" onClick={() => setActivity(planned.item)}><Icon name="check" size="1em" /> We did it</button>}
                <button className="gl-btn" onClick={() => unplan(planned)}>Change plans</button>
              </div>
            </>
          ) : (
            <>
              <span className="un-kicker"><Icon name="sparkle" size="1em" /> Tonight's pick · {eveningHeadline(ctx, now, avail)}</span>
              {pick ? (
                <div className="un-pick-main">
                  {pick.kind !== 'activity' ? <Poster title={pick.item.title} src={pick.item.poster} className="is-feature" /> : <span className="as-poster is-blank is-feature is-activity"><Icon name="sparkle" size="1.4em" /></span>}
                  <div className="un-pick-text">
                    <div className="un-pick-title">{pickTitle(pick)}</div>
                    <div className="un-pick-why">{pickReason(pick)}</div>
                    {pick.kind !== 'activity' && <div className="un-pick-meta"><ServiceTag service={pick.item.service} />{listOf(pick.item.audience).includes('Whole family') || !pick.item.audience ? <span className="un-flags">{contentNote(pick.item)}</span> : <span className="un-flags">{pick.item.audience}</span>}</div>}
                  </div>
                </div>
              ) : <div className="as-empty">Nothing fits that — try another length, or add to the watchlist.</div>}
              <div className="un-pick-btns">
                {pick && <button className="gl-btn is-primary" onClick={() => planIt(pick)}>{pickVerb(pick)}</button>}
                <button className="gl-btn" onClick={() => { setSurprise(null); setSkip(s => s + 1) }}>Something Else</button>
                <button className="gl-btn" aria-expanded={choosing} onClick={() => setChoosing(c => !c)}>
                  Choose differently{time && ` · ${DURATIONS.find(d => d.id === time).label}`}
                </button>
              </div>
            </>
          )}
          {choosing && !planned && (
          <div className="un-choose">
          <div className="un-pick-btns">
            {prefer !== 'movie' && <button className="gl-btn" onClick={() => { setPrefer('movie'); setSkip(0); setSurprise(null) }}>Movie Instead</button>}
            {prefer && <button className="gl-btn" onClick={() => { setPrefer(''); setSkip(0) }}>Anything</button>}
            <button className="gl-btn" onClick={() => setSurprise(Math.floor(Math.random() * 1000))}><Icon name="dice" size="1em" /> Surprise Us</button>
          </div>
          <div className="as-filters un-time" role="group" aria-label="How much time">
            <button className={`as-chip${!time ? ' is-on' : ''}`} onClick={() => setTime('')}>Whatever fits</button>
            {DURATIONS.map(d => <button key={d.id} className={`as-chip${time === d.id ? ' is-on' : ''}`} onClick={() => { setTime(d.id); setSkip(0) }}>{d.label}</button>)}
          </div>
          </div>
          )}
        </div>

        {(openPolls.length > 0 || decided) && (
          <div className="un-votes">
            {decided && decidedItem && !decidedItem.planned && (
              <button className="un-vote is-decided" onClick={() => (decidedItem.title ? saveWatch(decidedItem, { planned: today() }) : saveAct(decidedItem, { planned: today() }))}>
                <Icon name="vote" size="1em" /> The family picked <b>{pollLeader(decided).leaders[0]}</b> — make it tonight's plan
              </button>
            )}
            {openPolls.map(p => (
              <button key={p.id} className="un-vote" onClick={() => setPoll(p)}><Icon name="vote" size="1em" /> {p.question} · {Object.keys(parseVotes(p.votes)).length} voted</button>
            ))}
          </div>
        )}

        <Section id="un-now" title="Now Watching" count={nowWatching.length} empty="Nothing in progress — start a series from the watchlist">
          <div className="un-shelf">
            {nowWatching.map(w => (
              <div key={w.id} className={`un-show${st(w) === 'Paused' ? ' is-paused' : ''}`}>
                <button className="un-show-art" onClick={() => setEditing(w)} aria-label={`${w.title} details`}><Poster title={w.title} src={w.poster} /></button>
                <span className="un-show-title">{w.title}</span>
                <span className="un-show-meta"><ServiceTag service={w.service} /> S{w.season || 1} · E{w.episode || 0}</span>
                <span className="un-show-meta">{st(w) === 'Paused' ? 'Paused' : w.group || 'Whole family'}</span>
                {st(w) === 'Paused'
                  ? <button className="gl-btn" onClick={() => saveWatch(w, { status: 'Watching' })}>Resume</button>
                  : <button className="gl-btn" onClick={() => episodeDone(w)} title="Mark the next episode watched"><Icon name="check" size="1em" /> +1 episode</button>}
              </div>
            ))}
          </div>
        </Section>

        <Section id="un-list" title="Watchlist" count={listed.length}
          actions={<button className={`as-chip${filterCount ? ' is-on' : ''}`} onClick={() => setShowFilters(s => !s)}>Filters{filterCount ? ` (${filterCount})` : ''}</button>}>
          <input className="as-input un-search" type="search" placeholder="Search the watchlist" value={q} onChange={e => setQ(e.target.value)} />
          <div className="as-filters">
            {['Want to Watch', 'Watching', 'Finished', ''].map(s => <button key={s || 'all'} className={`as-chip${filters.status === s ? ' is-on' : ''}`} onClick={() => setFilters(f => ({ ...f, status: s }))}>{s || 'All'}</button>)}
          </div>
          {showFilters && (
            <div className="un-filterbox">
              <Field label="Type" group><Chips options={['Movie', 'Show']} value={filters.type} onChange={v => setFilters(f => ({ ...f, type: v }))} label="Type" /></Field>
              <Field label="Service" group><Chips options={SERVICES} multi value={filters.services} onChange={v => setFilters(f => ({ ...f, services: v }))} label="Service" /></Field>
              <Field label="Mood" group><Chips options={MOODS} multi value={filters.moods} onChange={v => setFilters(f => ({ ...f, moods: v }))} label="Mood" /></Field>
              <Field label="For" group><Chips options={AUDIENCES} value={filters.audience} onChange={v => setFilters(f => ({ ...f, audience: v }))} label="Audience" /></Field>
              <Field label="Length" group><Chips options={DURATIONS.slice(0, 4).map(d => d.label)} value={dur?.label || ''} onChange={v => setFilters(f => ({ ...f, duration: DURATIONS.find(d => d.label === v)?.id || '' }))} label="Length" /></Field>
              <Field label="Leave out (and anything not checked)" group><Chips options={FLAGS} multi value={filters.noFlags} onChange={v => setFilters(f => ({ ...f, noFlags: v }))} label="Leave out" /></Field>
              <button className="gl-link-btn" onClick={() => setFilters({ services: '', moods: '', audience: '', duration: '', noFlags: '', status: filters.status, type: '' })}>Clear filters</button>
            </div>
          )}
          <div className="un-list">
            {listed.length === 0 && <div className="as-empty">Nothing matches</div>}
            {listed.map(w => (
              <button key={w.id} className="un-row" onClick={() => setEditing(w)}>
                <Poster title={w.title} src={w.poster} className="is-small" />
                <span className="un-row-body">
                  <span className="un-row-title">{w.title} <span className="un-type">{isShow(w) ? 'Series' : 'Movie'}</span></span>
                  <span className="un-row-meta"><ServiceTag service={w.service} />{w.runtime && `${w.runtime} min`}{listOf(w.moods).length > 0 && ` · ${listOf(w.moods).slice(0, 3).join(', ')}`}</span>
                  <span className={`un-flags${listOf(w.flags).length ? ' is-flagged' : ''}`}>{contentNote(w)}</span>
                </span>
              </button>
            ))}
          </div>
        </Section>

        <Section id="un-soon" title="Coming Soon" count={comingSoon.length} defaultOpen={comingSoon.length > 0} empty="Unreleased movies and next seasons you're waiting for">
          {comingSoon.map(w => {
            const out = w.release && w.release <= today()
            return (
              <div key={w.id} className="un-soon">
                <button className="un-soon-body" onClick={() => setEditing(w)}>
                  <b>{w.title}</b> <span className="un-row-meta">{st(w) === 'Awaiting Another Season' ? 'Next season' : 'New release'}{w.release ? ` · ${new Date(w.release + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ' · date TBA'}{w.notes ? ` · ${w.notes}` : ''}</span>
                </button>
                {out && <button className="gl-btn" onClick={() => saveWatch(w, { status: isShow(w) && st(w) === 'Awaiting Another Season' ? 'Watching' : 'Want to Watch' })}>It's out — {isShow(w) && st(w) === 'Awaiting Another Season' ? 'start watching' : 'to watchlist'}</button>}
              </div>
            )
          })}
        </Section>

        <Section id="un-beyond" title="Beyond the Screen" count={activities.length}
          actions={<>
            <button className="as-chip" onClick={() => { setPrefer('activity'); setSurprise(Math.floor(Math.random() * 1000)) }}><Icon name="dice" size="0.95em" /> Surprise Us</button>
            <button className="as-chip" onClick={() => setNewAct(true)}><Icon name="plus" size="0.95em" /> Idea</button>
          </>}>
          <div className="un-acts">
            {activities.map(a => (
              <button key={a.name} className={`un-act${/yes/i.test(a.favorite || '') ? ' is-fav' : ''}${a.planned === today() ? ' is-planned' : ''}`} onClick={() => setActivity(a)}>
                <span className="un-act-name">{a.name}</span>
                <span className="un-act-meta">{a.flexible ? 'Flexible' : `${a.minutes} min`} · {a.setting || 'Indoors'}{a.lastDone ? ` · last ${asDate(a.lastDone).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section id="un-favs" title="Family Favorites" count={favorites.length} defaultOpen={false} empty="Rate what you watch and do — the ones you love collect here">
          <div className="un-acts">
            {favorites.map(({ kind, i }) => (
              <button key={kind + (i.id || i.name)} className="un-act is-fav" onClick={() => (kind === 'watch' ? setEditing(i) : setActivity(i))}>
                <span className="un-act-name">{i.title || i.name}</span>
                <span className="un-act-meta">{i.rating || 'Favorite'}{kind === 'watch' ? ` · ${isShow(i) ? 'Series' : 'Movie'}` : ' · Beyond the Screen'}</span>
              </button>
            ))}
          </div>
        </Section>
      </div>

      {editing && <WatchForm item={editing} onClose={() => setEditing(null)}
        onSave={f => { saveWatch(editing, f); setEditing(null) }}
        onDelete={() => { watch.remove(editing); changed(); setEditing(null) }} />}
      {activity && <ActivityModal a={activity} onClose={() => setActivity(null)} onSave={f => { saveAct(activity, f); setActivity(null) }} />}
      {newAct && <ActivityForm onClose={() => setNewAct(false)} onSave={f => { saveAct(f, { ...f, custom: 'Yes' }); setNewAct(false) }} />}
      {voteOpen && <PollForm initial={{ question: 'What should we do tonight?', kind: 'Activity', options: voteOpen }} onClose={() => setVoteOpen(null)}
        onSave={p => { polls.add(p); setVoteOpen(null); setTimeout(() => announceChange('polls'), 1500) }} />}
      {poll && (
        <PollModal poll={polls.rows.find(p => p.id === poll.id) || poll} onClose={() => setPoll(null)}
          onVote={(p, who, i) => polls.vote(p, who, i)}
          onCloseVote={p => { polls.update(p, { status: 'Closed', closes: today() }); setPoll(null) }}
          onDelete={p => { polls.remove(p); setPoll(null) }} />
      )}
    </Panel>
  )
}

// ── A title: only the name is needed ──
function WatchForm({ item, onClose, onSave, onDelete }) {
  const isNew = !item.id
  const [f, setF] = useState({
    title: item.title || '', type: isShow(item) ? 'Show' : item.type ? 'Movie' : 'Movie', status: item.status ? watchStatus(item) : 'Want to Watch',
    service: item.service || '', season: item.season || '', episode: item.episode || '', group: item.group || '', runtime: item.runtime || '',
    moods: item.moods || '', flags: item.flags || '', audience: item.audience || '', notes: item.notes || '', poster: item.poster || '',
    description: item.description || '', release: item.release || '', rating: item.rating || '',
  })
  const [more, setMore] = useState(!isNew)
  const [confirm, setConfirm] = useState(false)
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const show = f.type === 'Show'
  return (
    <Modal title={isNew ? 'Add to the watchlist' : f.title || 'Title'} onClose={onClose}
      actions={<>
        {!isNew && (confirm ? <button className="overlay-btn danger" onClick={onDelete}>Yes, remove</button> : <button className="overlay-btn cancel" style={{ color: 'var(--danger)' }} onClick={() => setConfirm(true)}>Delete</button>)}
        <button className="overlay-btn submit" disabled={!f.title.trim()} onClick={() => onSave({ ...f, title: f.title.trim() })}>{isNew ? 'Add' : 'Save'}</button>
      </>}>
      <Field label="Title"><input className="overlay-input" autoFocus value={f.title} onChange={e => set('title', e.target.value)} /></Field>
      <Field label="Type" group><Chips options={['Movie', 'Show']} value={f.type} onChange={v => set('type', v || 'Movie')} label="Type" /></Field>
      <Field label="Status" group><Chips options={STATUSES} value={f.status} onChange={v => set('status', v || 'Want to Watch')} label="Status" /></Field>
      {show && (
        <div className="as-form-row">
          <Field label="Season"><input className="overlay-input" inputMode="numeric" value={f.season} onChange={e => set('season', e.target.value)} /></Field>
          <Field label="Episodes watched"><input className="overlay-input" inputMode="numeric" value={f.episode} onChange={e => set('episode', e.target.value)} /></Field>
        </div>
      )}
      {!more ? <button type="button" className="gl-link-btn" onClick={() => setMore(true)}><Icon name="plus" size="1em" /> Service, moods, content, poster…</button> : (
        <>
          <Field label="Where" group><Chips options={SERVICES} value={f.service} onChange={v => set('service', v)} label="Service" /></Field>
          {show && <Field label="Watching together" group><Chips options={GROUPS} value={f.group} onChange={v => set('group', v)} label="Group" /></Field>}
          <div className="as-form-row">
            <Field label={show ? 'Minutes per episode' : 'Runtime (min)'}><input className="overlay-input" inputMode="numeric" value={f.runtime} onChange={e => set('runtime', e.target.value)} /></Field>
            <Field label="Release date"><input className="overlay-input" type="date" value={f.release} onChange={e => set('release', e.target.value)} /></Field>
          </div>
          <Field label="Mood" group><Chips options={MOODS} multi value={f.moods} onChange={v => set('moods', v)} label="Mood" /></Field>
          <Field label="Who it's for" group><Chips options={AUDIENCES} multi value={f.audience} onChange={v => set('audience', v)} label="Audience" /></Field>
          <Field label="Content (leave blank if you don't know — it shows as not checked)" group><Chips options={FLAGS} multi value={f.flags} onChange={v => set('flags', v)} label="Content" /></Field>
          <Field label="How was it?" group><Chips options={RATINGS} value={f.rating} onChange={v => set('rating', v)} label="Rating" /></Field>
          <Field label="Poster image link (optional)"><input className="overlay-input" value={f.poster} onChange={e => set('poster', e.target.value)} placeholder="https://…" /></Field>
          <Field label="About it"><textarea className="overlay-input" rows={2} value={f.description} onChange={e => set('description', e.target.value)} style={{ resize: 'none' }} /></Field>
          <Field label="Notes"><input className="overlay-input" value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
        </>
      )}
    </Modal>
  )
}

// ── Beyond the Screen: pick it, do it, love it, skip it ──
function ActivityModal({ a, onClose, onSave }) {
  const [note, setNote] = useState(a.notes || '')
  const [rating, setRating] = useState(a.rating || '')
  const isToday = a.planned === today()
  return (
    <Modal title={a.name} onClose={onClose}
      actions={<>
        <button className="overlay-btn cancel" onClick={() => onSave({ skipped: nowIso(), planned: '' })}>Skip it</button>
        <button className="overlay-btn cancel" onClick={() => onSave({ favorite: /yes/i.test(a.favorite || '') ? '' : 'Yes', notes: note, rating })}>{/yes/i.test(a.favorite || '') ? 'Unfavorite' : 'Favorite'}</button>
        {!isToday && <button className="overlay-btn cancel" onClick={() => onSave({ planned: today() })}>Plan for tonight</button>}
        <button className="overlay-btn submit" onClick={() => onSave({ lastDone: nowIso(), planned: '', notes: note, rating })}>We did it</button>
      </>}>
      <div className="un-act-meta">{a.flexible ? 'Flexible' : `About ${a.minutes} min`} · {a.setting || 'Indoors'}{a.season ? ` · ${a.season}` : ''}</div>
      {a.needs && <div className="un-act-meta">Needs: {a.needs}</div>}
      {a.lastDone && <div className="un-act-meta">Last time: {asDate(a.lastDone).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</div>}
      <Field label="How was it?" group><Chips options={RATINGS} value={rating} onChange={setRating} label="Rating" /></Field>
      <Field label="Note (optional)"><input className="overlay-input" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Try the lime syrup next time" /></Field>
    </Modal>
  )
}

function ActivityForm({ onClose, onSave }) {
  const [f, setF] = useState({ name: '', minutes: '30', setting: 'Indoors', season: '', needs: '', who: '' })
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  return (
    <Modal title="A new idea" onClose={onClose} actions={<button className="overlay-btn submit" disabled={!f.name.trim()} onClick={() => onSave({ ...f, name: f.name.trim() })}>Add</button>}>
      <Field label="What"><input className="overlay-input" autoFocus value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Backyard movie" /></Field>
      <div className="as-form-row">
        <Field label="About how long (min)"><input className="overlay-input" inputMode="numeric" value={f.minutes} onChange={e => set('minutes', e.target.value)} /></Field>
        <Field label="Needs (optional)"><input className="overlay-input" value={f.needs} onChange={e => set('needs', e.target.value)} /></Field>
      </div>
      <Field label="Where" group><Chips options={['Indoors', 'Outdoors']} value={f.setting} onChange={v => set('setting', v || 'Indoors')} label="Where" /></Field>
      <Field label="Seasons (none = any time)" group><Chips options={['Spring', 'Summer', 'Fall', 'Winter']} multi value={f.season} onChange={v => set('season', v)} label="Seasons" /></Field>
      <Field label="Best for" group><Chips options={[...KIDS, ...PARENTS]} people multi value={f.who} onChange={v => set('who', v)} label="Best for" /></Field>
    </Modal>
  )
}
