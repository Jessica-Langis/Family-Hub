# Current status

The full plan, findings and acceptance criteria live in the "Home Base Phase 0: technical stabilization review" doc. This file is the short handoff.

## Mobile experience refinement (branch `mobile-refinement`)

Built and locally tested on 26 Dec 2026 with invented data. Not pushed, merged or published; awaiting owner review. No script or backend change.
Phones (640px wide and under, never the wall display) get their own layout: `src/styles/phone.css`, `src/hooks/useCompact.js`, `PhoneHeader`, and Back handling in `src/utils/appHistory.js`.
Not yet checked: a physical phone (on-screen keyboard, installed app, Back gesture), the real kiosk, real sign-in, a screen reader. A phone turned sideways still uses the wider layout.

## Usability redesign (December 2026)

| Phase | State |
| --- | --- |
| 0 Repository reconciliation | Complete |
| 1 Dashboard clarity | Deployed (`3dd06f3`, 24 Dec 2026) |
| 2 Navigation: Today, Week, Lists, Family, one Add button, Settings | Deployed (`6f4c5ab`, 24 Dec 2026); not yet checked on the real kiosk, a physical phone, with real sign-in or with a screen reader |
| 2.5 Privacy audit and remediation | Deployed (`0e544a3`, 25 Dec 2026) |
| 3 Device-specific refinement: wall display, phone, Today | Deployed (`0e544a3`, 25 Dec 2026) |
| 4 Personalization and defaults | Deployed (`e7433f7`), followed by four usability fixes (`8f57ba7`) |
| 5 Simplification and Undo | Published 25 Dec 2026; no script update; not yet checked on the real kiosk, a physical phone or the real sheet |
| 6 Final usability and accessibility review | Not started |

Roadmap from here: try phase 5 on the real devices, then phase 6.

### Phase 4: what changed
| Task | Before | Now |
| --- | --- | --- |
| Add a calendar event | Leave the app for Google Calendar | Add → Event (title, who, date, optional times) |
| Add something on a particular day | Retype or pick the date | Day details → "Add to this day", or step the week, then Add |
| To-do or event on your own device | Pick yourself each time | Already picked from Settings "Used by"; one tap clears it |
| Note or vote | Last person who used this screen | This device's person first |
| Buy something again | Type it | Suggested from earlier shopping items |
| Repeat an event | Retype title, time, person | Suggested from the calendar; time and person fill in |
| Wishlist idea | Find your list, press add | Opens your own list's add box |
| Spot your own events | Read every row | Marked in Week and Day details; everyone's still shown |

No new screens, settings or permanent controls. A shared device preselects nobody. Past days are not carried into Add.

The script with `calendar_event` is installed. Adding an event also needs the account that runs the script to have "Make changes to events" on the family calendar; not confirmed.

### Phase 5: what changed
- Phones: shorter Week (lower cards fold), tournaments show only what is missing, fewer buttons on Week, Outings and Watch, screen tabs stay at the top while scrolling.
- Today: "Details · 7" is now "N more", counting only what Today is not already showing.
- Outing kinds are under Filters; category and filter rows scroll sideways with arrows.
- Removing something offers Undo for 8 seconds; the delete is sent only after that.

### Household profile (Phase 2.5)
Names, the bin night, the packing list, outing ideas and home's location are no longer in the code. The signed-in app reads them from the script (`?type=household`), which takes them from the spreadsheet's `Household` tab, and reads people from the wishlist tabs when that tab is missing. `npm run check:private` also checks a private word list (`.private-terms`, or the `PRIVATE_TERMS` secret) and, with `--dist`, the built site. Publishing needs the script redeployed and the household seeded first; the steps and the audit findings, including older exposure in Git history, are kept in the private folder.

### Local stashes
Two GitHub Desktop stashes remain (11 and 15 Dec): test output and design reference files. Neither is part of the app; both are tagged under `backup/`. Left as they are.

