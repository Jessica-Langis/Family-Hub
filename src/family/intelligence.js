import { dateParts, DAY_ABBR, DAY_NAMES, shortTime } from '../utils/calendar'
import { freeDay, FREE_TIME } from './freeTime'
import { collectionOn } from './collection'

// ── Household intelligence: the rules everything else asks ────────────
// Plain, explainable rules (no AI) built on the shared reading of the
// family's data (family/context.js's deriveContext). At a Glance, the
// planning workspace, the screensaver and the Wrestling tab all ask these
// functions instead of keeping their own versions:
//   weekOutlook     seven days, each one tagged busy / important /
//                   preparation-intensive (they are not the same thing),
//                   with the one meaningful thing and any free time
//   prepTimeline    for each significant event in the next week, what
//                   has to happen and by when, working back from it
//   sundayDigest    the briefing for the week that starts tomorrow
//   priorityOverride  a manual "this matters most" choice, kept on the device
// Nothing is saved or sent; nothing here makes a decision for anyone.

const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s)
const DAY = 864e5
const diffDays = (from, to) => {
  const [y1, m1, d1] = from.split('-').map(Number), [y2, m2, d2] = to.split('-').map(Number)
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / DAY)
}
const addDays = (ds, n) => { const [y, m, d] = ds.split('-').map(Number); return dateParts(new Date(y, m - 1, d + n)) }

// Kinds of events that mean preparation the day before
const PREP_KINDS = new Set(['tournament', 'trip', 'birthday'])

// ── The week ──
// events: every calendar event (ctx.events). Returns one object per day.
export function weekOutlook(ctx, { days = 7, override = null } = {}) {
  const { t, events = [], forecast = {}, plans = {}, tournaments = [], dinnerPlans = [] } = ctx
  const today = dateParts(t)
  const dinners = Object.fromEntries((dinnerPlans || []).filter(p => p.name).map(p => [p.date, p.name]))
  const prepByDay = prepDays(ctx)
  const clashSet = new Set((ctx.clashes || []).flatMap(c => [c.a, c.b]))
  const leaveFor = Object.fromEntries(tournaments.filter(x => x.leave).map(x => [`${x.t.date}|${x.t.summary}`, x.leave.time]))
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i)
    const d = new Date(date + 'T00:00:00')
    const list = events.filter(e => e.date === date).map(e => ({ ...e, clash: clashSet.has(e), leave: leaveFor[`${e.date}|${e.summary}`] }))
    const lively = list.filter(e => !e.routine)
    const major = list.filter(e => e.major || PREP_KINDS.has(e.kind))
    const free = freeDay(events, date, { from: i === 0 ? t.getHours() * 60 + t.getMinutes() : undefined })
    const prep = prepByDay[date] || []
    const tags = {
      important: major.length > 0 || override === date,
      prep: prep.length > 0,
      busy: list.length >= 4 || lively.length >= 3 || (lively.length >= 2 && list.filter(e => e.time).length >= 3),
    }
    // One word for the day's character: what to notice first
    const tone = tags.important ? 'important' : tags.prep ? 'prep' : tags.busy ? 'busy' : lively.length || list.length ? 'steady' : 'open'
    const lead = major[0] || lively[0] || list.find(e => e.time) || null
    const tourney = tournaments.find(x => x.t.date <= date && x.t.endDate >= date)
    return {
      date, i, dow: d.getDay(), isToday: i === 0,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY_ABBR[d.getDay()], dayName: DAY_NAMES[d.getDay()], dayNum: d.getDate(),
      weekend: d.getDay() === 0 || d.getDay() === 6,
      events: list, lead, leadText: lead ? `${cap(lead.title)}${lead.time ? ` · ${shortTime(lead.time)}` : ''}` : '',
      more: Math.max(0, list.filter(e => !e.routine).length - 1),
      tags, tone, prep, tourney: tourney || null,
      free: free.longest >= FREE_TIME.openDay, freeMinutes: free.longest,
      weather: forecast[date], dinner: dinners[date], plan: plans[date],
      openSunday: d.getDay() === 0 && !plans[date] && !list.some(e => !e.routine),
    }
  })
}

