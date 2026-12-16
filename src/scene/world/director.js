import { timeToMinutes } from '../../utils/calendar'

// ── The director: what the living world shows, from the family's state ─
// Pure rules (no React, no drawing). Input is what the rest of the app has
// already worked out: the shared household context (family/context.js) and
// the scene moments (scene/useFamilyScene.js). Output says which activity
// is in front, which smaller ones sit beside it, which belongings appear
// where, and which view suits it. Everything is a picture of what is
// SCHEDULED or CONFIRMED: the world never says where anyone actually is.
// For example the wrestling bag moves from the porch to the truck as the
// planned departure nears, and disappears once that time has passed; that
// is the plan, not a claim that anyone has left.

// How much each activity matters. The highest is the centerpiece; the next
// few become small details. Significance and timing decide, not how many
// calendar events there are.
const SCORE = { wrestling: 100, birthday: 85, travel: 70, holiday: 48, movie: 52, camping: 60, project: 34, relax: 28, everyday: 0 }
// The view each one looks best in (the screensaver follows it; At a Glance
// only moves off the wide view for the big ones)
const VIEW = { wrestling: 'porch', birthday: 'porch', travel: 'property', holiday: 'property', movie: 'porch', camping: 'property', project: 'property', relax: 'porch', everyday: 'neighborhood' }

const minutesNow = t => t.getHours() * 60 + t.getMinutes()

// The wrestling gear's stage: 'porch' (early), 'vehicle' (departure near)
// or null (not yet relevant, or the departure time has passed)
export function wrestlingStage(ctx) {
  const t = ctx.t
  const list = (ctx.tournaments || []).filter(x => x.state !== 'after' && x.state !== 'during')
  const x = list.sort((a, b) => a.dayIn - b.dayIn)[0]
  if (!x || x.dayIn > 3) return null
  if (x.dayIn >= 1) return { stage: 'porch', dayIn: x.dayIn, t: x }
  // Today: the departure time, or two hours before the start
  const start = x.t.time ? timeToMinutes(x.t.time) : 9 * 60
  const leave = x.leave ? timeToMinutes(x.leave.time) : start - 120
  const now = minutesNow(t)
  if (now >= leave) return null
  return { stage: now >= leave - 90 ? 'vehicle' : 'porch', dayIn: 0, t: x }
}

// ?activity=… previews an activity whatever the calendar says
const FORCED = {
  wrestling: { w: { stage: 'porch', dayIn: 1 } },
  'wrestling-vehicle': { w: { stage: 'vehicle', dayIn: 0 } },
  birthday: { m: { birthday: ['Tori'], bunting: true } },
  travel: { m: { trip: { state: 'upcoming' } } },
  camping: { m: { trip: { state: 'upcoming', camping: true } } },
  holiday: { m: { december: true } },
  halloween: { m: { halloween: true, pumpkins: true } },
  movie: { m: { movie: true } },
  project: { m: { ladder: true, paintCans: true, wateringCan: true } },
  relax: { c: { tc: { part: 'evening' }, remaining: [] } },
}

