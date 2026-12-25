import { announceChange } from '../../family/useFamilyData'
import { categorize } from './shoppingRules'
import { postForm, reportSaveFailure } from '../../api/saving'
import { requestId } from '../../api/scripts'
import { announceSaved } from '../../api/saved'
import { inferCategory } from './householdRules'

// ── One way to add a grocery item, from anywhere ──────────────────────
// "2 milk" sets the amount too; "Milk" and "milk" are the same row. Takes
// the Shopping table (useHubTable('shopping', { key: 'item' })) and returns
// the item's name, or '' if there was nothing to add. Used by the Shopping
// panel and by the quick-add on At a Glance, so both behave the same.
const nowIso = () => new Date().toISOString()
export function addGrocery(meta, raw, extra = {}) {
  const m = String(raw || '').trim().match(/^(\d+(?:\.\d+)?)\s*x?\s+(.+)$/i)
  const name = (m ? m[2] : String(raw || '')).trim()
  if (!name) return ''
  const existing = meta.rows.find(r => String(r.item).toLowerCase() === name.toLowerCase())
  const sent = meta.upsert({ item: existing ? existing.item : name, onList: 'Yes', category: existing?.category || categorize(name), purchased: '', addedAt: nowIso(), ...(m ? { qty: m[1] } : {}), ...extra })
  announceChange('grocery', 'shopping')
  sent?.then?.(() => announceSaved('shopping'))
  return existing ? existing.item : name
}

// ── A to-do, from the Add sheet ───────────────────────────────────────
// The same save the Household list uses. Retry sends the same request ID,
// so it can't add the task twice.
export function addTask({ name, who = '', dueDate = '' }) {
  const rid = requestId()
  const send = () => postForm({ type: 'chores', action: 'add', rid, name, who, frequency: '', dueDate, notes: '', category: inferCategory(name), season: '', subtasks: '', scene: '' })
    .then(res => { announceSaved('chores'); announceChange('chores'); return res })
  return send().catch(err => { reportSaveFailure(err, send); return { error: err.message } })
}
