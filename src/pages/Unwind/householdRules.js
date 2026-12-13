import { dateParts } from '../../utils/calendar'

// ── Household: how a task is read ─────────────────────────────────────
// Tasks live in the Chores sheet (A–H as always, plus Category, Season,
// Subtasks and Scene). Nothing here is required: a task can be just a
// name. Groups are worked out from what's filled in:
//   Due Soon   overdue, due within three days, a repeating task that's due
//              today or tomorrow, a seasonal job that's in season
//   Upcoming   a date further out
//   Someday    no date, no repeat — projects and ideas
//   Recurring  repeating tasks between turns, and seasonal ones waiting
//              for their season to come round
//   Completed  finished one-off tasks (newest first)

export const CATEGORIES = ['Cleaning', 'Home improvement', 'Yardwork', 'Landscaping', 'Seasonal maintenance', 'Vehicle maintenance', 'Decorating', 'Pet care', 'Errands', 'Other']
const CATEGORY_RE = [
  ['Pet care', /\b(dog|cat|fish|pet|vet|litter|feed the|walk the dog|groom)\b/i],
  ['Vehicle maintenance', /\b(oil change|tires?|car|truck|rv|boat|trailer|registration|wipers?|detail)\b(?!.*winteriz)/i],
  ['Seasonal maintenance', /\b(winteriz\w*|de-?winteriz\w*|gutters?|furnace|filters?|sprinklers?|pool|chimney|snow ?blower|storm windows?)\b/i],
  ['Decorating', /\b(decorat\w*|christmas|holiday|lights|wreath|halloween|pumpkins?|ornaments?)\b/i],
  ['Landscaping', /\b(landscap\w*|plant\w*|mulch|flower ?beds?|shrubs?|garden\w*|bulbs?|sod|pavers?)\b/i],
  ['Yardwork', /\b(mow\w*|lawn|edge|edging|hedges?|weeds?|leaves|rake|stumps?|trim\w*|prune|yard|snow|shovel\w*)\b/i],
  ['Home improvement', /\b(paint\w*|cabinets?|fix|repair\w*|install\w*|replace|build|drywall|caulk|tile|shelves?|door|faucet|toilet|garage)\b/i],
  ['Cleaning', /\b(garbage|trash|recycl\w*|bins?|clean\w*|vacuum\w*|mop\w*|dust\w*|laundry|dishes|dishwasher|tidy|organiz\w*|wipe|scrub|declutter)\b/i],
  ['Errands', /\b(pick ?up|drop ?off|return|post office|bank|dmv|store|buy|order)\b/i],
]
export function inferCategory(name) {
  return CATEGORY_RE.find(([, re]) => re.test(name || ''))?.[0] || ''
}
export const categoryOf = t => t.category || inferCategory(t.name) || 'Other'

// What a finished task can show in the neighborhood (see scene moments)
export const SCENE_TAGS = [
  ['mow', 'Fresh-mowed lawn'], ['hedges', 'Trimmed hedges'], ['paint', 'Paint cans'], ['garage', 'Tidy garage'],
  ['winterize', 'Covered RV & boat'], ['snow', 'Cleared driveway'], ['decorate', 'Extra decorations'],
  ['landscape', 'New plants'], ['garden', 'Gardening'], ['garbage', 'Bins at the curb'], ['repair', 'Ladder & toolbox'],
  ['patio', 'Patio furniture'],
]
const SCENE_RE = [
  ['winterize', /\bwinteriz\w*|cover (the )?(rv|boat)/i], ['snow', /\b(shovel\w*|snow|plow)\b/i], ['garbage', /\b(garbage|trash|recycl\w*|bins?)\b/i],
  ['mow', /\b(mow\w*|lawn|edg\w*)\b/i], ['hedges', /\b(hedges?|trim\w*|prune)\b/i], ['paint', /\bpaint\w*/i],
  ['garage', /\bgarage\b/i], ['decorate', /\b(decorat\w*|lights|wreath|ornaments?)\b/i],
  ['landscape', /\b(landscap\w*|plant\w*|shrubs?|flower ?beds?|mulch|bulbs?|sod)\b/i], ['garden', /\b(garden\w*|water the|weed\w*)\b/i],
  ['patio', /\b(patio|outdoor furniture|deck furniture|lawn chairs?)\b/i], ['repair', /\b(fix|repair\w*|gutters?|roof|install\w*|stumps?)\b/i],
]
export const sceneOf = t => t.scene || SCENE_RE.find(([, re]) => re.test(t.name || ''))?.[0] || ''