### Phase 3: what changed
- **Today**: up to three rows of what matters now (attention items, due and overdue tasks with a tick box, an open vote, a pinned or new note), most pressing first; nothing on a quiet day. The rest is in Details, which shows the attention count.
- **Settings, This device**: "This screen is" (Automatic, Wall display, Personal; automatic treats a large touch screen as the wall) and "Used by". A person's screen shows their own and unclaimed tasks and votes they haven't cast, and Lists opens filtered to them. Kept on the device only.
- **Wall display**: type scales with screen height, four days in place of seven, larger screensaver text. The picture keeps at least half of the screen (more on a personal screen, at least 60%).
- **Phone**: dinner and Details share a line.
- **Bundle**: one JavaScript file, about 570 kB (189 kB compressed), over Vite's 500 kB warning. All screens are imported up front, plus React and the drawn scene. Left as is: splitting it would change how updates and offline use behave.
- **Tests (24 Dec 2026, this machine)**: unit 242 passed. Browser: 121 passed, 16 skipped for screen size, 1 failed under parallel load and passed alone. `npm run check:private` clean, source and built site.

Phase 2 decisions: Family is limited to four screens, all between people. Settings opens from the gear and is not a place. Add reuses each screen's existing save. No backend or stored-data change. Today was not redesigned.

Known gaps: reading distance has been sized by proportion but not judged in the room; Add does not create calendar events or preselect a person or a viewed date; opening wishlists, the recipe library, adding a wishlist item and planning an outing each take one tap more than before.

## Phase 0 — technical stabilization

| Phase | State |
| --- | --- |
| 0.1 Privacy and security | In production, accepted |
| 0.2 Tests and deploy safeguards | In production, accepted |
| 0.3 Record IDs, locking, pending rows | In production, accepted |
| 0.4 Error recovery and honest freshness | In production, accepted (11 Dec 2026) |
| 0.5 Request consolidation and sync | In production, accepted (11 Dec 2026) |
| 0.6 Safe automatic kiosk updates | Built and locally tested on branch `phase-0.6` (12 Dec 2026); not committed, merged or deployed |
| 0.7, rest of 0.8 | Deferred by the owner (see Backlog). Technical stabilization stops after 0.6; work moves back to features |

## Next generation: the living world (13 Dec 2026)

State: built and locally tested on branch `revamp-living-world` (from the merged Almanac, so it includes Phase 0.1–0.6); not committed, merged or deployed. No new dependencies. Data changes are additive only: two new hub tables (`Inbox`, `Reference`), created by the existing script on first save. The script changed only by those two entries in `HUB_TABLES` (deploy it before the Inbox or Reference can save; the app shows the usual "couldn't save" bar until then). Master blueprint: the owner's 12 Dec 2026 document (not stored in the repo). Full description of the behavior is in `docs/home-base-overview.md`, section "The living world revamp".

### What it is
- **Environment** (`src/scene/environment.js`): one shared state (season, light from the sun, weather from the forecast, family occasion, optional Appearance override: auto/day/night) that sets both the interface palette (eight hand-picked day/night x season palettes, every text/accent pair checked at 4.5:1 in `environment.test.js`) and the world's colors. The Almanac theme, parchment and artwork are gone.
- **Living world** (`src/scene/world/`): a layered inline-SVG isometric neighborhood drawn from vector shapes, in three views of one drawing (neighborhood, property, porch) with slow crossfades. Property layout is one file (`property.js`). Belongings are a registry (`props.jsx`); `director.js` (pure, tested) turns the family's day into one dominant activity, smaller secondary ones, and where each object sits. Wrestling gear goes porch → by the truck → gone as the planned departure passes (the plan, not a claim about anyone's location).
- **At a Glance**: scene-first; clock and weather upper right; briefing, tonight's dinner (or "Pick dinner"), today's events by name, attention count, grocery quick-add and a seven-day outlook (busy / important / preparation, which are different) along the bottom; a Planning sheet for preparation timelines, the day, the week and the Bulletin. Phone: small scene over a scrolling column, no date.
- **Screensaver**: the same world nearer, view changes every 8 minutes, big clock and weather, only the quiet bottom line. Clouds and traffic start from the wall clock, so it continues the scene rather than restarting it.
- **Household intelligence** (`src/family/intelligence.js`): week outlook, preparation timelines worked back from tournaments/trips/birthdays, Sunday digest, recommendations, briefing line, manual priority day (device-local). Built on `deriveContext`.
- **Garbage and recycling night** (`src/family/collection.js`): a weekly night with recycling every other week, computed from the date (the schedule is now part of the household profile). Shown in Needs Attention (Tuesday "out tonight", Wednesday "collection today"), the screensaver (Tuesday from 5 PM through Wednesday) and the Sunday digest; the scene's green garbage bin (plus the blue recycling bin on recycling weeks) stays out Tuesday 5 PM to Thursday 5 AM. Replaces a calendar garbage reminder for the same night.
  - **Scene placement** — Neighborhood, Property and Porch share the same curb slot just left of the front walk on At a Glance and the screensaver. The garage slot stays available for gear. Each camera frames the whole scene to keep the curb clear of the schedule while the bins are out.
  - To check locally, use `?now=2026-12-16T10:00:00&perspective=porch` for garbage only or change the date to `2026-12-23` for both bins. Repeat with `property` and `neighborhood`, then append `&saver=1` for the screensaver.
