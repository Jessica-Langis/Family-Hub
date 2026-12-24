import { useEffect, useRef } from 'react'

// ── Go to a tab and open something there ──────────────────────────────
// Quick actions, the Needs Attention list and the scene's hotspots send
// the family straight to the right place: goTo('unwind', 'add-task')
// switches to And Stuff and opens its existing "add a task" dialog.
// App.jsx listens for the tab switch; the page (or panel) that owns the
// dialog takes the intent with useIntent once it's on screen.
//
// Intents in use:
//   recipes    pick-dinner · pick-dinner:yyyy-MM-dd · spin · open:<mealId> · week
//   unwind     add-task · add-grocery · watch
//   outings    plan-sunday
//   wrestling  prep · prep:<event key>
//   glance     bulletin · post-note · start-vote
//   wishlists  (just the tab)

let pending = null

export function goTo(tab, intent = null) {
  pending = intent ? { tab, intent, at: Date.now() } : null
  window.dispatchEvent(new CustomEvent('fh-navigate', { detail: { tab } }))
  // Already on that tab: the page is mounted and listening
  if (pending) window.dispatchEvent(new CustomEvent('fh-intent'))
}

// Calls handler(intent) when an intent for `tab` arrives — right away if
// one is waiting (the page just mounted), and on later ones. A tab can have
// several listeners (And Stuff's grocery list, to-do list and watch list),
// so the handler returns true when the intent was for it; only then is it
// used up. Intents older than a few seconds are dropped, so a stale one
// never fires by surprise.
export function useIntent(tab, handler) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const take = () => {
      if (!pending || pending.tab !== tab) return
      if (Date.now() - pending.at >= 8000) { pending = null; return }
      if (ref.current(pending.intent)) pending = null
    }
    // After the page's first render, so its dialogs can open
    const id = setTimeout(take, 0)
    window.addEventListener('fh-intent', take)
    return () => { clearTimeout(id); window.removeEventListener('fh-intent', take) }
  }, [tab])
}
