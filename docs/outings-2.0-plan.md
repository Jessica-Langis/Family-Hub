# Outings 2.0 — Phase 0: architecture review and plan

Status: Phases 0–3 done. The Apps Script changes are collected in the local `chores_gas_script.gs`; the whole file gets pasted once at the end of the project (13 new columns and the `toggle_member` action). Until then everything works, but the new fields don't save.
Spec: "Home Base — Outings 2.0" (sections 1–17).

---

## 1. What exists today

### Files
| File | Role |
|---|---|
| `src/pages/Outings/Outings.jsx` (348 lines) | The whole page: `SundayPlanner`, `SundayRow`, `PlanForm`, `AdventuresPanel`, `AdventureForm`. Calendar → Sundays derivation lives inline in the page component. |
| `src/pages/Outings/Outings.css` | Two equal columns, `FitList` rows, no scroll. |
| `src/utils/adventures.js` | `ADVENTURE_KINDS`, `SEASONS`, `MAX_DRIVE_MIN` (90), `seasonOf`, `inSeason`, `isBeen`, `ADVENTURE_STARTERS` (13 Chelan County places), `suggestFor` (one rotating suggestion per open Sunday). |
| `chores_gas_script.gs` → `HUB_TABLES.adventures`, `HUB_TABLES.sunday_plans` | Sheet schema. Generic hub read/write (`hubRead`, `hubWrite`). |
| `src/api/mockBackend.js` | 9 starter adventures, 1 past Sunday plan. |

### Sheet schemas (current)
**Adventures** (`adventures`, no key; client identity = `name`)

| Field | Column | Values in use |
|---|---|---|
| name | Name | free text, unique in practice |
| kind | Type | Hike, Paddle, Picnic, Snow, Indoors, Town (or blank) |
| drive | Drive (min) | digits or blank (starters ship blank) |
| seasons | Best Season | comma list of Spring/Summer/Fall/Winter; blank = any |
| been | Been There | "Yes" or blank |
| notes | Notes | free text |
| addedBy | Added By | Tori / Nova / Mom / Dad / blank |
| place | Map Search | address/trailhead for directions links |

**SundayPlans** (`sunday_plans`, key = `date`)

| Field | Column | Notes |
|---|---|---|
| date | Date | yyyy-MM-dd. One plan per date (upsert by date). |
| plan | Plan | free text; usually an adventure name, but not linked by id |
| note | Note | in the schema, not used by the UI |

Nothing in the schema says "Sunday" except the sheet name; any date already works.

### How the GAS hub tables behave (matters for migration)
- Reads return only the configured fields. **Columns the app doesn't know about are left alone.**
- Writes set only the fields sent. **Missing columns are added to the header on first write** (`hubColumns(…, grow)`).
- Update/delete send the row number plus `expect` (identity fields). If rows shifted, the row is found by identity instead.
- All writes run under `LockService`.

→ New fields are **additive columns**. Old rows keep blank cells = "unknown". No data rewrite is needed.

### Downstream consumers (must keep working)
| Consumer | What it reads | Where |
|---|---|---|
| At a Glance: Today focus | `plans[today]` → "Today's adventure: X" | `family/context.js:472` |
| At a Glance: Needs Attention | Thu–Sat, next Sunday open & unplanned → soft "Sunday has no plan yet" (urgency 22) | `context.js:421` |
| At a Glance: Quick Actions | "Plan Sunday" (score 72) → intent `plan-sunday` | `Glance/QuickActions.jsx:15` |
| At a Glance: opportunities | "Sunday looks open", "This weekend looks wide open", "Sunny Tue — consider an outing" → Outings tab | `context.js:333–358` |
| At a Glance: Week strip / day detail | "Open — adventure?", "Looks open — plan an adventure" → `plan-sunday` | `WeekStrip.jsx:58`, `glanceShared.jsx:115` |
| Coming Up | plans in the next 30 days, kind `plan` ("Sunday plan" label, mountain icon) | `context.js:438`, `SideCards.jsx:40` |
| Screensaver rotating line | "A good afternoon for an adventure" (Sunday, before 4, open) | `context.js:525` |
| Scene mood | past plans in last 30 days weight `outings` (bike/sled, kayak on truck) | `useFamilyScene.js:72`, `paint.js:308,322` |
| Scene hotspot | truck → Outings when no tournament | `TopBar.jsx:31` |
| Intents | `outings: plan-sunday` | `utils/intents.js:13` |
| Family data | loads `plans` and `adventures` (adventures loaded but not yet used) | `useFamilyData.js:34–35` |
| Polls | kind "Outing" exists in `POLL_KINDS`; `PollForm` takes `initial` options | `Glance/Bulletin.jsx:217–220` |