- **And Stuff**: five workspaces with a compact bar: Inbox, Household (Responsibilities / Projects / Maintenance / Someday and room filters, all read from existing tasks), Shopping (unchanged; "from recipes" now reachable from a recipe), Reference (searchable household memory), Unwind.
- **Inbox** (`pages/Unwind/inboxRules.js`, `Inbox.jsx`): paste text, a link, or a text file; plain rules find dates, times, place, fee, bring-lists, shopping lists, model numbers; each proposal is marked New / Already have / Differs; you tick what to file; the original is archived with where it went.
- **Recipes**: curated landing (recently cooked, favorites, quick, try something new), cooking mode, ½×–3× portions, named timers from step text, Add to Shopping. **Outings**: Let's Go / Explore / On the Horizon / Our Adventures over the existing board. **Wishlists**: occasions strip (birthdays, holidays) with idea counts. **Wrestling**: "Getting ready" prep strip per tournament and a path from announcements to the Inbox.

### Preserved
All six tabs and their data, sign-in, saving and sync (0.1–0.6), Apps Script, calendar reading, the Bulletin, quick-action intents (`goTo`), shortcuts, freshness notes, safe-reload, offline mock. The old painted scene (`paint.js`) was already gone with the Almanac.

### Limits (stated honestly)
- **No document or photo reading.** PDFs and images can't be read without OCR or a paid service, both ruled out. The Inbox keeps their name and asks for pasted text or a link. Pasted text and text files (.txt .ics .csv .eml .md .html) are read by rules on the device.
- **The calendar is never edited.** A tournament that isn't on the calendar gets a button that opens Google Calendar prefilled; saving there is the approval. Differences from the calendar are flagged, not changed.
- **Provisional property.** The house, garage, porch, street and trees are a generic Central Washington lot. Replace by editing `src/scene/world/property.js` (see overview doc); no property photos were available.
- **Household room and priority** are read from task text, not stored (no new Chores columns). Priority = what is overdue or due soon.
- **Kiosk performance is not measured.** Motion is CSS transforms at roughly 10 steps a second, at most 75 canvas specks, no new library. Only desktop-browser numbers exist; test on the kiosk. `?motion=reduced` (or `localStorage hb-motion=reduced`) stills everything.
- **Not built**: multi-dish cooking timeline, Adventure Radius, a delegation view, per-person gift hiding, longer-term (beyond 60 days) awareness beyond Coming Up.

### Tests (13 Dec 2026, this machine)
Unit 224 passed; browser 83 passed, 15 skipped for screen size (`npx playwright test`); `npm run check:private` clean; `npm run build` passes. New tests cover the environment palettes (contrast), the director, household intelligence, Inbox parsing, Reference search, household lenses and cooking helpers, plus browser tests for the world, views, planning sheet, Inbox, Reference, Recipes, Outings, Wishlists and Wrestling. Not tested: the real kiosk, the real Apps Script with the two new tables, the real weather service.

