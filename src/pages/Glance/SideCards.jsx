import { useState } from 'react'
import Icon from '../../components/Icon/Icon'
import FitList from '../../components/FitList/FitList'
import { countdownWhen } from '../../utils/calendar'
import { Card, tapProps, follow, Who } from './glanceShared'

// ── Needs Attention ───────────────────────────────────────────────────
// The things worth doing something about, three shown and the rest one tap
// further — worked out from the
// data (see context.js), most urgent first: packing for tomorrow's
// tournament, a slow cooker to start, an overdue task, the bins, a
// birthday coming up. Each one opens where it's handled. Not the whole
// to-do list, and nothing made to sound more urgent than it is.
export function AttentionCard({ ctx, onOpen }) {
  const [all, setAll] = useState(false)
  const items = all ? ctx.attention : ctx.attention.slice(0, 3)
  const rest = ctx.attention.length - 3
  const urgent = items.some(i => i.urgency >= 60)
  // On a phone the list folds behind its heading (open by itself when
  // something's urgent); on a bigger screen it's always open
  const [open, setOpen] = useState(urgent)
  return (
    <Card className={`gl-attention${urgent ? ' is-urgent' : ''}${open ? ' is-open' : ''}`}
      label={<button type="button" className="gl-attn-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        Needs Attention{ctx.attention.length > 0 && <span className="gl-count">{ctx.attention.length}</span>}
      </button>}>
      {items.length === 0 ? (
        <div className="gl-caught-up"><Icon name="check" size="1em" /> All caught up</div>
      ) : (
        <div className="gl-attn-list">
          {items.map(a => (
            <div key={a.id} className={`gl-attn glance-tappable${a.urgency >= 75 ? ' is-high' : ''}${a.soft ? ' is-soft' : ''}`} {...tapProps(() => follow(a, onOpen))}>
              <Icon name={a.icon} size="1.05em" className="gl-attn-icon" />
              <span className="gl-attn-body">
                <span className="gl-attn-text">{a.text}</span>
                {a.sub && <span className="gl-attn-sub">{a.sub}</span>}
              </span>
              <Icon name="chevron" size="1em" className="gl-chev" />
            </div>
          ))}
          {rest > 0 && (
            <button type="button" className="gl-attn-more" aria-expanded={all} onClick={() => setAll(a => !a)}>
              {all ? 'Show fewer' : `Show ${rest} more`}
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

// ── Coming Up ─────────────────────────────────────────────────────────
// The significant things ahead — tournaments, concerts, birthdays, trips,
// appointments, planned outings, holidays. Practices and other routine
// things stay in the week strip.
const KIND_ICON = { tournament: 'medal', birthday: 'gift', trip: 'car', performance: 'megaphone', appointment: 'clock', outing: 'mountain', plan: 'mountain', celebration: 'party', family: 'heart', holiday: 'calendar' }

export function ComingUpCard({ ctx, onOpen }) {
  const items = ctx.comingUp.slice(0, 8)
  return (
    <Card className="gl-coming" label="Coming Up" icon="calendar">
      {items.length === 0 ? (
        <div className="gl-muted">Nothing big on the calendar</div>
      ) : (
        <FitList className="gl-coming-list" title="Coming Up">
          {items.map((c, i) => (
            <div key={i} className={`gl-coming-row glance-tappable is-${c.kind}`} {...tapProps(() => follow(c, onOpen))}>
              <Icon name={KIND_ICON[c.kind] || 'calendar'} size="1em" className="gl-coming-icon" />
              <span className="gl-coming-title"><Who name={c.person} />{c.title}</span>
              <span className="gl-coming-when">{countdownWhen(c.date, c.time).slice(0, 2).join(' · ')}</span>
            </div>
          ))}
        </FitList>
      )}
    </Card>
  )
}