### Reusable pieces
- **Calendar reading:** `flattenEvents` (has `time`, `endTime`, `kind`, `routine`, `major`), `isOver`, `collectTournaments`, `getNextUSHolidays`. Opportunity detection should build on these, not re-parse the calendar.
- **Weather:** `useWeather()` → 7 days of NWS forecast with dates. `sky.js` has NOAA sunrise/sunset from home lat/lon (daylight).
- **Voting:** `PollForm` (`initial` options), `parseVotes`/`encodeVotes`, the `fh_voter` "who are you" memory per device. Reuse it for "I'm interested" and "Start a vote".
- **Roulette:** `RecipeRoulette.jsx` reel (strip of names, 3.2 s spin, toggles remembered per device). Factor the reel out into a shared component; Recipes and Outings each supply the pool and actions.
- **Layout:** `Panel`, `FitList`/`useAutoFit` (no-scroll text fitting), `Chips`, `Modal`/`Field`, `PersonTag` (family colors), `EmptyState`, `Icon`, `directionsUrl`.
- **Intents:** `useIntent` / `goTo` for deep links into the tab.

---

## 2. Architectural concerns found

1. **Two different definitions of an "open Sunday".**
   - The Outings page counts a Sunday as open when it has no wrestling.
   - `context.js` counts it as open when it has no non-routine event and no plan.
   - So At a Glance can say "Sunday is wide open" while Outings shows it as taken, or the other way round.
   - **Fix:** one shared free-time module (`family/freeTime.js`), used by both.
2. **Plans aren't linked to adventures.**
   - `plan` is free text, matched to an adventure by name in `suggestFor`.
   - Renaming an adventure orphans its plans.
   - **Fix:** keep `plan` as the display text (so every consumer above keeps working) and add an optional `adventure` field that holds the adventure's name at plan time. Match by that field, and fall back to the text.
3. **Stale-save risk for per-person lists.**
   - "Interested: Tori;Nova" in one cell means read-modify-write on the client.
   - If two devices toggle at once, the last save wins and silently drops a name.
   - Poll votes already have this problem (pre-existing).
   - **Fix:** a GAS `toggle_member` action that adds or removes one name inside the script lock. It's small, and once it exists votes can use it too.
4. **Calendar as the source of truth vs. plans in a sheet.**
   - Plans live in SundayPlans, not on the Google Calendar.
   - Writing calendar events from "Plan it" would show the outing twice in Coming Up (calendar event + sheet plan) unless deduplicated.
   - **Recommendation:** keep the sheet as the plan store for Phases 1–3. The calendar stays the source of truth for *busy* time. See open question Q1.
5. **Drive time is mostly unknown.**
   - Starters ship blank, so most "fits in 2 hours" checks can't be confirmed.
   - The spec says unknown ≠ fits.
   - Phase 3 eligibility will mark these "drive time unknown" instead of excluding them. Phase 4 can fill drive times once per place server-side (GAS, cached in the Drive column, marked as estimated).
6. **Multi-day timed events.**
   - GAS repeats the same start/end clock times on every day of a multi-day timed event.
   - Free-time detection should treat the middle days of such an event as fully busy.
7. **The weather horizon is 7 days.**
   - Opportunities further out show "no forecast yet", never invented weather.
8. **Kiosk space.**
   - At 1366×768, after the top bar and bottom nav, about 560 px of height is left for the opportunity strip, the board (4 cards) and the side column.
   - **Proposal:** Upcoming Adventures and Who's Choosing go inside the bucket-list column as compact rows, not as their own row.
   - Cards show at most 6 lines; detail opens in a modal.
9. **Scope creep in the schema.**
   - The spec lists ~15 possible attributes.
   - Add a column only when a phase actually reads it (see section 3); no speculative fields.

---

## 3. Migration approach (backwards compatible)

