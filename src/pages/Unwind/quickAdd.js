import { announceChange } from '../../family/useFamilyData'
import { categorize } from './shoppingRules'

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
  meta.upsert({ item: existing ? existing.item : name, onList: 'Yes', category: existing?.category || categorize(name), purchased: '', addedAt: nowIso(), ...(m ? { qty: m[1] } : {}), ...extra })
  announceChange('grocery', 'shopping')
  return existing ? existing.item : name
}