### Deploying the two new tables (owner)
1. Back up the spreadsheet and note the live Apps Script version.
2. Open the Apps Script project, replace the whole of `chores_gas_script.gs` with the file on this branch (the only change is two entries in `HUB_TABLES`, plus comments), save.
3. Deploy, Manage deployments, edit the existing deployment, New version, Deploy. Keep the same web app URL.
4. Nothing to create by hand: the `Inbox` and `Reference` tabs are made, with headers and a Row ID column, the first time something is saved.
5. Rollback: redeploy the previous script version. The revamp app only needs the new script for the Inbox and Reference; every other tab works against the old one.

### Preview
`npm run dev`, then any of: `?saver=1` (screensaver), `?perspective=neighborhood|property|porch`, `?activity=wrestling|wrestling-vehicle|birthday|travel|camping|holiday|halloween|movie|project|relax`, `?season=`, `?hour=17.5`, `?weather=snow|rain|cloudy|clear|fog|windy`, `?now=2026-12-13T10:30`, `?appearance=night`, `?motion=reduced`.

### Review first
At a Glance at the kiosk's real size and distance; the three views and the porch objects; day and night palettes on every tab (contrast in real light); Inbox with a real announcement; whether the world's scale and detail feel like your home; phone layout.

## 0.4: what changed

- **Saves** (`src/api/saving.js`): `postForm()` throws a `SaveError` with a `code` when the sheet refuses a save or nothing gets through. `reportSaveFailure()` shows the shared bar (`components/SaveFailed`), with Retry only for `server`/`network`. Forms show `saveMessage()` inline. Callers: `useHubTable`, Household, Wishlists, Bulletin, Recipes, dinner plan.
- **Script errors** (`chores_gas_script.gs`): every failure is `{ error, code }` (`auth`, `changed`, `conflict`, `invalid`, `server`); `doGet`/`doPost` catch crashes as `server`. Failed writes are never remembered by `requestOnce`, so retries are safe.
- **Legacy row-number fallbacks removed**: `rowForWrite`, `hubFindRow` and meal ideas need the record's ID or Meal ID; with none, they refuse with `changed`. The app sends IDs only.
- **Loads** (`getList`, `useLoader`, `useHubTable`, `useCalendarDays`, `useFamilyData`): `{error}` is a failure, never `[]`; last good data kept; out-of-order answers dropped; last-success time per source (the shared store caches it).
- **Freshness** (`src/utils/freshness.js`, `components/AsOf`): tiers are 30 min (calendar, dinner), 2 h (tasks, shopping, votes, Bulletin) and 24 h (recipes, wishlists, places, watch list). The "as of" note shows only past the tier.
- **Test backend**: `window.__mockFail = 'save' | 'load' | 'all' | 'offline'`.
- **Unit test setup** (CI fix): first CI run failed 2 of 128 tests: Vitest had been reading the local `.env` files, and GitHub has none, so `mock://` reached the real `fetch`. `vitest.config.js` now reads settings only from `src/test/env/.env.test` (test backend on), sets the home location to 0, and `src/test/setup.js` switches the network off. Production code is unchanged.

## Tests (11 Dec 2026, this machine)

- Unit: 130 passed (`npm run test:unit`), here and in a copy with no `.env` files after a fresh `npm ci` (no missing-setting warnings). The old config reproduces the CI failure in that copy.
- Browser: 24 passed (also in the no-`.env` copy), 4 kiosk-only tests skipped on the phone size (`npx playwright test --workers=1`). With 2 workers, 3 tests hit context teardown timeouts on this synced drive; all pass serially.
- `npm run check:private`: clean. `npm run build`: passes.
- Looked at: the save-failed bar (kiosk, phone), a form's inline message (phone), and the "as of" note and calendar status (kiosk). Not looked at: the "as of" note on a phone, or on the real kiosk.

## Deploying 0.4 (owner)