**Rules**
- Never rename or remove an existing column or sheet. (`SundayPlans` keeps its name; the UI just stops saying "Sunday".)
- New columns are optional. A blank cell means unknown, and the app shows it as unknown.
- Old `Type` values map to new categories in code (`categoryOf(a)`). Nothing is rewritten in the sheet. A new `Category` column wins when filled.
- `plan-sunday` intent stays as an alias for "plan the next open day, Sunday first".
- Context.js's `plans` map (date → text) and the `plan` Coming Up kind stay. The label changes from "Sunday plan" to "Outing".

**Old Type → new category**

| Type | Category |
|---|---|
| Hike | Get Outside |
| Paddle | Get on the Water |
| Picnic | Get Outside |
| Snow | Winter Adventures |
| Indoors | Play Together |
| Town | Explore Somewhere |
| blank | Something Different (shown without a category badge) |

**New columns, by the phase that needs them** (each is a GAS handoff: a `HUB_TABLES` field list edit)

| Phase | Sheet | Column (field) | Meaning |
|---|---|---|---|
| 1 | SundayPlans | Adventure (`adventure`) | adventure name the plan came from (link) |
| 1 | SundayPlans | Time (`time`) | optional start time, e.g. "4:30 PM" |
| 1 | Adventures | Category (`category`) | one of the 9 spec categories |
| 1 | Adventures | Description (`about`) | one-line description for the card |
| 2 | Adventures | Interested (`interested`) | names, `;`-separated, written via `toggle_member` |
| 2 | Adventures | Saved (`saved`) | "Yes" = on the bucket list |
| 2 | Adventures | Not For Us (`skip`) | "Yes" = hidden from discovery (still listed under All) |
| 2 | Adventures | Added (`added`) | date added, for "Recently added" (blank on old rows = not recent) |
| 3 | Adventures | Time Needed (`minutes`) | on-site minutes (drive is separate) |
| 3 | Adventures | Cost (`cost`) | Free / $ / $$ / $$$ |
| 3 | Adventures | Effort (`effort`) | Easy / Moderate / Hard |
| 3 | Adventures | Dogs (`dogs`) | Yes / No / blank |
| 3 | Adventures | Hours (`hours`) | free text, e.g. "Sat–Sun 10–4" |
| 4 | Adventures | Source, Source Link, Checked | Ours / Local / Found, URL, last verified date |

**Kept as derived values, not stored**
- Commitment level: from minutes + 2 × drive.
- Planned: there's a future plan whose `adventure` matches.
- "Let's do it again": been = Yes plus interested.
- Last been: the most recent past plan for that adventure, falling back to the Been flag.
- "Not today": per device, stored in localStorage with today's date. It resets tomorrow and isn't shared, so it never creates data to maintain.
- Who's Choosing: rotates by count of past plans (Mom → Dad → Tori → Nova). It's computed, so there's nothing to keep in sync. An optional skip moves to the next person.

---

## 4. Opportunity detection rules (built in Phase 1)

These go in `family/freeTime.js`, shared with At a Glance. All thresholds sit in one config object.

**Busy time** (decided: practices and other routine events count too)
- A **busy block** is every timed event, routine or not, plus a 30 min buffer on each side for getting there and back.
- An all-day tournament, trip, outing, family day or celebration blocks the whole day. Other all-day events (birthdays, garbage day, "spirit day") don't.
- A day with an outing already planned isn't offered.

**Recreational hours**
- Weekends and holidays: 9:00 AM to 8:00 PM.
- Weekdays: 4:00 PM to 8:00 PM (after school and work).
- Detected school breaks count as weekend days. These come from all-day events matching `break|no school|spring break|winter break|teacher (work|in-service)`.

**Windows**
- A **window** is a free stretch of 90 minutes or more inside recreational hours. Anything shorter isn't an opportunity.
- Daylight (Phase 3): windows will note how much daylight is left (from `sky.js`). They aren't cut at sunset, because cafés and bowling still fit.

**Which windows show**
Pick the first of each kind, dedupe by day, and show at most 4:
1. **Right now**, if a window is open and 90 minutes or more remain.
2. **Later today**.
3. **Next free evening**.
4. **This Saturday / This Sunday**.
5. **Next holiday or break**.
6. **Next open day**: the first whole free weekend or holiday day after these.

A "More dates" chip opens a date picker for any day in the 91-day calendar window.

