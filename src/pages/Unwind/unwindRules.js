import { timeToMinutes, dateParts } from '../../utils/calendar'

// ── Unwind: what sounds fun tonight? ───────────────────────────────────
// Plain rules (no AI). The watch list is the existing Movies tab, grown
// with optional details; Beyond the Screen starts from the ideas below
// plus any the family adds (the Activities tab keeps their history).

export const SERVICES = ['Netflix', 'Prime Video', 'Disney+', 'Hulu', 'Max', 'Apple TV+', 'Other']
export const MOODS = ['Gripping', 'Twisted', 'Clever', 'Atmospheric', 'Funny', 'Adventure', 'Comfort', 'Mind-bending', 'Lighthearted']
export const AUDIENCES = ['Whole family', 'Adults', 'Kids']
export const FLAGS = ['Nudity', 'Sexual content', 'Graphic violence', 'Language', 'Scary']
export const STATUSES = ['Want to Watch', 'Watching', 'Paused', 'Finished', 'Abandoned', 'Awaiting Release', 'Awaiting Another Season']
export const GROUPS = ['Whole family', 'Mom and Dad', 'Kids']
export const RATINGS = ['Loved It', 'Pretty Good', 'Mixed Opinions', 'Not for Us']
export const DURATIONS = [
  { id: 'short', label: '15–30 min', min: 15, max: 30 },
  { id: 'hour', label: '30–60 min', min: 30, max: 60 },
  { id: 'ninety', label: '60–90 min', min: 60, max: 90 },
  { id: 'long', label: '90+ min', min: 90, max: 600 },
  { id: 'open', label: 'Open evening', min: 0, max: 600 },
]
// What this family tends to love: gripping, atmospheric, clever, a bit twisted
const TASTE = { Gripping: 3, Atmospheric: 3, Clever: 3, Twisted: 2, 'Mind-bending': 2, Adventure: 1, Funny: 1, Comfort: 1, Lighthearted: 0 }

export const listOf = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean)
export const watchStatus = w => STATUSES.find(s => s.toLowerCase() === String(w.status || '').toLowerCase()) || (/watch/i.test(w.status || '') ? 'Watching' : 'Want to Watch')
export const isShow = w => /show|series|tv/i.test(w.type || '')
export const runtimeOf = w => parseInt(w.runtime, 10) || (isShow(w) ? 45 : 110)
export const tasteOf = w => listOf(w.moods).reduce((a, m) => a + (TASTE[m] || 0), 0)

// ── Beyond the Screen: the starter ideas ──
export const STARTERS = [
  { name: 'Italian soda night', minutes: 15, setting: 'Indoors', needs: 'Syrups, sparkling water, cream' },
  { name: 'Blind snack taste test', minutes: 20, setting: 'Indoors', needs: 'A few snacks, a blindfold' },
  { name: 'Family trivia', minutes: 30, setting: 'Indoors' },
  { name: 'Multiplayer video games', minutes: 45, setting: 'Indoors' },
  { name: 'Card games', minutes: 30, setting: 'Indoors' },
  { name: 'Backyard fire', minutes: 60, setting: 'Outdoors', season: 'Spring,Summer,Fall', needs: 'Firewood, s’mores' },
  { name: 'International snack night', minutes: 30, setting: 'Indoors', needs: 'Snacks from the international aisle' },
  { name: 'Homemade popcorn tasting', minutes: 20, setting: 'Indoors', needs: 'Popcorn, toppings' },
  { name: 'Christmas light drive', minutes: 45, setting: 'Outdoors', season: 'Winter', needs: 'Hot cocoa to go' },
  { name: 'Family music shuffle', minutes: 30, setting: 'Indoors' },
  { name: 'Ice cream sundae bar', minutes: 20, setting: 'Indoors', needs: 'Ice cream, toppings' },
  { name: 'Funny video night', minutes: 20, setting: 'Indoors' },
  { name: 'Work on a puzzle', minutes: 45, setting: 'Indoors', flexible: true },
  { name: 'Family board game', minutes: 45, setting: 'Indoors' },
  { name: 'Hot chocolate night', minutes: 20, setting: 'Indoors', season: 'Fall,Winter', needs: 'Cocoa, marshmallows' },
  { name: 'Make an unusual snack together', minutes: 30, setting: 'Indoors' },
]
// Starters plus the family's own, with each one's history (last done, favorite, rating)
export function mergeActivities(rows = []) {
  const byName = new Map(rows.map(r => [String(r.name || '').toLowerCase(), r]))
  const starters = STARTERS.map(s => ({ ...s, ...(byName.get(s.name.toLowerCase()) || {}), name: s.name, starter: true }))
  const custom = rows.filter(r => r.name && !STARTERS.some(s => s.name.toLowerCase() === String(r.name).toLowerCase()))
    .map(r => ({ ...r, minutes: parseInt(r.minutes, 10) || 30 }))
  return [...starters, ...custom]
}
const daysSince = (s, now) => { const d = s ? new Date(String(s).length <= 10 ? `${s}T12:00:00` : s) : null; return d && !isNaN(d) ? (now - d) / 864e5 : Infinity }
const seasonNow = now => { const m = now.getMonth(); return m >= 2 && m <= 4 ? 'Spring' : m >= 5 && m <= 7 ? 'Summer' : m >= 8 && m <= 10 ? 'Fall' : 'Winter' }

