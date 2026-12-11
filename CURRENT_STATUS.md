# Current status

The full plan, findings and acceptance criteria live in the "Home Base Phase 0: technical stabilization review" doc. This file is the short handoff.

## Phase 0 — technical stabilization

| Phase | State |
| --- | --- |
| 0.1 Privacy and security | In production, accepted |
| 0.2 Tests and deploy safeguards | In production, accepted |
| 0.3 Record IDs, locking, pending rows | In production, accepted |
| 0.4 Error recovery and honest freshness | Script deployed (11 Dec 2026); app not pushed or merged; partly verified: sign-in and chore add/remove syncing across devices work (see "Live script check") |
| 0.5 onward | Not started; waits for 0.4 production acceptance |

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

## Open items

- The no-ID legacy endpoints (reminders, movies, books, whereami, family_reminders) still answer "ok" without checking. The app doesn't call them; they're removed in 0.8, after 30 days of logs.
- The save-failed bar holds one failure at a time: a second failure replaces the first's Retry. The table reload still shows what the sheet holds.
- The dinner plan still stores `recipeId` (a row number) beside `mealId`. It's never used to find a row.