export const FREQUENCIES = [
  ['', 'Doesn’t repeat'], ['Daily', 'Daily'], ['Weekdays', 'Weekdays'], ['Weekends', 'Weekends'],
  ['Monday', 'Every Monday'], ['Tuesday', 'Every Tuesday'], ['Wednesday', 'Every Wednesday'], ['Thursday', 'Every Thursday'],
  ['Friday', 'Every Friday'], ['Saturday', 'Every Saturday'], ['Sunday', 'Every Sunday'],
  ['Weekly', 'Every week'], ['Every 2 weeks', 'Every 2 weeks'], ['Monthly', 'Every month'], ['Quarterly', 'Every 3 months'], ['Yearly', 'Every year'],
]
// ── The four kinds of household work ──
// A view over the tasks already there (no new columns):
//   Responsibilities  what repeats and who does it (chores, routines)
//   Projects          bigger undertakings with steps (paint the hall, plant the beds)
//   Maintenance       upkeep tied to the seasons or the vehicles
//   Someday           ideas with no date and no repeat: never urgent
export const LENSES = ['Responsibilities', 'Projects', 'Maintenance', 'Someday']
const MAINT = new Set(['Seasonal maintenance', 'Vehicle maintenance'])
const PROJECT = new Set(['Home improvement', 'Landscaping', 'Decorating'])
export function lensOf(t) {
  const cat = categoryOf(t)
  if (MAINT.has(cat) || t.season) return 'Maintenance'
  if (t.frequency) return 'Responsibilities'
  if (PROJECT.has(cat) || parseSubtasks(t.subtasks).length) return t.dueDate || parseSubtasks(t.subtasks).length ? 'Projects' : 'Someday'
  if (!t.dueDate) return 'Someday'
  return 'Responsibilities'
}
// Which room a task is about, read from its name and notes (nothing to fill in)
export const ROOM_RE = [
  ['Kitchen', /\b(kitchen|dishwasher|fridge|oven|stove|pantry|sink)\b/i], ['Bathroom', /\b(bath(room)?|toilet|shower|tub)\b/i],
  ['Garage', /\b(garage|workbench)\b/i], ['Yard', /\b(yard|lawn|mow\w*|garden|hedges?|sprinklers?|gutters?|fence|patio|deck|snow|shovel\w*|weeds?|landscap\w*)\b/i],
  ['Bedroom', /\b(bed(room)?|closet|sheets|nursery)\b/i], ['Living room', /\b(living room|family room|couch|fireplace)\b/i],
  ['Laundry', /\b(laundry|washer|dryer)\b/i], ['Basement', /\b(basement|furnace|water heater)\b/i],
]
export const roomOf = t => ROOM_RE.find(([, re]) => re.test(`${t.name || ''} ${t.notes || ''}`))?.[0] || ''
export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter']
export function seasonName(d) {
  const m = d.getMonth()
  return m >= 2 && m <= 4 ? 'Spring' : m >= 5 && m <= 7 ? 'Summer' : m >= 8 && m <= 10 ? 'Fall' : 'Winter'
}
// When this season (or the most recent one of `name`) began
function seasonStart(name, d) {
  const first = { Spring: 2, Summer: 5, Fall: 8, Winter: 11 }[name]
  let y = d.getFullYear()
  if (first > d.getMonth() && !(name === 'Winter' && d.getMonth() <= 1)) y -= 1
  if (name === 'Winter' && d.getMonth() <= 1) y -= 1
  return new Date(y, first, 1)
}

// ── Subtasks: "[x] Buy paint|[ ] Sand doors" ──
export const parseSubtasks = s => String(s || '').split('|').map(x => x.trim()).filter(Boolean)
  .map(x => ({ done: /^\[x\]/i.test(x), text: x.replace(/^\[[ x]?\]\s*/i, '') }))
export const encodeSubtasks = list => list.filter(x => x.text.trim()).map(x => `${x.done ? '[x]' : '[ ]'} ${x.text.trim().replace(/\|/g, '/')}`).join('|')

// ── Dates ──
const day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x }
const parseDay = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null }
const doneAt = t => { const d = t.completedAt ? new Date(t.completedAt) : null; return d && !isNaN(d) ? d : null }
const DAY_IDX = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 }
const INTERVAL = { Weekly: [7, 0], 'Every 2 weeks': [14, 0], Monthly: [0, 1], Quarterly: [0, 3], Yearly: [0, 12] }