export function direct({ ctx, moments = {}, now = ctx?.t || new Date(), force = null } = {}) {
  const f = FORCED[force] || {}
  const c = { ...(ctx || {}), ...(f.c || {}) }
  moments = { ...moments, ...(f.m || {}) }
  const hour = now.getHours() + now.getMinutes() / 60
  const cand = []
  const add = (id, score, extra = {}) => cand.push({ id, score, ...extra })

  // Wrestling
  const w = f.w || wrestlingStage(c)
  if (w) add('wrestling', SCORE.wrestling - w.dayIn * 8, { stage: w.stage, dayIn: w.dayIn })

  // Birthdays within three days (names from the moments)
  if (moments.birthday?.length) add('birthday', SCORE.birthday + (moments.bunting ? 8 : 0), { names: moments.birthday, today: !!moments.bunting })

  // A trip: luggage by the truck the day before; camping gear if it's camping
  if (moments.trip?.state === 'upcoming') add(moments.trip.camping ? 'camping' : 'travel', moments.trip.camping ? SCORE.camping : SCORE.travel)
  else if (moments.trip?.state === 'active') add('travel', 24, { away: true })

  // Holidays and the season's decorations
  if (moments.december || moments.halloween || moments.pumpkins || moments.july4) add('holiday', SCORE.holiday)

  // A movie or game night this evening
  if (moments.movie || moments.gamenight || ((c.opportunities || []).some(o => o.id === 'movie') && hour >= 16 && (c.tc?.isFriday || c.tc?.isSaturday))) add('movie', SCORE.movie)

  // A household project on the go (props left out after the work)
  if (moments.ladder || moments.paintCans || moments.wateringCan) add('project', SCORE.project)

  // A quiet evening: nothing left today
  if (c.tc && (c.tc.part === 'evening' || c.tc.part === 'night') && (c.remaining || []).length === 0) add('relax', SCORE.relax)

  // A previewed activity always leads
  const forcedId = force === 'wrestling-vehicle' ? 'wrestling' : force === 'halloween' ? 'holiday' : force
  for (const x of cand) if (x.id === forcedId) x.score += 1000
  cand.sort((a, b) => b.score - a.score)
  const top = cand[0] || { id: 'everyday', score: 0 }
  const dominant = { ...top, view: top.id === 'wrestling' && top.stage === 'vehicle' ? 'property' : VIEW[top.id] }
  const secondary = cand.slice(1, 4).map(x => x.id)

  // ── Belongings and where they go ──
  const props = []
  const taken = new Set()
  const put = (id, slot, extra = {}) => { if (taken.has(slot)) return false; taken.add(slot); props.push({ id, slot, ...extra }); return true }
  const SLOTS = ['porch-left', 'porch-right', 'porch-far', 'yard-left', 'yard-right', 'yard-far', 'steps']
  const PORCH = ['porch-left', 'porch-right', 'porch-far', 'steps']
  // porch-only things (cake, books, popcorn…) skip the yard when the porch is full
  const putAny = (id, prefer = [], extra, porchOnly = false) => { for (const s of [...prefer, ...(porchOnly ? PORCH : SLOTS)]) if (put(id, s, extra)) return }
  const has = id => dominant.id === id || secondary.includes(id)
  const big = id => dominant.id === id ? { scale: 1 } : { scale: 0.8 }

  if (has('wrestling') && w) {
    const sc = big('wrestling')
    if (w.stage === 'vehicle') {
      put('duffel', 'vehicle-side', sc); put('shoes', 'vehicle-back', sc); if (w.dayIn === 0) put('headgear', 'garage', sc)
    } else {
      put('duffel', 'porch-left', sc)
      if (w.dayIn <= 2) put('shoes', 'porch-door', sc)
      if (w.dayIn <= 1) put('headgear', 'porch-right', sc)
    }
  }
  if (has('birthday')) {
    const sc = big('birthday')
    putAny('presents', ['porch-left', 'porch-far'], sc, true); put('balloons', 'mailbox', sc)
    if (moments.bunting) putAny('cake', ['porch-right'], sc, true)
  }
  if (has('travel') && moments.trip?.state === 'upcoming') put('luggage', 'vehicle-side', big('travel'))
  if (has('camping')) { put('camping', 'yard-right', big('camping')); put('luggage', 'vehicle-side', { scale: 0.8 }) }
  if (has('holiday')) {
    const sc = big('holiday')
    if (moments.december) putAny('tree', ['porch-right'], { ...sc, scale: sc.scale * 0.62 }, true)
    if (moments.halloween || moments.pumpkins) putAny('pumpkin', ['steps', 'porch-left'], sc, true)
  }
  if (has('movie')) { const sc = big('movie'); putAny('popcorn', ['porch-left'], sc, true); putAny('blanket', ['porch-right'], sc, true) }
  if (has('project') || moments.ladder) { if (moments.ladder) put('ladder', 'yard-left', big('project')); if (moments.paintCans) putAny('paintCans', ['yard-far'], big('project')); if (moments.wateringCan) putAny('wateringCan', ['yard-right'], { scale: 0.85 }) }
  if (has('relax')) { const sc = big('relax'); putAny('mug', ['porch-right'], sc, true); putAny('books', ['porch-left'], sc, true) }
  // Small everyday things
  // The schedule says which bins (green garbage every week, blue recycling
  // every other); otherwise a calendar garbage day or chore shows both
  if (moments.binNight) put(moments.binNight.recycling ? 'bins' : 'garbageBin', 'garage', { scale: 0.9 })
  else if (moments.garbage || moments.binsOut) put('bins', 'garage', { scale: 0.9 })
  if (moments.groceryBags) putAny('groceries', ['steps'], { scale: 0.85 })
  if (moments.popcorn || moments.watchNight) { /* from And Stuff: counted with movie night */ }
  // The porch is never empty: a chair and a plant
  put('bench', 'porch-bench', { scale: 0.7, base: true }); put('plant', 'porch-plant', { scale: 0.9, base: true })

  // ── Decoration and light ──
  const decor = {
    lights: !!moments.december,
    wreath: !!moments.december,
    bunting: !!(moments.bunting || moments.july4),
    tvGlow: !!(moments.movie || moments.gamenight) && hour >= 17,
    mowed: !!moments.mowed,
    away: dominant.away === true,
  }

  return { dominant, secondary, props, decor, summary: summarize(dominant, props, ctx) }
}

const NAMES = { wrestling: 'Wrestling gear', birthday: 'Birthday decorations', travel: 'Luggage', camping: 'Camping gear', holiday: 'Holiday decorations', movie: 'Movie night', project: 'A project in progress', relax: 'A quiet evening', everyday: 'A calm day' }
function summarize(dominant, props) {
  const where = props.find(p => !p.base)?.slot || ''
  const place = where.startsWith('porch') ? ' on the porch' : where.startsWith('vehicle') ? ' by the truck' : where.startsWith('yard') ? ' in the yard' : ''
  return `${NAMES[dominant.id] || 'A calm day'}${place}`
}

// ── Which view ──
// At a Glance stays on the wide neighborhood unless something big is
// happening (a tournament, a birthday), then it moves in to the property.
export function glanceView(dir) { return dir.dominant.score >= 80 ? 'property' : 'neighborhood' }

// The screensaver looks closer, and changes view slowly: every eight
// minutes, favoring the view that suits the day's centerpiece. A day with
// nothing special tours porch, property and neighborhood.
export function saverView(dir, now = new Date()) {
  const slot = Math.floor((now.getHours() * 60 + now.getMinutes()) / 8)
  const mine = dir.dominant.view
  const tour = dir.dominant.score >= 50
    ? [mine, 'property', mine, 'neighborhood', mine, 'porch']
    : ['porch', 'property', 'neighborhood', 'property']
  return tour[slot % tour.length]
}
