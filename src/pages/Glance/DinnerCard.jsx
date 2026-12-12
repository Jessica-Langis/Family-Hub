import { useMemo, useState } from 'react'
import Icon from '../../components/Icon/Icon'
import { goTo } from '../../utils/intents'
import { formatTime, str, isFavorite } from '../Recipes/recipeFields'
import { categoryOf, typeIcon, DINNER_TYPES } from '../Recipes/recipeCategories'
import { planDinner, clearDinner } from '../Recipes/dinnerPlan'
import { reportSaveFailure } from '../../api/saving'
import { PickRecipeModal } from '../Recipes/WeekPlanner'
import RecipeRoulette from '../Recipes/RecipeRoulette'
import { COLLECTION_ART } from '../../scene/almanacArt'
import { Card } from './glanceShared'

// ── Tonight's Dinner ──────────────────────────────────────────────────
// Straight from the dinner plan (the Recipes tab's week planner — no
// separate list). Planned: the recipe, how it's cooked and how long, and
// anything to do ahead (start the slow cooker, thaw for tomorrow).
// Not planned: pick one, spin for one, or "eating out" — with a couple of
// ideas that fit the evening (quick ones on a busy practice night).
// After 8 PM it turns to tomorrow's dinner instead.
const subFor = r => [categoryOf(r.category), formatTime(r.time), str(r.effort)].filter(Boolean).join(' · ')

export default function DinnerCard({ ctx, recipes = [] }) {
  const { dinner, tc, todayStr, tomorrowStr } = ctx
  const [picking, setPicking] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [busy, setBusy] = useState(false)
  const late = tc.hour >= 20
  const day = late ? tomorrowStr : todayStr
  const plan = late ? dinner.tomorrow : dinner.tonight
  const label = late ? "Tomorrow's Dinner" : "Tonight's Dinner"
  const pool = useMemo(() => recipes.filter(r => DINNER_TYPES.includes(categoryOf(r.category))), [recipes])
  const reminders = dinner.reminders.filter(r => (late ? r.when !== 'today' : true))

  async function plan_(recipe) {
    setBusy(true)
    const send = () => planDinner(day, recipe)
    try { await send() } catch (err) { reportSaveFailure(err, send) }
    setBusy(false)
  }
  const openRecipe = () => (plan?.mealId ? goTo('recipes', `open:${plan.mealId}`) : goTo('recipes', 'week'))

  return (
    <Card className="gl-dinner paper" label={label} icon="utensils"
      actions={plan && <>
        {plan.recipe && <button className="add-btn" onClick={openRecipe}>View Recipe</button>}
        <button className="add-btn" onClick={() => setPicking(true)}>Change</button>
        {plan.eatingOut && <button className="add-btn" onClick={() => { const send = () => clearDinner(day); send().catch(err => reportSaveFailure(err, send)) }} disabled={busy}>Clear</button>}
      </>}>
      <img className="gl-accent" src={COLLECTION_ART.everyday} alt="" />
      {plan ? (
        <>
          <div className="gl-dinner-name glance-tappable" role="button" tabIndex={0} onClick={openRecipe}
            onKeyDown={e => e.key === 'Enter' && openRecipe()}>
            {plan.eatingOut ? <><Icon name="car" size="1em" /> Eating out</> : <>{plan.recipe && <span className="gl-dinner-icon">{typeIcon(plan.recipe.category)}</span>}{plan.name}</>}
          </div>
          {plan.recipe && (
            <div className="gl-dinner-facts">
              {[str(plan.recipe.method), formatTime(plan.recipe.time), str(plan.recipe.effort), isFavorite(plan.recipe) && 'Family favorite'].filter(Boolean).join(' · ')}
            </div>
          )}
          {reminders.map((r, i) => (
            <div key={i} className={`gl-dinner-remind${r.urgent ? ' is-urgent' : ''}`}><Icon name="clock" size="1em" /> {r.text}</div>
          ))}
        </>
      ) : (
        <>
          <div className="gl-dinner-none">Nothing planned yet</div>
          {!late && dinner.busy && dinner.busyWith && (
            <div className="gl-dinner-hint">Busy evening — {dinner.busyWith.title.toLowerCase()} at {dinner.busyWith.time.replace(':00', '')}. Something quick?</div>
          )}
          {!late && !dinner.busy && dinner.openAfternoon && <div className="gl-dinner-hint">An open afternoon — room for something slower.</div>}
          {!late && dinner.suggestions.length > 0 && (
            <div className="gl-dinner-ideas">
              {dinner.suggestions.map(r => (
                <button key={r.mealId || r.id} className="gl-idea" onClick={() => plan_(r)} disabled={busy} title={`Make ${r.name} tonight`}>
                  <span className="gl-dinner-icon">{typeIcon(r.category)}</span> {r.name}
                  {r.time ? <span className="gl-idea-time">{formatTime(r.time)}</span> : null}
                </button>
              ))}
            </div>
          )}
          <div className="gl-dinner-btns">
            <button className="gl-btn is-primary" onClick={() => setPicking(true)}><Icon name="search" size="1em" /> Pick a Recipe</button>
            <button className="gl-btn" onClick={() => setSpinning(true)} disabled={!pool.length}><Icon name="dice" size="1em" /> Spin</button>
            <button className="gl-btn" onClick={() => plan_({ name: 'Eating Out' })} disabled={busy}><Icon name="car" size="1em" /> Eating Out</button>
          </div>
        </>
      )}
      {picking && (
        <PickRecipeModal day={day} recipes={recipes} dinnerTypes={DINNER_TYPES} categoryOf={categoryOf}
          iconFor={r => typeIcon(r.category)} subFor={subFor} onClose={() => setPicking(false)} />
      )}
      {spinning && (
        <RecipeRoulette pool={pool} poolLabel={pool.length === 1 ? 'dinner' : 'dinners'} date={day} preferQuick={!late && dinner.busy}
          iconFor={r => typeIcon(r.category)} subFor={subFor}
          onOpen={r => { setSpinning(false); goTo('recipes', r.mealId ? `open:${r.mealId}` : 'week') }}
          onClose={() => setSpinning(false)} />
      )}
    </Card>
  )
}