**What each opportunity shows**
- Label, date and time window, hours free.
- Forecast high and condition when within 7 days; otherwise "forecast closer to the day".
- No urgency styling, no counts of "unplanned" days. Needs Attention's "Sunday has no plan yet" is removed (decided, Q3).
- At a Glance's "Sunday is open" now uses the same rules: open = 6 hours or more free in one stretch, nothing planned.

---

## 5. Implementation checklist

Legend: ✅ done · 🔶 current · ⬜ to do · ⏸ deferred

### Phase 0 — Architecture and data review
- ✅ Inspect Outings implementation
- ✅ Reusable components, utilities, shared rules identified
- ✅ Current schemas documented
- ✅ Downstream consumers listed
- ✅ Migration approach
- ✅ Phased checklist (this list)
- ✅ Answers to the open questions (section 6)

### Phase 1 — Discovery foundation (frontend; one small GAS handoff for 4 columns)
- ✅ `family/freeTime.js`: windows + opportunity picker; `context.js` `sundayOpen` and Outings both use it
- ✅ `utils/adventures.js`: 9 categories (Fluent 3D icons), `categoryOf` (old Type → category), season fit table, commitment level, `fitsWindow` (yes / no / unknown); 3 more starter places
- ✅ `pages/Outings/discover.js`: board curation. Ranks by season fit, places nobody's been first, and fit with the free time. Steady through the day; categories take turns; Shuffle pages through. Themes, plus a "why" line per place.
- ✅ New layout:
  - free-time strip: Anytime, up to 4 windows and More dates, with weather on each, plus Add an idea;
  - Discovery Board (~68%) with category chips;
  - side column with Coming up and Bucket list.
- ✅ Adventure card, plus a detail pop-up: drive (or "not set"), time there marked typical, commitment, best season, notes, been there, directions, edit
- ✅ Plan any date, with an optional time:
  - shows that day's free time, and warns before replacing a plan;
  - writes the `adventure` link;
  - the `plan-sunday` intent opens it for the next open day.
- ✅ Coming Up label "Outing"; "Sunday has no plan yet" removed; scene, week strip and quick action unchanged
- ✅ Kiosk 1366×768 with no scroll; portrait 800×1280; phone 390 px. Screenshots checked, no console errors.
- ✅ Mock data: all starters, 4 legacy rows (Type only), a future plan with a time
- ✅ Old SundayPlanner / AdventuresPanel / `suggestFor` / `ADVENTURE_KINDS` / `MAX_DRIVE_MIN` removed
- 🔶 Apps Script paste: Adventures `Category`, `Description`; SundayPlans `Time`, `Adventure`
- ✅ Who's Choosing done in Phase 2

### Phase 2 — Family participation
- ✅ GAS `toggle_member` action: adds or removes one name in a list cell inside the script lock, with an explicit on/off so a double tap can't flip it back. `useHubTable.toggleMember` updates the screen right away. (Poll votes can move to it later; they still overwrite the whole cell.)
- ✅ Interest: four initials on each card and in the details, in family colors. Tapping your own initial is the "who". No picker, so one tap on the kiosk.
- ✅ Saved / Not for us / interest kept separate:
  - `saved` is Yes / No / blank. Rows from before (no Added date) count as saved; starter ideas don't.
  - `skip` = Not for us. It's hidden from suggestions but stays under All places, and can be brought back.
- ✅ Bucket list groups (`bucketGroups`): Everyone's in, Most wanted, Just added, Never tried, Let's do it again. Each place sits in its first group only. All places opens every place, sorted into Bucket list / Ideas / Been there / Not for us.
- ✅ Add an idea: saved, with today's Added date
- ✅ Not today: on this screen only, until midnight
- ✅ Vote: `PollForm` prefilled with the board's places (kind Outing). It shows on the Bulletin Board.
- ✅ Who picks next: takes turns by the number of past outings. Pass is per screen and resets after the next outing. Tap the name to see that person's picks.
- ✅ `components/SpinReel` pulled out of Recipe Roulette (always animates). Surprise us has three modes: Anything goes (fits the picked time), Let's go now (fits the window open now or later today), Something new (nobody's been).
- ✅ Ranking: +0.6 per interested person. Themes "Everyone's interested" and "Family favorite". The why line names who wants to go.
- ✅ Checked at kiosk, portrait and phone sizes with no console errors; Recipe Roulette still spins
- 🔶 Apps Script paste: Adventures `Interested`, `Saved`, `Not For Us`, `Added`, plus the `toggle_member` action

