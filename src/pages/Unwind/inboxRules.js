import { dateParts, timeToMinutes } from '../../utils/calendar'
import { isTournament, findDetails, clock, splitList } from '../../utils/wrestling'
import { categorize } from './shoppingRules'

// ── The Inbox: reading what was handed to Home Base by hand ───────────
// Plain rules, no AI and no outside service: nothing leaves the device.
// Given pasted text (a tournament announcement, a schedule, a list, a
// label), it finds what it can (dates, times, a place, a fee, a "bring"
// list, a model number), compares that with what Home Base already has,
// and proposes updates. Each proposal says whether it is NEW, ALREADY
// KNOWN, or DIFFERENT from what's saved. Nothing is changed until a person
// approves it, and nothing is invented: if a detail isn't in the text it
// is listed as missing, not guessed.
//
// parseInbox(text, known) → { kind, facts, suggestions, missing }
//   known: { today, tournaments (utils/wrestling collectTournaments),
//            wrestling (the Wrestling hub rows), packing, onList (names on
//            the shopping list), reference (Reference rows) }

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const MON_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const monthIndex = s => MONTHS.findIndex(m => m.startsWith(s.toLowerCase().slice(0, 3)))
const pad = n => String(n).padStart(2, '0')
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const valid = (y, m, d) => { const t = new Date(y, m, d); return t.getFullYear() === y && t.getMonth() === m && t.getDate() === d }

// A date with no year means the next one that is not long past
function inferYear(m, d, today) {
  const y = today.getFullYear()
  const t = new Date(y, m, d), cut = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 45)
  return t < cut ? y + 1 : y
}

// All dates in the text, with where they were: [{ date, at }]
export function findDates(text, today = new Date()) {
  const out = [], seen = new Set()
  const add = (date, at) => { if (date && !seen.has(date)) { seen.add(date); out.push({ date, at }) } }
  let m
  const iso = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g
  while ((m = iso.exec(text))) if (valid(+m[1], m[2] - 1, +m[3])) add(ymd(+m[1], m[2] - 1, +m[3]), m.index)
  const named = new RegExp(`\\b${MON_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2}(?:st|nd|rd|th)?)?(?:,?\\s+(\\d{4}))?\\b`, 'gi')
  while ((m = named.exec(text))) {
    const mo = monthIndex(m[1]), d = +m[2], y = m[3] ? +m[3] : inferYear(mo, d, today)
    if (valid(y, mo, d)) add(ymd(y, mo, d), m.index)
  }
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON_RE}\\b(?:,?\\s+(\\d{4}))?`, 'gi')
  while ((m = dayFirst.exec(text))) {
    const mo = monthIndex(m[2]), d = +m[1], y = m[3] ? +m[3] : inferYear(mo, d, today)
    if (valid(y, mo, d)) add(ymd(y, mo, d), m.index)
  }
  const slash = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g
  while ((m = slash.exec(text))) {
    const mo = +m[1] - 1, d = +m[2]
    let y = m[3] ? +m[3] : inferYear(mo, d, today)
    if (y < 100) y += 2000
    if (valid(y, mo, d)) add(ymd(y, mo, d), m.index)
  }
  return out.sort((a, b) => a.at - b.at)
}

// "7:30 AM", "8am", "10 a.m." → "07:30" (24-hour, as the Wrestling tab stores it)
const TIME_RE = /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi
const toHHMM = (h, mi, ap) => {
  let hh = +h % 12
  if (/^p/i.test(ap)) hh += 12
  return `${pad(hh)}:${mi || '00'}`
}
// Labeled times found on a line or two of text: { weighIn, start, depart, doors, checkin }
const LABELS = [
  ['weighIn', /weigh[\s-]*ins?/i], ['start', /(wrestling|matches?|competition|first (?:round|match)|round 1)\s*(?:begins?|starts?|start)|^\s*start/i],
  ['depart', /\b(leave|depart\w*)\b/i], ['doors', /\bdoors?\b/i], ['checkin', /check[\s-]*in/i],
]
export function findTimes(text) {
  const out = {}
  for (const line of String(text).split(/\n/)) {
    TIME_RE.lastIndex = 0
    const m = TIME_RE.exec(line)
    if (!m) continue
    const label = LABELS.find(([, re]) => re.test(line))
    if (label && !out[label[0]]) out[label[0]] = toHHMM(m[1], m[2], m[3])
  }
  return out
}

const KEYWORD = { fee: /(?:entry\s*fee|registration|admission|fee|cost)\D{0,12}\$\s*(\d+(?:\.\d{2})?)/i, model: /model(?:\s*(?:no\.?|number|#))?\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{3,})/i, serial: /serial(?:\s*(?:no\.?|number|#))?\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{4,})/i, part: /part\s*(?:no\.?|number|#)\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{2,})/i }

function findPlace(text) {
  const labeled = text.match(/^\s*(?:location|where|venue|address|site)\s*[:\-–]\s*(.+)$/im)
  if (labeled) return labeled[1].trim()
  const at = text.match(/\b(?:at|@)\s+([A-Z][\w.'&-]*(?:\s+[A-Z][\w.'&-]*){0,4}\s+(?:High School|Middle School|Gym(?:nasium)?|Arena|Center|Centre|Fairgrounds|Park|Stadium|Pavilion|Coliseum))\b/)
  return at ? at[1].trim() : ''
}

// Lines under "Bring:", "Pack:", "Gear:" and so on → items
function findBring(text) {
  const items = []
  const lines = String(text).split(/\n/)
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(?:what to )?(?:bring|pack(?:ing)?(?: list)?|gear|required|you(?:'ll)? need)\s*[:\-–]\s*(.*)$/i)
    if (!m) continue
    const first = m[1].trim()
    if (first) items.push(...first.split(/[,;]|\band\b/).map(s => s.trim()))
    for (let j = i + 1; j < lines.length; j++) {
      const b = lines[j].match(/^\s*(?:[-•*·]|\d+[.)])\s+(.+)$/)
      if (!b) break
      items.push(b[1].trim())
    }
  }
  return [...new Set(items.map(s => s.replace(/\.$/, '')).filter(s => s && s.length <= 60))]
}

// Shopping: "need / buy / get / pick up:" lists and "shopping list" bullets
function findShopping(text) {
  const items = []
  const lines = String(text).split(/\n/)
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(?:we\s+)?(?:need|buy|get|pick up|shopping list|grocer(?:y|ies)(?: list)?|to buy)\s*[:\-–]\s*(.*)$/i)
    if (!m) continue
    if (m[1].trim()) items.push(...m[1].split(/[,;]/).map(s => s.trim()))
    for (let j = i + 1; j < lines.length; j++) {
      const b = lines[j].match(/^\s*(?:[-•*·]|\d+[.)])\s+(.+)$/)
      if (!b) break
      items.push(b[1].trim())
    }
  }
  return [...new Set(items.filter(s => s && s.length <= 50))]
}

export const kindOf = (text, facts = {}) => {
  const t = String(text || '')
  if (isTournament(t.split('\n').slice(0, 4).join(' ')) || /weigh[\s-]*ins?/i.test(t)) return 'tournament'
  if (findShopping(t).length) return 'shopping'
  if ((t.match(/\$\s?\d+\.\d{2}/g) || []).length >= 3 && /total|subtotal|tax|receipt/i.test(t)) return 'receipt'
  if (KEYWORD.model.test(t) || KEYWORD.serial.test(t) || /\bwarranty\b/i.test(t)) return 'reference'
  if (facts.dates?.length) return 'event'
  return 'note'
}

const status = (current, next) => (!current ? 'new' : String(current) === String(next) ? 'duplicate' : 'conflict')
const gcalLink = ({ title, date, start, location, details }) => {
  const d = date.replace(/-/g, '')
  const end = start ? `${d}T${(start || '0900').replace(':', '')}00` : d
  const when = start ? `${d}T${start.replace(':', '')}00/${d}T${pad((+start.slice(0, 2) + 2) % 24)}${start.slice(3)}00` : `${d}/${dateParts(new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + 1)).replace(/-/g, '')}`
  void end
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: when, ...(location ? { location } : {}), ...(details ? { details } : {}) })
  return `https://calendar.google.com/calendar/render?${q}`
}

