import Icon from '../../components/Icon/Icon'
import { goTo } from '../../utils/intents'

// ── Three or four things you might want to do right now ───────────────
// Picked by what's going on (a tournament coming, Sunday unplanned, an
// open evening, no dinner yet); each opens the dialog that already does
// it on its own tab. Never the whole list at once.
export default function QuickActions({ ctx, polls = [], onDay, onPost, onVote }) {
  const { tc, dinner, tourney, sundayOpen, plans, sunday, opportunities } = ctx
  const h = tc.hour
  const actions = [
    !dinner.tonight && h < 19.5 && { id: 'dinner', icon: 'utensils', label: 'Pick Dinner', score: h >= 12 ? 88 : 55, run: () => goTo('recipes', 'pick-dinner') },
    dinner.tonight && h >= 19.5 && !dinner.tomorrow && { id: 'dinner-tmrw', icon: 'utensils', label: "Plan Tomorrow's Dinner", score: 60, run: () => goTo('recipes', `pick-dinner:${ctx.tomorrowStr}`) },
    tourney && tourney.state === 'before' && tourney.dayIn <= 2 && { id: 'prep', icon: 'backpack', label: 'Tournament Prep', score: tourney.prep && tourney.prep.done >= tourney.prep.total ? 50 : 90, run: () => goTo('wrestling', `prep:${tourney.t.key}`) },
    [4, 5, 6].includes(tc.dow) && sundayOpen && !plans[sunday] && { id: 'sunday', icon: 'mountain', label: 'Plan Sunday', score: 72, run: () => goTo('outings', 'plan-sunday') },
    opportunities.some(o => o.id === 'movie') && { id: 'movie', icon: 'film', label: 'Choose a Movie', score: tc.isFriday || tc.isSaturday ? 78 : 64, run: () => goTo('unwind', 'watch') },
    h >= 16 && { id: 'tomorrow', icon: 'calendar', label: 'View Tomorrow', score: h >= 19 ? 70 : 45, run: () => onDay(ctx.tomorrowStr) },
    { id: 'grocery', icon: 'basket', label: 'Add Groceries', score: tc.isWeekend || tc.isFriday ? 62 : 44, run: () => goTo('unwind', 'add-grocery') },
    { id: 'task', icon: 'check', label: 'Add a Task', score: tc.part === 'morning' ? 46 : 36, run: () => goTo('unwind', 'add-task') },
    { id: 'note', icon: 'pin', label: 'Post a Note', score: 34, run: onPost },
    !polls.some(p => !/closed/i.test(p.status)) && { id: 'vote', icon: 'vote', label: 'Start a Vote', score: tc.isFriday || tc.isSaturday ? 52 : 28, run: onVote },
  ].filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 4)

  return (
    <nav className="gl-actions" aria-label="Quick actions">
      {actions.map(a => (
        <button key={a.id} className="gl-action" onClick={a.run}>
          <Icon name={a.icon} size="1.1em" /> <span>{a.label}</span>
        </button>
      ))}
    </nav>
  )
}