// A repeating task's current turn: when it's due, and whether it's been
// done for this turn. Checking it off just stamps "completed at"; the next
// turn starts on its own (the sheet's Done box isn't reset).
export function turnOf(t, now) {
  const today = day0(now), last = doneAt(t)
  const f = t.frequency
  const nextOnOrAfter = (from, ok) => { let d = day0(from); for (let k = 0; k < 8 && !ok(d); k++) d = addDays(d, 1); return d }
  const lastOnOrBefore = (from, ok) => { let d = day0(from); for (let k = 0; k < 8 && !ok(d); k++) d = addDays(d, -1); return d }
  let ok = null
  if (f === 'Daily') ok = () => true
  else if (f === 'Weekdays') ok = d => d.getDay() >= 1 && d.getDay() <= 5
  else if (f === 'Weekends') ok = d => d.getDay() === 0 || d.getDay() === 6
  else if (DAY_IDX[f] !== undefined) ok = d => d.getDay() === DAY_IDX[f]
  if (ok) {
    const prev = lastOnOrBefore(today, ok)
    // Done for a turn if checked off on that day or the evening before
    const doneFor = d => !!last && last >= addDays(d, -1) && (last < addDays(d, 1) || d.getTime() === prev.getTime())
    const after = nextOnOrAfter(addDays(today, 1), ok)
    if (ok(today)) return { due: today, done: doneFor(today), next: after }
    // Yesterday's (or the last) turn, missed?
    if (prev.getTime() >= addDays(today, -1).getTime() && !doneFor(prev)) return { due: prev, done: false, late: true, next: after }
    return { due: after, done: !!last && last >= addDays(after, -1), next: nextOnOrAfter(addDays(after, 1), ok) }
  }
  const iv = INTERVAL[f]
  if (iv) {
    const anchor = last || parseDay(t.dueDate) || today
    if (!last) return { due: day0(anchor), done: false, next: day0(anchor) }
    const next = day0(last); next.setDate(next.getDate() + iv[0]); next.setMonth(next.getMonth() + iv[1])
    return { due: next, done: next > addDays(today, 1), next }
  }
  return null
}

const whenLabel = (d, now) => {
  const n = Math.round((day0(d) - day0(now)) / 864e5)
  if (n < -1) return `${-n} days late`
  if (n === -1) return 'Yesterday'
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n < 7) return d.toLocaleDateString('en-US', { weekday: 'long' })
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Is the task done right now (this turn, this season, or for good)?
export function isDoneNow(t, now) {
  if (t.frequency) return !!turnOf(t, now)?.done
  if (t.season) { const d = doneAt(t); return !!d && d >= seasonStart(t.season, now) }
  return !!t.done
}

// Everyone's tasks → the five groups, each item with a `when` label
export function groupTasks(tasks, now, who = '') {
  const g = { dueSoon: [], upcoming: [], someday: [], recurring: [], completed: [] }
  const today = day0(now)
  const mine = t => !who || (who === 'Anyone' ? !String(t.who || '').trim() : new RegExp(`\\b${who}\\b`, 'i').test(t.who || ''))
  for (const t of tasks.filter(x => x.name && mine(x))) {
    if (t.frequency) {
      const turn = turnOf(t, now)
      const soon = turn && !turn.done && turn.due <= addDays(today, 1)
      ;(soon ? g.dueSoon : g.recurring).push({ ...t, when: turn ? (turn.done ? `Done · next ${whenLabel(turn.next, now).toLowerCase()}` : whenLabel(turn.due, now)) : '', doneNow: !!turn?.done, sortKey: turn ? turn.due.getTime() : 0, late: turn?.late })
      continue
    }
    if (t.season) {
      const inSeason = seasonName(now) === t.season
      const done = isDoneNow(t, now)
      if (inSeason && !done) g.dueSoon.push({ ...t, when: `${t.season} job`, sortKey: today.getTime() + 2 * 864e5 })
      else if (done) g.completed.push({ ...t, when: 'Done this season', doneNow: true, sortKey: -(doneAt(t)?.getTime() || 0) })
      else g.recurring.push({ ...t, when: `Comes back in ${t.season.toLowerCase()}`, sortKey: Infinity })
      continue
    }
    if (t.done) { g.completed.push({ ...t, doneNow: true, when: doneAt(t) ? `Done ${whenLabel(doneAt(t), now).toLowerCase()}` : 'Done', sortKey: -(doneAt(t)?.getTime() || 0) }); continue }
    const due = parseDay(t.dueDate)
    if (!due) { g.someday.push({ ...t, when: '', sortKey: t.id }); continue }
    const n = Math.round((due - today) / 864e5)
    ;(n <= 3 ? g.dueSoon : g.upcoming).push({ ...t, when: whenLabel(due, now), late: n < 0, sortKey: due.getTime() })
  }
  for (const k of Object.keys(g)) g[k].sort((a, b) => a.sortKey - b.sortKey)
  return g
}

export const todayStr = () => dateParts(new Date())
