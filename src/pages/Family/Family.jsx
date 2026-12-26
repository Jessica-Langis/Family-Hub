import Bulletin from '../Glance/Bulletin'
import CollectionArt from '../../components/CollectionArt/CollectionArt'
import useCompact from '../../hooks/useCompact'
import useFamilyContext from '../../family/useFamilyContext'
import { daysBetween, whenWords } from '../../family/context'
import { goTo } from '../../utils/intents'
import './Family.css'

// ── Family: what we tell each other and decide together ───────────────
// This screen is the notes and votes. The rest of Family (outings, what to
// watch, wishlists) are reached from the row above (tabs.js) on a wide
// screen, and from the three pictures here on a phone. Family holds only
// things between people: no settings, no records.
export default function Family() {
  const compact = useCompact()
  return (
    <div className="family-page">
      {compact && <Places />}
      <Bulletin />
    </div>
  )
}

// Each says one true thing about what's there, from what's already loaded,
// or what it is for when there is nothing to report
function Places() {
  const { ctx, data } = useFamilyContext()
  const plan = ctx.comingUp.find(c => c.kind === 'plan')
  const toWatch = (data.watch || []).filter(w => !w.status || /want|watching/i.test(w.status)).length
  const occasion = ctx.comingUp.find(c => c.date >= ctx.todayStr && daysBetween(ctx.todayStr, c.date) <= 60
    && (c.kind === 'birthday' || (c.kind === 'holiday' && /christmas|hanukkah|easter|mother|father|valentine/i.test(c.title))))
  const places = [
    { id: 'outings', label: 'Outings', art: 'lake', note: plan ? `${plan.title} · ${whenWords(plan.date, ctx.todayStr)}` : 'Find somewhere to go' },
    { id: 'watch', label: 'Watch', art: 'cinema', note: toWatch ? `${toWatch} to watch` : 'Pick something for tonight' },
    { id: 'wishlists', label: 'Wishlists', art: 'village', note: occasion ? `${occasion.title} · ${whenWords(occasion.date, ctx.todayStr)}` : 'Everyone’s ideas' },
  ]
  return (
    <nav className="fam-places" aria-label="Family places">
      {places.map(p => (
        <button key={p.id} type="button" className={`fam-place is-${p.id}`} onClick={() => goTo(p.id)}>
          <CollectionArt scene={p.art} />
          <span className="fam-place-text"><b>{p.label}</b><small>{p.note}</small></span>
        </button>
      ))}
    </nav>
  )
}