### Phase 3 — Contextual intelligence
- ✅ `utils/outingRanking.js`: one module, two steps.
  - **Eligibility** (`assess`), each "no" with its reason:
    - the round trip plus time there fits the window;
    - opening hours that day (from free text such as "Wed–Sun 10–4", "Daily 9am-5pm", "Mon-Fri 7-3, Sat 8-2", "Closed Tue");
    - daylight for outdoor, water, snow and scenic places (sunrise/sunset from `sky.js`);
    - weather: thunder, too cold for water, too warm for snow;
    - season: out of the family's season and a poor season for that kind of outing;
    - the cost / effort / dogs filters.
  - **Unknowns never pass as known.** No drive time, no forecast, no hours, or unreadable hours stay eligible but carry a note ("drive time not set", "hours not set", "check the hours"). A filter leaves off places missing that detail.
  - **Ranking:** the spec's weights in `RANKING.weights`; every threshold sits in the `RANKING` config.
    - Weather is scored by the category's `sky` type (outdoor, water, snow, drive, mixed, indoor), so rain lifts indoor picks.
    - Variety counts outings in the last 60 days, using the plan's place link.
  - **Reasons:** each factor that scores well adds one; the two strongest by weighted contribution become the "why" line.
- ✅ `discover.js` assembles the board from `assess`:
  - categories take turns;
  - each theme at most twice: Everyone's interested, Family favorite, Perfect conditions, Let's just go, Something new, Something different, Cheap thrills, Rainy-day pick, Seasonal find, Never been, Rediscover. Hidden Gem needs data the sheet doesn't have yet (possible with Phase 4 sources);
  - the empty state counts what was left out and why;
  - Surprise us spins only from eligible places.
- ✅ Stable board: it changes only when an input changes (day, window, forecast, calendar, interest, season, places, been-there) or with Shuffle. A tiny per-day tiebreak keeps equal scores steady.
- ✅ New optional fields: Time Needed (min), Cost (Free/$/$$/$$$), Effort (Easy/Moderate/Hard), Dogs, Hours. They're under "More details" in the place form and shown on the card, in the details, and in a "For Sunday: …" check line in the details.
- ✅ Filters (remembered per screen): Free only / $ or less / $$ or less, Easy only / Up to moderate, Dogs welcome. Shown as removable chips.
- ✅ Checked by clicking through: Anytime, Later today, Sunday, Wed evening, filters, the add form on a phone. No console errors.
- 🔶 Apps Script columns (in the local file, pasted at the end): Time Needed (min), Cost, Effort, Dogs, Hours

### Phase 4 — External discovery
- ⬜ Source evaluation (cost, limits, terms) — see Q4
- ⬜ GAS fetch with key in Script Properties; cache sheet; dedupe by normalized name + place
- ⬜ Drive-time fill for blank places (estimated, labeled)
- ⬜ "New find" badge; source + freshness; never auto-saved to the bucket list
- ⬜ Outings works fully with the source down

### Phase 5 — ⏸ Deferred
- ⏸ Worth combining / nearby pairs · ⏸ Expanded history · ⏸ Photos and memories

---

## 6. Decisions (answered 2026-12-03)

- **Q1:** plans stay in the sheet only.
- **Q2:** the hours as proposed. Calendar events like practices count as busy.
- **Q3:** the "Sunday has no plan yet" reminder is dropped.
- **Q4:** no billing. External discovery uses free sources only.
- **Q5:** drive times are measured from the weather lat/lon as home.

The original questions:

- **Q1. Calendar events for plans.** Keep plans in the sheet only (current, recommended), or also create a Google Calendar event when something is planned?
- **Q2. Recreational hours.** Are weekday evenings from 4:00 PM, weekends 9:00 AM–8:00 PM, and a 90-minute minimum right for your family?
- **Q3. The "Sunday has no plan yet" nudge.** The spec says open time should never read as a to-do. Keep the soft Thu–Sat nudge, turn it into a positive opportunity line ("Sunday's open — 3 ideas ready"), or drop it?
- **Q4. External discovery budget.** Free-only sources, or is a small paid API acceptable for better data? Google Places / Distance Matrix have a monthly free credit; this needs a Cloud billing account.
- **Q5. Home location for drive times.** Use the existing weather lat/lon as "home"? It's already in the config.
