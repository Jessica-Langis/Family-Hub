import { isDoneNow } from '../pages/Unwind/householdRules'
import { addDays } from '../pages/Recipes/dinnerPlan'

// ── What matters now ──────────────────────────────────────────────────
// Today's short list: what needs attention, the to-dos that are due, a
// vote that's open and a note that's new. Each only when it applies, most
// pressing first, so a quiet day shows nothing at all.

const yes = v => /^(yes|true|1)$/i.test(String(v || ''))
const day = v => String(v || '').slice(0, 10)
const names = v => String(v || '').split(/\s*(?:,|&|;|\band\b)\s*/).filter(Boolean)
const MAX_TASKS = 2
export const NOW_ROWS = 3 // how many Today shows on the screen itself

// Names are typed by hand in the sheet, so capitals don't count
const same = (a, b) => a.trim().toLowerCase() === b.toLowerCase()
export const hasVoted = (poll, who) => String(poll.votes || '').split(';').some(v => same(v.split('=')[0], who))

// `me`: the person this screen belongs to ('' = everyone). Their own
// to-dos and unclaimed ones show, and votes they haven't cast.
export function dueTasks(chores, ctx, me = '') {
  const { todayStr, t } = ctx
  const out = []
  for (const c of chores || []) {
    if (c.done || !c.name) continue
    const due = day(c.dueDate)
    const who = names(c.who)
    if (me && who.length && !who.some(n => same(n, me))) continue
    const today = due === todayStr && !isDoneNow(c, t)
    // Repeating and seasonal jobs keep their old date: only a one-off can be overdue
    const late = !c.frequency && !c.season && due && due < todayStr
    if (today || late) out.push({ chore: c, late })
  }
  return out.sort((a, b) => Number(a.late) - Number(b.late))
}

export function todayItems(ctx, data, me = '') {
  const { todayStr, t, tc } = ctx
  // Due and overdue tasks are listed one by one instead of as a count
  const items = ctx.attention.filter(a => a.id !== 'due-today' && a.id !== 'overdue')

  dueTasks(data.chores, ctx, me).forEach(({ chore, late }, i) => {
    items.push({
      id: `task-${chore.uid || chore.id}`, icon: late ? 'alert' : 'check', text: chore.name, chore,
      sub: [late ? 'Overdue' : 'Due today', names(chore.who).join(', ')].filter(Boolean).join(' · '),
      // Past the first two, a task waits behind everything else
      urgency: i >= MAX_TASKS ? 5 : late ? 48 : tc.part === 'evening' ? 64 : 54,
      link: { tab: 'unwind' },
    })
  })

  for (const p of data.polls || []) {
    if (/closed/i.test(p.status) || (p.closes && day(p.closes) < todayStr) || (me && hasVoted(p, me))) continue
    const cast = String(p.votes || '').split(';').filter(v => v.includes('=')).length
    items.push({
      id: `vote-${p.rowId || p.id}`, icon: 'vote', text: p.question, poll: p,
      sub: day(p.closes) === todayStr ? 'Vote closes today' : cast ? `${cast} voted so far` : 'Waiting for votes',
      urgency: day(p.closes) === todayStr ? 70 : 46,
    })
  }

  const recent = addDays(todayStr, -1)
  const notes = (data.bulletin || [])
    .filter(n => !yes(n.dismissed) && !(n.expires && day(n.expires) < todayStr))
    .map(n => {
      const posted = new Date(n.date)
      const fresh = !Number.isNaN(posted.getTime()) && posted.getTime() >= new Date(`${recent}T00:00:00`).getTime() && posted <= t
      return { n, fresh }
    })
    .filter(({ n, fresh }) => fresh || yes(n.pinned))
    .sort((a, b) => Number(yes(b.n.pinned)) - Number(yes(a.n.pinned)) || (b.n.row - a.n.row))
  if (notes.length) {
    const { n } = notes[0] // one note; the rest are in Family
    items.push({ id: `note-${n.row}`, icon: 'pin', text: n.text, sub: n.who ? `Note from ${n.who}` : 'Note', urgency: yes(n.pinned) ? 44 : 36, link: { tab: 'family' } })
  }

  return items.sort((a, b) => b.urgency - a.urgency)
}
