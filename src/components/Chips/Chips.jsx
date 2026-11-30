import { personKey } from '../PersonTag/PersonTag'

// ── Tap-to-pick chips ────────────────────────────────────────────────
// `value` is a comma-separated string, as stored in the sheet ("Mom,Dad").
// multi: any number can be on; otherwise picking one replaces the other,
// and tapping the one that's on turns it off. People's names show in
// their own color.
export default function Chips({ options, value, onChange, multi = false, people = false, label }) {
  const on = String(value || '').split(',').map(s => s.trim()).filter(Boolean)
  function toggle(opt) {
    const isOn = on.includes(opt)
    const next = multi
      ? (isOn ? on.filter(o => o !== opt) : options.filter(o => on.includes(o) || o === opt))
      : (isOn ? [] : [opt])
    onChange(next.join(','))
  }
  return (
    <div className="hub-chips" role="group" aria-label={label}>
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          className="hub-chip"
          aria-pressed={on.includes(opt)}
          data-person={people ? personKey(opt) : undefined}
          onClick={() => toggle(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}
