# Current status

The full plan, findings and acceptance criteria live in the "Home Base Phase 0: technical stabilization review" doc. This file is the short handoff.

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

## Visual redesign: the Family Almanac (12 Dec 2026)

State: built and locally tested on branch `almanac-redesign`; not committed, merged or deployed. No new dependencies, no Apps Script changes, no change to data, sign-in or any 0.1–0.6 behavior. The prototype package lives in `reference/` (git-ignored); its artwork is copied to `src/assets/almanac/`.

- **Theme, every tab** (`src/styles/tokens.css`): plum page and panels, cream text, amber and sage accents, parchment (`.paper`, and every dialog) for cards that read like a page. Tabs needed no restyling beyond the tokens, plus a few fixes. Text/surface pairs were checked for 4.5:1; red text had been 2.5:1 on parchment, so errors and Delete now use `--danger` (coral on plum, deep red on parchment) and filled amber buttons use `--on-accent`. Headings use Georgia italic (`--font-display`): the prototype's "handwritten" face is Georgia italic, not a font file.
- **Top bar, every tab**: the painted-village banner with "Home Base" and the tab's name. The old picture's tap-through places are kept as labeled shortcuts with the same conditions: Dinner (tonight's recipe or the week planner), Watch (in December, Wishlists), Tournament prep when a tournament is close or the bags are out (otherwise Outings, hidden while away on a trip), Bulletin (At a Glance), and the brand itself (At a Glance). Icons only below 1300 px wide.
- **At a Glance = the Family Briefing** (`src/pages/Glance/Hero.jsx`, `src/scene/almanac.js`): a hero whose picture and words come from the family's real day, using the context the page already had. First match wins: birthday, tournament today or tomorrow, trip within a week, holiday/season/party, movie night or a Friday/Saturday evening with room for one, a planned or open adventure, a finished evening (relaxation), otherwise everyday. Then Today, quick actions, and the week as day cards; the side column is Needs Attention (count badge, folds on phones), Tonight's Dinner, Coming Up and the Bulletin. Everything the old page did is still there; the week's events are one tap further (a day card opens the day's dialog, where each event opens its details).
- **Screensaver** (`src/components/Screensaver/AlmanacScene.jsx`): four painted landscapes, the collection's objects on the rock shelf, a light tint for the hour, a weather veil, and a small canvas of drifting specks (snow, rain, leaves, petals, fireflies, stars, fog). The band (events, leave-by, dinner, weather, sun line), tap-to-close, drift and idle rules are unchanged apart from the look. The picture is a 16:9 stage that always covers the screen, so the objects stay on the shelf on any screen shape.
- **Where each choice comes from**: light from the sun (`scene/sky.js`: sunrise, morning, afternoon, sunset, night), weather from the forecast words, season from the month. Preview any of it by URL: `?collection=birthday` (new), plus the existing `?season= ?hour= ?weather= ?now= ?saver=1`. The prototype's sample data and preview controls are not in the app.
- **Cost**: the specks use about 0.4% of a core in script and no layout work (the whole page about 5% of a core including painting, on this PC). Images load only when used: the header (43 KB) on every page; the screensaver loads one landscape (420–500 KB); the hero loads one picture (10–150 KB).
- **Where this differs from the prototype**, on purpose: on a phone the seven week cards stack as rows (side by side they needed 9–10 px text, under the readability floor); a portrait tablet scrolls the briefing; the Bulletin keeps its real notes and polls; Coming Up, quick actions and countdowns stay.
- **Tests (12 Dec 2026, this machine)**: unit 182 passed; browser 58 passed, 11 skipped for screen size (`npx playwright test --workers=1`); `npm run check:private` clean; `npm run build` passes. New: rules for collection, light, weather, hero words and day tags; browser tests for the shortcuts (and the December swap), all eight collections, hero buttons, day cards, the phone fold, the screensaver's season, shelf and lanterns, specks only in weather, and no sideways scrolling at eight sizes from 360×640 to 1920×1080. Looked at by eye: every tab at 1920×1080 and on a phone, the briefing at 1366×768, 1280×720 and both tablet shapes, the screensaver in all four seasons, several lights and weathers, and 16:9 and 16:10.
- **Not tested**: the real kiosk's hardware (to come back to); the sign-in screen, which only inherits the new colors.
- **Removed**: the old painted scene (`src/scene/paint.js`, `src/components/SceneCanvas/`, about 2,000 lines) and the saver open/close hooks in `scene/sky.js` that only it used. Nothing else imported them.
- **Small art**: birthday and travel are small thumbnails from the package (about 160 px wide) and look soft at hero size; higher-resolution versions would help.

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

- **Outstanding security cleanup**, including SEC-8 and archiving the old grocery, meal-planner, Tori and Nova script deployments.
- **Automatic cross-device change detection**: designed under 0.5. The per-table change stamps are already written and returned with every bundled read; only the polling is missing.
- **Phase 0.7** (one shared vocabulary file for the app and the morning email, with a test that they match) and **non-essential 0.8** (removing the old no-ID endpoints and GET reads, after 30 days of logs).

## Open items

- The no-ID legacy endpoints (reminders, movies, books, whereami, family_reminders) still answer "ok" without checking. The app doesn't call them; they're removed in 0.8, after 30 days of logs.
- The save-failed bar holds one failure at a time: a second failure replaces the first's Retry. The table reload still shows what the sheet holds.
- The dinner plan still stores `recipeId` (a row number) beside `mealId`. It's never used to find a row.