// About how much of the evening looks free (from what's on the calendar).
// "Looks" free — a quiet calendar doesn't mean everyone's around.
export function freeEvening(ctx, now) {
  const start = Math.max(now.getHours() * 60 + now.getMinutes(), 17 * 60), end = 21.75 * 60
  let busy = 0
  for (const e of ctx.todays || []) {
    if (!e.time) continue
    const s = timeToMinutes(e.time), f = e.endTime ? timeToMinutes(e.endTime) : s + 60
    busy += Math.max(0, Math.min(f, end) - Math.max(s, start))
  }
  return Math.max(0, end - start - busy)
}

// ── Tonight's Pick ──
// Candidates, best first: carry on with a series you're watching; a movie
// from the watch list on a longer or weekend evening; something from
// Beyond the Screen that suits the season, the weather and the time; or
// starting a new series. Recently done or "not for us" things sit out.
export function pickCandidates({ ctx, watch = [], activities = [], now, minutes, prefer }) {
  const avail = minutes ?? freeEvening(ctx, now)
  const weekendish = [5, 6].includes(now.getDay())
  const w = ctx.forecast?.[dateParts(now)]
  const wet = /rain|snow|shower|storm|sleet/i.test(w?.condition || '')
  const dark = now.getHours() >= 16
  const season = seasonNow(now)
  const out = []
  for (const item of watch) {
    if (/not for us/i.test(item.rating || '')) continue
    const st = watchStatus(item), rt = runtimeOf(item)
    if (st === 'Watching' && isShow(item)) out.push({ kind: 'series', item, score: 150 + tasteOf(item) * 2 - Math.min(15, daysSince(item.lastWatched, now) / 3), fits: rt <= Math.max(avail, 20) })
    else if (st === 'Want to Watch' && !isShow(item)) out.push({ kind: 'movie', item, score: 55 + tasteOf(item) * 6 + (weekendish ? 15 : 0) + (avail >= 120 ? 10 : 0), fits: rt <= avail + 15 })
    else if (st === 'Want to Watch' && isShow(item)) out.push({ kind: 'newseries', item, score: 45 + tasteOf(item) * 5, fits: rt <= avail + 10 })
  }
  for (const a of activities) {
    if (daysSince(a.lastDone, now) < 10 || daysSince(a.skipped, now) < 2 || /not for us/i.test(a.rating || '')) continue
    const seasons = listOf(a.season)
    if (seasons.length && !seasons.includes(season)) continue
    if (/outdoor/i.test(a.setting || '') && (wet || (/fire/i.test(a.name) && (w?.high ?? 50) < 20))) continue
    if (/light drive/i.test(a.name) && !dark) continue
    out.push({ kind: 'activity', item: a, score: 50 + (/yes/i.test(a.favorite || '') ? 15 : 0) + (/loved/i.test(a.rating || '') ? 10 : 0) + (seasons.length ? 8 : 0) - (a.flexible ? 5 : 0), fits: (parseInt(a.minutes, 10) || 30) <= Math.max(avail, 20) || a.flexible })
  }
  const want = { movie: ['movie'], series: ['series', 'newseries'], activity: ['activity'] }[prefer]
  return out.filter(c => c.fits && (!want || want.includes(c.kind)))
    .sort((a, b) => b.score - a.score || String(a.item.title || a.item.name).localeCompare(String(b.item.title || b.item.name)))
}

// A few words on why
export function pickReason(c) {
  const i = c.item
  if (c.kind === 'series') return `Pick up where you left off${i.season || i.episode ? ` — S${i.season || 1} E${(parseInt(i.episode, 10) || 0) + 1}` : ''}`
  if (c.kind === 'activity') return [`About ${i.minutes} min`, i.setting, i.needs && `Needs: ${i.needs}`].filter(Boolean).join(' · ')
  const rt = runtimeOf(i)
  return [`${c.kind === 'newseries' ? 'Start something new · ' : ''}${rt >= 60 ? `${Math.floor(rt / 60)} hr${rt % 60 ? ` ${rt % 60} min` : ''}` : `${rt} min`}`, listOf(i.moods).slice(0, 3).join(', ')].filter(Boolean).join(' · ')
}
export function eveningHeadline(ctx, now, avail) {
  const day = now.toLocaleDateString('en-US', { weekday: 'long' })
  const part = now.getHours() < 12 ? 'this evening' : 'evening'
  if (avail >= 200) return `A quiet ${day} ${part === 'evening' ? 'evening' : 'ahead'}`
  if (avail >= 90) return `A relaxed ${day} evening`
  if (avail > 0) return `A busy ${day} — about ${avail >= 60 ? `${Math.round(avail / 60)} hour` : `${Math.round(avail / 5) * 5} minutes`} free`
  return `A full ${day} — maybe something tomorrow`
}
// Content flags: unknown stays unknown
export const contentNote = w => (listOf(w.flags).length ? listOf(w.flags).join(', ') : 'Content not checked yet')