1. Back up the spreadsheet and note the live Apps Script version.
2. Paste the whole `chores_gas_script.gs`, then Deploy → Manage deployments → New version.
3. Merge the app through a pull request (CI runs the tests first).
4. Either order works: the new app sends IDs the 0.3 script already accepts, and the live 0.3 app sends IDs alongside row numbers.
5. Rollback: redeploy the previous script version and revert the app.

## Live script check (11 Dec 2026)

The 0.4 script is deployed. Calls to the live web app without signing in:

- Read with no or a bad session: `{"error":"unauthorized","authRequired":true,"code":"auth"}`. The `code` field only exists in 0.4, so this is the new script.
- Write with no or a bad session: same answer, nothing written.
- `verify_token` with a bad token: `{"authorized":false,"error":"CLIENT_ID script property not set …","code":"invalid"}`.

That last answer meant the `CLIENT_ID` Script Property was empty, so sign-in was refused. It has since been fixed (set `CLIENT_ID` to the app's `VITE_GOOGLE_CLIENT_ID`; no redeploy needed). The owner then signed in and confirmed on the live app that chores can be added and removed and the change syncs across devices.

Not yet checked: editing and toggling by record ID from two devices at once, the `changed`, `conflict` and `server` codes, a retried add with the same `rid`, and the other tabs (wishlists, Bulletin, recipes, hub tables). There is no written smoke test; these are the remaining checks.

## 0.5: what changed

- **Reads by POST** (`chores_gas_script.gs`, `src/api/scripts.js`): every read now goes as `action=read` with the session token in the body, so the token is no longer in any URL or in the script's logs. GET reads still work for apps from before this phase; they go in 0.8.
- **Bundled read**: `type=bundle` with `reads` (a JSON list, up to 30) answers them all in one script run and one session check, as `{ results: [...], stamps }`. Each answer is what that read would say alone, including `{ error, code }`; one failing read never fails the others. `readData()` in `scripts.js` collects reads asked for within 25 ms into one request and merges identical ones; `getList` and the family data store use it. A bundle gets 45 s to answer; a single read keeps 20 s.
- **Refresh on return** (`src/api/useStaleRefresh.js`): opening a tab, the screen waking, or closing the screensaver reloads anything on screen older than 60 s (`useLoader`, `useHubTable`, `useCalendarDays`, the family store). Loads that happen together go out as one request. Saves still reload their table as before.
- **Change stamps**: each saved write records the time for its table in one Script Property (`chg`), returned with every bundle. Written, not polled. An empty bundle (`reads: []`) is the cheap "what changed?" check: one session check, one property read, no sheet reads.
- **Measured** (test backend, opening At a Glance): 21 requests before, 1 after (a bundle of 18 reads). Revisiting a tab sends none. Tab switches show the page in under 1 s (limit in the test), unchanged.
- **Tests (11 Dec 2026, this machine)**: unit 153 passed; browser 32 passed, 4 kiosk-only skipped on the phone size (`npx playwright test --workers=1`); `npm run check:private` clean; `npm run build` passes. New: script tests for POST reads, bundles and stamps; client tests for bundling; browser tests for the request count, instant tab switching, and a change from another device showing after a minute (also after the screensaver). Not tested against the real script.
- **Not done**: "one shared store for each table". Reads are shared (merged while waiting), but each screen still keeps its own copy of its table. A true shared store means rewriting every tab's loading; I judged the saving too small for the risk. Say if you want it.

### Cross-device change detection (designed, off)

Polling would be: every minute, a screen on the kiosk sends the empty bundle, compares `stamps` with the last ones it saw, and reloads only tables that changed. Cost: one cheap script run a minute per open screen, about 1,440 a day for the kiosk alone. Not switched on; the open question is the owner's approval (F-2).

## Deploying 0.5 (owner)

**Order matters this time: the script first, then the app.** The new app sends reads the 0.4 script doesn't understand, and would show every screen as failed to load. The new script still answers the old app.

1. Back up the spreadsheet and note the live Apps Script version.
2. Paste the whole `chores_gas_script.gs`, then Deploy → Manage deployments → New version. Nothing in Script Properties changes (the `chg` stamps appear on first save).
3. Check the script alone: `?type=chores` without a session still answers `auth`; with the old app open, everything still loads.
4. Merge the app through a pull request (CI runs the tests first).
5. Check on the kiosk and a phone: open the app (Executions log shows one bundled read, not about 17), add a chore on the phone, open the kiosk's And Stuff tab after a minute and see it.
6. Rollback: redeploy the previous script version and revert the app (the old app works with either script).

**Still to measure on the real script:** a bundle runs its reads one after another, where the old app sent them in parallel. Time the first load after deploying. If it is slower than before, say so: the fix is to split the bundle in two.

## 0.6: what changed

A screen reloads itself to a newly deployed version, but only when nothing is being used. `utils/version.js` already noticed a newer `version.json` (every 30 minutes and on wake); `utils/safeReload.js` now acts on it. It reloads only when ALL of these hold:

- No save is pending: saves sent or waiting their turn are counted (`savesPending()` in `api/saving.js`; `useHubTable`'s queue counts too).
- Nothing is open: anything positioned over the page (`position: fixed`) counts, except `.saver`, `.bottom-nav` and `.out-toast`. So a form, dialog, picker, shop mode or the "Couldn't save" bar holds the update, and a new dialog added later is held by default. An open recipe says so itself (`useHoldReload`, it sits in the page, not over it). A focused text field also holds it.
- The screensaver is showing, or nothing has been touched for 5 minutes.

If any fails, it looks again every 30 seconds, so a deploy made during an open form or pending save goes through once both are done. An untouched kiosk updates within about 35 minutes of a deploy (up to 30 for the version check, plus 5 minutes' rest).

- **One reload per version**: after reloading for a version it won't reload for the same one again for 6 hours, so a stale cached copy can't cause a loop.
- **Phones too**: the same rules apply on a phone; an idle phone with nothing open updates itself.
- **A signed-out screen** (the sign-in page counts as "open") does not reload by itself.
- **Tests (12 Dec 2026, this machine)**: unit 161 passed; browser 42 passed, 6 kiosk-only skipped on the phone size (`npx playwright test --workers=1`); `npm run check:private` clean; `npm run build` passes. New: unit tests for the decision rules; browser tests that every tab left alone is quiet, an open dialog, a pending save, a failed save (Retry bar), an open recipe and a just-touched screen each hold the update, and an untouched or screensaver screen goes through, once. A smoke test on the production build confirmed a newly published `version.json` is noticed. Not tested: a real deploy on the real kiosk.
- **Fixed on the way**: the browser test "a new task can't be ticked until it has saved" had been failing about 3 runs in 10 on `main` (not caused by 0.6). It set its slow-connection delay while the page's own first reads were still going out, so they took the delay too. It now waits for them first; 10 of 10 pass.

## Deploying 0.6 (owner)

App only; the Apps Script doesn't change.

1. Merge the app through a pull request (CI runs the tests first). The kiosk is on the old app, which can't update itself, so reload it once by hand after the deploy.
2. To check it end to end, deploy any small change afterwards and leave the kiosk alone: it should reload within about 35 minutes. Open a form or start a save just before, and it should wait until you're done.
3. Rollback: revert the app. A screen already on 0.6 would then reload into the reverted version by itself.

## Backlog (not part of Phase 0 any more)

- **Outstanding security cleanup**: tracked privately.
- **Automatic cross-device change detection**: designed under 0.5. The per-table change stamps are already written and returned with every bundled read; only the polling is missing.
- **Phase 0.7** (one shared vocabulary file for the app and the morning email, with a test that they match) and **non-essential 0.8** (removing the old no-ID endpoints and GET reads, after 30 days of logs).

## Open items

- The no-ID legacy endpoints (reminders, movies, books, whereami, family_reminders) still answer "ok" without checking. The app doesn't call them; they're removed in 0.8, after 30 days of logs.
- The save-failed bar holds one failure at a time: a second failure replaces the first's Retry. The table reload still shows what the sheet holds.
- The dinner plan still stores `recipeId` (a row number) beside `mealId`. It's never used to find a row.
