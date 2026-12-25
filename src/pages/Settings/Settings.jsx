import { useEffect, useState } from 'react'
import Panel, { PanelHeader } from '../../components/Panel/Panel'
import Icon from '../../components/Icon/Icon'
import { goTo } from '../../utils/intents'
import { getAppearance, setAppearance, APPEARANCES } from '../../scene/environment'
import { getViewChoice, setViewChoice, VIEW_IDS } from '../../scene/world/useWorld'
import { VIEWS } from '../../scene/world/LivingWorld'
import { getScreenChoice, setScreenChoice, getMe, setMe } from '../../family/device'
import { PEOPLE } from '../../family/household'
import './Settings.css'

// ── Settings ──────────────────────────────────────────────────────────
// Choices kept on this device, then the household's own records (shared
// by everyone who signs in). Opened from the gear.
const APPEARANCE_LABEL = { auto: 'Automatic', day: 'Day', night: 'Night' }

export default function Settings() {
  const [appearance, setA] = useState(getAppearance)
  const [view, setV] = useState(getViewChoice)
  const [screen, setScreen] = useState(getScreenChoice)
  const [me, setWho] = useState(getMe)
  useEffect(() => {
    const on = () => setA(getAppearance())
    window.addEventListener('hb-appearance', on)
    return () => window.removeEventListener('hb-appearance', on)
  }, [])
  const choose = (label, options, value, pick) => (
    <div className="set-row" role="group" aria-label={label}>
      <span className="set-label">{label}</span>
      <div className="set-options">
        {options.map(([id, text]) => <button key={id} type="button" className="hub-chip" aria-pressed={value === id} onClick={() => pick(id)}>{text}</button>)}
      </div>
    </div>
  )
  return (
    <div className="set-page">
      <Panel>
        <PanelHeader title="This device" />
        <div className="set-body">
          {choose('This screen is', [['', 'Automatic'], ['wall', 'Wall display'], ['personal', 'Personal']], screen, v => { setScreenChoice(v); setScreen(v) })}
          {choose('Used by', [['', 'Everyone'], ...PEOPLE.map(p => [p, p])], me, v => { setMe(v); setWho(v) })}
          {choose('Appearance', APPEARANCES.map(a => [a, APPEARANCE_LABEL[a]]), appearance, setAppearance)}
          {choose('Neighborhood view', [['', 'Automatic'], ...VIEW_IDS.map(v => [v, VIEWS[v].label])], view, v => { setViewChoice(v); setV(v) })}
          <p className="set-note">These stay on this device only.</p>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Household" />
        <div className="set-body">
          <button type="button" className="set-link" onClick={() => goTo('unwind', 'inbox')}><Icon name="inbox" /> <span><b>Inbox</b><small>Paste an announcement or link to file</small></span></button>
          <button type="button" className="set-link" onClick={() => goTo('unwind', 'reference')}><Icon name="book" /> <span><b>House file</b><small>Models, paint, warranties, how-tos</small></span></button>
          <p className="set-note">Shared with everyone in the family.</p>
        </div>
      </Panel>
    </div>
  )
}
