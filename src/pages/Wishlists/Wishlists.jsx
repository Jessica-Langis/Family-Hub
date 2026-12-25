import { useIntent } from '../../utils/intents'
import { getMe } from '../../family/device'
import { PEOPLE } from '../../family/household'
import { useMemo, useState } from 'react'
import WishlistPanel from '../../components/WishlistPanel/WishlistPanel'
import Icon from '../../components/Icon/Icon'
import useFamilyContext from '../../family/useFamilyContext'
import { daysBetween, whenWords } from '../../family/context'
import './Wishlists.css'

// ── Wishlists — everyone's list on one tab ─────────────────────────────
// Replaced the separate Ava and Mia tabs (2026-10-28): the kids rarely
// opened their own pages, so the one thing on them worth keeping — the
// wishlist — moved here alongside new lists for Mom and Dad. Each tile
// is backed by its own sheet tab (see WISHLIST_SHEETS in the GAS script).
// Above them, what the lists are for: the birthdays and holidays coming
// up, with how many ideas that person has saved. Tapping one brings their
// list forward. Wishlists stay apart from the shopping list: nothing here
// is bought or budgeted, and nothing is added to Shopping automatically.
const lists = () => PEOPLE.map(name => ({ name, type: `${name.toLowerCase()}_wishlist` }))

export default function Wishlists() {
  const { ctx, data } = useFamilyContext()
  const [focus, setFocus] = useState('')
  const [adding, setAdding] = useState('') // whose "add" to open
  // "Wishlist idea" from Add, on a device that belongs to someone
  useIntent('wishlists', intent => {
    if (intent !== 'add') return false
    setFocus(getMe()); setAdding(getMe())
    return true
  })
  const occasions = useMemo(() => {
    const seen = new Set(), out = []
    for (const e of ctx.events) {
      if (e.date < ctx.todayStr || seen.has(e.key)) continue
      const n = daysBetween(ctx.todayStr, e.date)
      if (n > 60) continue
      if (e.kind === 'birthday' && e.person) { seen.add(e.key); out.push({ id: e.key, who: e.person, title: `${e.person}\u2019s birthday`, n, date: e.date, ideas: data.wishlists?.[e.person] || 0 }) }
    }
    for (const c of ctx.comingUp) {
      if (c.kind !== 'holiday' || !/christmas|hanukkah|easter|mother|father|valentine/i.test(c.title)) continue
      const n = daysBetween(ctx.todayStr, c.date)
      if (n <= 60) out.push({ id: `h-${c.title}`, who: '', title: c.title, n, date: c.date, ideas: 0 })
    }
    return out.sort((a, b) => a.n - b.n).slice(0, 3)
  }, [ctx, data.wishlists])

  return (
    <div className="wishlists-page">
      {occasions.length > 0 && (
        <div className="wl-occasions" aria-label="Coming up">
          {occasions.map(o => (
            <button key={o.id} type="button" className={`wl-occasion${focus && focus === o.who ? ' is-on' : ''}`} disabled={!o.who} onClick={() => setFocus(f => (f === o.who ? '' : o.who))}>
              <Icon name="gift" size="1.1em" />
              <span><b>{o.title}</b><small>{whenWords(o.date, ctx.todayStr)}{o.who ? ` · ${o.ideas ? `${o.ideas} idea${o.ideas === 1 ? '' : 's'} saved` : 'no ideas saved yet'}` : ' · everyone\u2019s lists'}</small></span>
            </button>
          ))}
        </div>
      )}
      <div className="wishlists-content" data-focus={focus || undefined}>
        {lists().map(p => (
          <div key={p.type} className={`wishlists-cell${focus === p.name ? ' is-focus' : ''}`}>
            <WishlistPanel type={p.type} person={p.name} autoAdd={adding === p.name} onAutoAdded={() => setAdding('')} />
          </div>
        ))}
      </div>
    </div>
  )
}
