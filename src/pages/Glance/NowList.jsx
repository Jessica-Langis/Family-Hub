import { useEffect, useState } from 'react'
import Icon from '../../components/Icon/Icon'
import useHubTable from '../../api/useHubTable'
import { postForm, reportSaveFailure } from '../../api/saving'
import { announceSaved } from '../../api/saved'
import { announceChange } from '../../family/useFamilyData'
import { dateParts } from '../../utils/calendar'
import { todayItems, NOW_ROWS } from '../../family/todayItems'
import { getMe } from '../../family/device'
import { follow } from './glanceShared'
import { PollModal } from './Bulletin'

// ── Today's short list, over the scene ────────────────────────────────
// Three at most, with the thing you'd do on the row itself: tick a to-do,
// open a vote. The rest is one tap away in Details.

export default function NowList({ ctx, data, onOpen, except = '' }) {
  const [me, setMeState] = useState(getMe)
  const [ticked, setTicked] = useState({}) // to-dos ticked here, kept on screen so a slip can be undone
  const [vote, setVote] = useState(null)
  useEffect(() => {
    const on = () => setMeState(getMe())
    window.addEventListener('hb-device', on)
    return () => window.removeEventListener('hb-device', on)
  }, [])

  // A ticked to-do is shown from what it was, so it doesn't vanish
  const chores = (data.chores || []).map(c => ticked[c.uid || c.id] || c)
  // `except`: what the headline already says, so it isn't said twice
  const items = todayItems(ctx, { ...data, chores }, me).filter(a => !except || a.text !== except)
  const rows = items.slice(0, NOW_ROWS)
  if (!rows.length) return null

  function tick(chore) {
    const key = chore.uid || chore.id
    const done = !ticked[key]
    setTicked(s => { const next = { ...s }; if (done) next[key] = chore; else delete next[key]; return next })
    const send = () => postForm({ type: 'chores', action: 'toggle', uid: chore.uid || '', done: String(done) })
      .then(() => { announceSaved('chores'); announceChange('chores') })
    send().catch(err => reportSaveFailure(err, send))
  }

  return (
    <div className="gl-now" role="group" aria-label="What matters now">
      <h2 className="gl-sec">To take care of</h2>
      <ul>
        {rows.map(a => {
          const done = a.chore && !!ticked[a.chore.uid || a.chore.id]
          return (
            <li key={a.id} className={`gl-now-row${a.urgency >= 75 ? ' is-urgent' : ''}${done ? ' is-done' : ''}`}>
              {a.chore
                ? <button type="button" className="gl-now-tick" aria-pressed={done} aria-label={done ? `Reopen ${a.text}` : `Done: ${a.text}`} onClick={() => tick(a.chore)}>{done && <Icon name="check" size="1em" />}</button>
                : <Icon name={a.icon || 'alert'} size="1.15em" className="gl-now-icon" />}
              <button type="button" className="gl-now-body" onClick={() => (a.poll ? setVote(a.poll) : follow(a, onOpen))}>
                <b>{a.text}</b>
                {a.sub && <span>{a.sub}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {vote && <Vote poll={vote} onClose={() => setVote(null)} />}
    </div>
  )
}

// The same vote window as Family, loaded only when one is opened
function Vote({ poll, onClose }) {
  const polls = useHubTable('polls')
  const current = polls.rows.find(p => (poll.rowId ? p.rowId === poll.rowId : p.id === poll.id)) || poll
  const changed = () => setTimeout(() => { announceSaved('polls'); announceChange('polls') }, 1500)
  return (
    <PollModal poll={current} onClose={onClose}
      onVote={(p, who, i) => { polls.vote(p, who, i); changed() }}
      onCloseVote={p => { polls.update(p, { status: 'Closed', closes: dateParts(new Date()) }); changed(); onClose() }}
      onDelete={p => { polls.remove(p); changed(); onClose() }} />
  )
}
