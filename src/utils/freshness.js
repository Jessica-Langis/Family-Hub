// ── How old is too old to show without saying so (Phase 0.4, F-4) ──────
// Each kind of data has a tier. Once the last successful load is older
// than its tier, the screen adds a quiet "as of 9:42 AM" note; until then
// nothing is shown. These times ONLY decide when that note appears — they
// never change how often anything is loaded (that's each loader's own
// schedule, and Phase 0.5's job).

export const TIERS = {
  soon:  30 * 60 * 1000,      // calendar, departures, tonight's dinner
  today: 2 * 60 * 60 * 1000,  // tasks, shopping, votes, the Bulletin
  slow:  24 * 60 * 60 * 1000, // recipes, wishlists, adventures, watch list
}

const TIER_OF = {
  calendar: 'soon', calDays: 'soon', dinners: 'soon', departures: 'soon',
  chores: 'today', shopping: 'today', grocery: 'today', polls: 'today', bulletin: 'today',
  sunday_plans: 'today', plans: 'today',
  recipes: 'slow', mealideas: 'slow', wishlists: 'slow', adventures: 'slow', watch: 'slow',
  activities: 'slow', wrestling: 'slow', wrestling_packing: 'slow', packing: 'slow',
}

/** The tier's limit in ms for a source (unknown sources: the 2-hour tier) */
export const limitFor = source => TIERS[TIER_OF[source] || 'today']

/** The oldest of several last-good times, ignoring ones never loaded (0) */
export function oldest(...times) {
  const loaded = times.filter(Boolean)
  return loaded.length ? Math.min(...loaded) : 0
}

/** True once the last good load (ms) is older than the source's tier. Never loaded: false. */
export function isStale(source, lastOk, now = Date.now()) {
  return !!lastOk && now - lastOk > limitFor(source)
}

const time = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** "as of 9:42 AM", "as of yesterday 9:42 AM", "as of Tue 9:42 AM", "as of Dec 3" */
export function asOfLabel(lastOk, now = Date.now()) {
  const d = new Date(lastOk), today = new Date(now)
  const day0 = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((day0(today) - day0(d)) / 864e5)
  if (days <= 0) return `as of ${time(d)}`
  if (days === 1) return `as of yesterday ${time(d)}`
  if (days < 7) return `as of ${d.toLocaleDateString('en-US', { weekday: 'short' })} ${time(d)}`
  return `as of ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}