export function parseInbox(text, known = {}) {
  const today = known.today || new Date()
  const raw = String(text || '')
  const facts = { dates: findDates(raw, today), times: findTimes(raw), place: findPlace(raw), fee: (raw.match(KEYWORD.fee) || [])[1] || '', bring: findBring(raw) }
  const kind = kindOf(raw, facts)
  const suggestions = []
  const missing = []
  const sug = s => suggestions.push({ consequential: false, status: 'new', ...s })
  const title = raw.split('\n').map(s => s.trim()).find(Boolean) || 'Untitled'

  if (kind === 'tournament') {
    const dates = facts.dates.map(d => d.date)
    // Which tournament on the calendar is this? Any date in the text that falls in one's days.
    const t = (known.tournaments || []).find(x => dates.some(d => d >= x.date && d <= x.endDate))
    const d = t ? findDetails(known.wrestling || [], t) : null
    if (!dates.length) missing.push('the date')
    if (!facts.times.weighIn) missing.push('the weigh-in time')
    if (!facts.place) missing.push('the location')
    if (t) {
      sug({ id: 'match', type: 'info', label: `This looks like ${t.title}`, detail: `On the calendar ${t.date === t.endDate ? t.date : `${t.date} to ${t.endDate}`}.`, status: 'duplicate' })
      if (facts.times.weighIn) sug({ id: 'weighin', type: 'wrestling', label: `Weigh-in ${clock(facts.times.weighIn)}`, fields: { weighIn: facts.times.weighIn }, event: t, current: d?.weighIn ? clock(d.weighIn) : '', status: status(d?.weighIn, facts.times.weighIn) })
      if (facts.times.depart) sug({ id: 'depart', type: 'wrestling', label: `Leave by ${clock(facts.times.depart)}`, fields: { depart: facts.times.depart }, event: t, current: d?.depart ? clock(d.depart) : '', status: status(d?.depart, facts.times.depart) })
      // The calendar is the family's source of truth for its own events: differences are flagged, never rewritten
      if (facts.times.start && t.time && timeToMinutes(t.time) !== timeToMinutes(clock(facts.times.start))) sug({ id: 'start-differs', type: 'info', label: `Start time differs: the announcement says ${clock(facts.times.start)}, the calendar says ${t.time}`, detail: 'Change it in Google Calendar if the announcement is right. Home Base does not edit the calendar.', status: 'conflict', consequential: true })
      if (facts.place && t.location && !t.location.toLowerCase().includes(facts.place.toLowerCase().split(',')[0].split(' ')[0])) sug({ id: 'place-differs', type: 'info', label: `Location differs: "${facts.place}" vs the calendar's "${t.location}"`, status: 'conflict', consequential: true })
      const notes = [facts.fee && `Entry fee $${facts.fee}`, facts.times.start && `Wrestling starts ${clock(facts.times.start)}`, facts.place && !t.location && `At ${facts.place}`].filter(Boolean)
      if (notes.length) {
        const line = notes.join('. ')
        sug({ id: 'notes', type: 'wrestling', label: 'Add to the tournament notes', detail: line, fields: { notes: [d?.notes, line].filter(Boolean).join('\n') }, event: t, current: d?.notes || '', status: d?.notes?.includes(line) ? 'duplicate' : 'new' })
      }
      const have = new Set((known.packing || []).filter(p => p.kid === 'Family' && p.event === t.key).map(p => p.item.toLowerCase()))
      for (const item of facts.bring) sug({ id: `pack-${item}`, type: 'packing', label: `Packing list: ${item}`, fields: { kid: 'Family', item, section: 'Pack', event: t.key }, status: have.has(item.toLowerCase()) ? 'duplicate' : 'new' })
    } else if (dates.length) {
      sug({ id: 'calendar', type: 'calendar', label: 'Not on the calendar yet. Add it?', detail: 'Opens Google Calendar with the details filled in. Nothing is added until you save it there.', status: 'new', consequential: true, link: gcalLink({ title, date: dates[0], start: facts.times.start || facts.times.weighIn, location: facts.place, details: raw.slice(0, 500) }) })
    }
  } else if (kind === 'event' && facts.dates.length) {
    const first = facts.dates[0].date
    const start = Object.values(facts.times)[0]
    sug({ id: 'calendar', type: 'calendar', label: `Add to the calendar: ${first}${start ? ` ${clock(start)}` : ''}`, detail: 'Opens Google Calendar with the details filled in. Nothing is added until you save it there.', consequential: true, status: 'new', link: gcalLink({ title, date: first, start, location: facts.place, details: raw.slice(0, 500) }) })
  } else if (kind === 'shopping') {
    const on = new Set((known.onList || []).map(s => String(s).toLowerCase()))
    for (const name of findShopping(raw)) sug({ id: `shop-${name}`, type: 'shopping', label: `Shopping list: ${name}`, detail: categorize(name), fields: { name }, status: on.has(name.toLowerCase()) ? 'duplicate' : 'new' })
  } else if (kind === 'reference') {
    const model = (raw.match(KEYWORD.model) || [])[1], serial = (raw.match(KEYWORD.serial) || [])[1], part = (raw.match(KEYWORD.part) || [])[1]
    const warranty = facts.dates[0]?.date
    const dup = (known.reference || []).find(r => model && String(r.model).toLowerCase() === model.toLowerCase())
    sug({ id: 'ref', type: 'reference', label: dup ? `Already in Household Reference: ${dup.title}` : `Save to Household Reference: ${title}`, detail: [model && `Model ${model}`, serial && `Serial ${serial}`, part && `Part ${part}`].filter(Boolean).join(' · '),
      fields: { title, category: /warranty/i.test(raw) ? 'Warranty' : 'Appliance', details: raw.slice(0, 1500), model: model || '', serial: serial || '', part: part || '', ...(warranty && /warranty/i.test(raw) ? { warranty } : {}) }, status: dup ? 'duplicate' : 'new' })
  } else if (kind === 'receipt') {
    sug({ id: 'receipt', type: 'reference', label: 'Keep this receipt in Household Reference', fields: { title, category: 'Receipt', details: raw.slice(0, 1500) }, status: 'new' })
  }
  // Whatever it was, it can always just be kept
  sug({ id: 'keep', type: 'keep', label: 'Just keep it (archive the original)', status: 'new' })
  return { kind, facts, suggestions, missing, title }
}

// Which suggestions start ticked: new, and not a consequential change.
// Differences and duplicates are left for a person to choose.
export const defaultChecked = s => s.status === 'new' && !s.consequential && s.type !== 'keep' && s.type !== 'info' && s.type !== 'calendar'
export const KIND_LABEL = { tournament: 'Tournament', shopping: 'Shopping', reference: 'Household reference', receipt: 'Receipt', event: 'Event', note: 'Note' }
export { splitList }