// The days that need getting ready for: for each significant event in the
// next week, the day before it (and the day of, for a tournament's
// departure). A day appears only while there is something left to do.
function prepDays(ctx) {
  const out = {}
  const today = dateParts(ctx.t)
  for (const item of prepTimeline(ctx)) {
    if (item.open.length === 0) continue
    const first = addDays(item.date, item.kind === 'tournament' ? -1 : -1)
    for (const day of [first < today ? today : first, item.date]) (out[day] ||= []).push(item.title)
  }
  return out
}

// ── Preparation timelines ──
// Works backward from each significant event in the next `horizon` days.
// Each step has a due date, whether it is done, and where it is handled.
// Reusable by type: a tournament, a trip and a birthday each bring their
// usual steps. Steps are suggestions the family can ignore; nothing is
// assigned to anyone.
export function prepTimeline(ctx, { horizon = 7 } = {}) {
  const { t, events = [], tournaments = [] } = ctx
  const today = dateParts(t)
  const out = []
  const seen = new Set()

  for (const x of tournaments) {
    if (x.state === 'after' || x.dayIn > horizon) continue
    const date = x.t.date
    const step = (id, label, due, done, link, missing = false) => ({ id, label, due, done, link, missing })
    const link = { tab: 'wrestling', intent: `prep:${x.t.key}` }
    const steps = [
      step('leave', x.leave ? `Leave by ${x.leave.estimated ? '~' : ''}${x.leave.time}` : 'Set a leave time', addDays(date, -3), !!x.leave && !x.leave.estimated, link, !x.leave),
      step('driver', x.d?.driver ? `${x.d.driver.split(',').join(' & ')} driving` : 'Who is driving?', addDays(date, -2), !!x.d?.driver, link, !x.d?.driver),
      step('weighin', x.d?.weighIn ? 'Weigh-in time known' : 'Weigh-in time', addDays(date, -2), !!x.d?.weighIn, link, !x.d?.weighIn),
      step('pack', x.prep ? `Packed ${x.prep.done} of ${x.prep.total}` : 'Make a packing list', addDays(date, -1), !!x.prep && x.prep.done >= x.prep.total, link),
      // A shortcut, not a task: nothing could ever mark it done
      { ...step('food', 'Add trip groceries', addDays(date, -2), false, { tab: 'unwind', intent: 'add-grocery' }), shortcut: true },
    ]
    out.push({ key: x.t.key, kind: 'tournament', title: x.name, date, dayIn: x.dayIn, steps, open: steps.filter(s => !s.done && !s.shortcut), event: x.t })
    seen.add(x.t.key)
  }
  for (const e of events) {
    if (seen.has(e.key) || e.date < today) continue
    const dayIn = diffDays(today, e.date)
    if (dayIn > horizon || !PREP_KINDS.has(e.kind) || e.kind === 'tournament') continue
    seen.add(e.key)
    const steps = e.kind === 'trip'
      ? [{ id: 'pack', label: 'Pack bags', due: addDays(e.date, -1), done: false, link: { tab: 'wrestling', intent: 'prep' } },
         { id: 'plan', label: 'Confirm where and when', due: addDays(e.date, -3), done: !!(e.location), link: null, missing: !e.location },
         { id: 'food', shortcut: true, label: 'Add road groceries', due: addDays(e.date, -1), done: false, link: { tab: 'unwind', intent: 'add-grocery' } }]
      : [{ id: 'gift', label: e.person ? `A gift for ${e.person}` : 'A gift', due: addDays(e.date, -5), done: false, link: { tab: 'wishlists' } },
         { id: 'cake', label: 'Cake and plans', due: addDays(e.date, -2), done: false, link: null }]
    out.push({ key: e.key, kind: e.kind, title: e.kind === 'birthday' && e.person ? `${e.person}'s birthday` : cap(e.title), date: e.date, dayIn, steps, open: steps.filter(s => !s.done && !s.shortcut), event: e })
  }
  out.sort((a, b) => a.date.localeCompare(b.date))
  return out
}

// ── The Sunday briefing ──
// What to know before the week starts: the big things, the busiest day,
// the open stretches, what needs getting ready. Shown on Sunday (and
// available any time from the planning workspace).
export function sundayDigest(ctx) {
  const outlook = weekOutlook(ctx, { days: 7 })
  const week = outlook.filter(d => !d.isToday || ctx.tc?.isSunday)
  const lines = []
  const big = week.filter(d => d.tags.important)
  if (big.length) lines.push(`${big.length === 1 ? 'The big day' : 'Big days'}: ${big.slice(0, 3).map(d => `${d.dayName}${d.lead ? ` — ${d.lead.title}` : ''}`).join('; ')}`)
  const busiest = [...week].sort((a, b) => b.events.length - a.events.length)[0]
  if (busiest && busiest.events.length >= 3) lines.push(`${busiest.dayName} is the busiest (${busiest.events.length} things)`)
  const prep = prepTimeline(ctx).filter(p => p.open.length)
  if (prep.length) lines.push(`Getting ready: ${prep.slice(0, 2).map(p => `${p.title} (${p.open.length} to do)`).join('; ')}`)
  const open = week.filter(d => d.free && !d.tags.important)
  if (open.length) lines.push(`Open time: ${open.slice(0, 3).map(d => d.dayName).join(', ')}`)
  for (const d of week) {
    const c = collectionOn(d.date)
    if (c) lines.push(`${c.label}: ${d.dayName} night`)
  }
  return { title: 'The week ahead', lines, outlook }
}

// ── Recommendations: practical, and never more than a few ──
export function recommendations(ctx) {
  const out = []
  const prep = prepTimeline(ctx)
  for (const p of prep) {
    const miss = p.steps.filter(s => s.missing)
    if (miss.length && p.dayIn <= 3) out.push({ id: `miss-${p.key}`, text: `${p.title}: ${miss.map(s => s.label.toLowerCase()).join(' and ')}`, link: miss[0].link, urgency: 80 - p.dayIn * 8 })
  }
  for (const x of ctx.clashes || []) out.push({ id: `clash-${x.a.key}`, text: `${x.a.person} has two things at once ${cap(x.a.date === ctx.todayStr ? 'today' : x.a.date)}`, event: x.a, urgency: 60 })
  for (const o of (ctx.opportunities || []).slice(0, 1)) if (!(ctx.tourney?.today)) out.push({ id: `opp-${o.id}`, text: o.text, link: o.link, urgency: 20, soft: true })
  return out.sort((a, b) => b.urgency - a.urgency).slice(0, 3)
}

// ── The briefing line: the single thing to say first ──
// Used under the picture on At a Glance. First match wins.
export function briefing(ctx, dir = null) {
  const { tourney, headline, tc, tomorrow = [], next } = ctx
  if (tourney?.today && tourney.state === 'before') return { kicker: "Today's tournament", text: tourney.leave ? `Leave by ${tourney.leave.time}` : headline.text, sub: tourney.name, link: { tab: 'wrestling', intent: `prep:${tourney.t.key}` } }
  if (tourney && tourney.dayIn === 1 && tc.hour >= 12) return { kicker: 'Tomorrow', text: tourney.leave ? `Tournament — leave by ${tourney.leave.time}` : 'Tournament tomorrow', sub: tourney.prep ? `Packed ${tourney.prep.done} of ${tourney.prep.total}` : tourney.name, link: { tab: 'wrestling', intent: `prep:${tourney.t.key}` } }
  if (next && headline.event) return { kicker: 'Next', text: headline.text, person: next.person, sub: '', event: next }
  if (tc.isFriday && tc.hour >= 12) return { kicker: 'This weekend', text: (ctx.focus.find(f => f.id === 'weekend')?.text || headline.text).replace(/^This weekend: /, ''), sub: '' }
  if (tc.part === 'evening' || tc.part === 'night') {
    const tm = tomorrow.filter(e => e.time || !e.routine)
    return { kicker: 'Tomorrow', text: tm.length ? tm.slice(0, 2).map(e => `${e.person ? `${e.person}: ` : ''}${e.title}${e.time ? ` ${shortTime(e.time)}` : ''}`).join(' · ') : 'Wide open', sub: '', day: ctx.tomorrowStr }
  }
  return { kicker: dir?.dominant?.id && dir.dominant.id !== 'everyday' ? '' : 'Today', text: headline.text, person: headline.person, sub: '' }
}

// ── Manual priority ──
// "This day matters most": a choice made on this device, kept for a week.
const KEY = 'hb-priority-day'
export function getPriorityDay() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.until >= Date.now() ? v.date : null } catch { return null }
}
export function setPriorityDay(date) {
  try { if (date) localStorage.setItem(KEY, JSON.stringify({ date, until: Date.now() + 7 * DAY })); else localStorage.removeItem(KEY) } catch { /* private mode */ }
}
