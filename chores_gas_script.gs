// ═══════════════════════════════════════════════════════════════
//  HOME BASE — SHARED (PARENTALS) GAS SCRIPT
//
//  SS_ID / CALENDAR_ID / ALLOWED_EMAILS are NOT hardcoded here on purpose —
//  this file lives in a public GitHub repo, so real values live in this
//  project's Script Properties instead. First-time setup (or after a fresh
//  copy/paste of this file into a new deployment):
//    1. Run setupProperties() once from this editor (function dropdown
//       near the top → select "setupProperties" → Run). It only needs to
//       run one time — it writes to Script Properties, not to this file.
//    2. Fill in the real values inside setupProperties() below FIRST,
//       then delete them from the function body again after running it
//       once, so they don't linger in source either.
//    (Alternative to steps 1-2: Project Settings (gear icon) → Script
//    Properties → Add property, and set SS_ID / CALENDAR_ID /
//    ALLOWED_EMAILS / CLIENT_ID by hand — same effect, no code editing needed.)
//    CLIENT_ID is the same value as VITE_GOOGLE_CLIENT_ID in .env. Sign-in
//    is refused until it's set.
//
//  REQUIRED: enable the Calendar advanced service
//    Apps Script editor → Services → + → Google Calendar API → Add
//
//  Tab names (case-sensitive):
//    Chores           A=Name  B=Who  C=Frequency  D=DueDate  E=Done  F=(unused, was Weight — keep the column)  G=Notes  H=CompletedAt
//                     I=Category  J=Season  K=Subtasks ([x] done|[ ] not)  L=Scene  (I–L optional)
//                     M=Task ID (T…, filled in by the script — see "Record IDs")
//    Reminders        A=Name  B=Date
//    Movies           A=Title  B=Type(movie/show)  C=Status
//    Books            A=Title  B=Author  C=Category
//    MealIdeas        header row: Name, Category, Main Ingredient, Description,
//                     Time (min), Method, Effort, Meal Prep, Status, Servings,
//                     Family Favorite (or Kid Pick), Contains, Recipe, Meal ID —
//                     matched by header text, any order (see MEAL_FIELDS). The
//                     Meal ID column is added and filled in automatically.
//    DinnerPlan       A=Date(yyyy-MM-dd text)  B=Recipe  C=Recipe Row  D=Set At  E=Meal ID
//                     (created automatically the first time a dinner is set)
//    Bulletin         A=Note  B=Who  C=Date  D=Color  E=Type  F=Pinned  G=Expires
//                     H=Dismissed  (E–H are optional; older rows leave them blank)
//                     I=Note ID (N…, filled in by the script)
//    FamilyReminders  A=Name  B=Date  (home tab reminders)
//    WhereAmI         A=Name  B=Location  C=Date(start)  D=Time(note)  E=EndDate  F=Phone
//    AvaWishlist     A=Item  B=Wish ID (W…, filled in by the script)
//    MiaWishlist     A=Item  B=Wish ID
//    MomWishlist      A=Item  B=Wish ID  (created automatically on first add)
//    DadWishlist      A=Item  B=Wish ID  (created automatically on first add)
//    ava_this_week   A=GoalText  B=DateSaved  (row1=current, rows2-4=past)
//    mia_this_week   A=GoalText  B=DateSaved  (row1=current, rows2-4=past)
//    Sessions         A=Token  B=Email  C=IssuedAt  D=ExpiresAt  (create this
//                      tab manually — auth sessions live here, see below)
//
//  Hub tables (see HUB_TABLES) — created automatically on first save, with
//  a header row; columns are matched by header text, any order. Each also
//  has a Row ID column (H…), added and filled in by the script:
//    Wrestling        hub details per calendar tournament: Event Key, Date,
//                     Title, Kids, Weigh-in, Leave By, Drive (min), Driver,
//                     Snacks, Notes, Packed Ava, Packed Mia, Packed Family
//    WrestlingPacking Kid, Item, Section, Event Key  (each kid's packing
//                     list; Kid "Family" rows are one tournament's family
//                     checklist, keyed by Event Key)
//    Adventures       Name, Type, Drive (min), Best Season, Been There,
//                     Notes, Added By, Map Search, Category, Description,
//                     Interested, Saved, Not For Us, Added, Time Needed (min),
//                     Cost, Effort, Dogs, Hours
//    SundayPlans      Date, Plan, Note, Time, Adventure (one outing per
//                     day, any day of the week, despite the tab's name)
//    CraftRequests    Item, Who, Machine, Details, Needed By, Status,
//                     Requested  (no longer shown in the app; kept as-is)
//    Shopping         Item, Category, Qty, Note, Store, Purchased, Purchased At,
//                     Added At, On List — the family's shopping list: a row
//                     with On List = Yes is on the list; the rest of the row
//                     is its details. (Moved here from the separate grocery
//                     script in December 2026 — see groceryList below.)
//    Inbox            Title, Kind, Source, Link, Received, Status, Routed To,
//                     Summary — things the family handed to Home Base by hand
//                     (pasted text, a link, a note) waiting for review, and
//                     the originals of what's been processed (Status: New,
//                     Done, Archived). No account is ever read to fill it.
//    Reference        Title, Category, Room, Details, Model, Serial,
//                     Replacement Part, Link, Purchased, Warranty Until,
//                     Maintenance, Updated — the household's memory: room
//                     measurements, paint, appliances, manuals, procedures
//    Movies (watch)   Title, Type, Status + Service, Season, Episode, Group,
//                     Runtime, Moods, Flags, Audience, Notes, Poster,
//                     Description, Release, Rating, Last Watched, Planned —
//                     the existing tab; new columns are added on first save
//    Activities       Name, Minutes, Season, Setting, Needs, Who, Last Done,
//                     Favorite, Rating, Notes, Skipped, Planned, Custom —
//                     Beyond the Screen (starter ideas live in the app; rows
//                     are custom ideas and history)
//    Polls            Question, Kind, Options, Votes, Status, Created By,
//                     Created, Closes  (family votes — Options are
//                     |-separated, Votes are Name=option;… )
//
//  Calendar events (upcoming/weekend) are read via the Calendar advanced
//  service with singleEvents:true, so recurring events are expanded by
//  Google before they reach this script. No RRULE parsing required.
//
//  AUTH: every request (except verify_token itself) must include a valid
//  ?session=TOKEN param, checked against the Sessions tab. Tokens are
//  issued by verify_token after a real Google Sign-In is checked against
//  ALLOWED_EMAILS and against CLIENT_ID (the sign-in must have been made
//  for this app, so one made for some other site can't be replayed here),
//  and last SESSION_DAYS days so a kiosk screen doesn't
//  need to re-login constantly. To force a device to log out, delete its
//  row from the Sessions tab.
//
//  DAILY DIGEST EMAIL ("Here's the Plan"): sendDailyDigest() emails
//  today's + tomorrow's calendar events and family reminders, plus a
//  7-day look-ahead, today's weather and tonight's dinner, to
//  DIGEST_RECIPIENTS. previewDailyDigest() logs the HTML without sending.
//  Helper functions (mealColumns, getDigest…, build…) aren't meant to be
//  run on their own from the Run button. One-time setup:
//    1. Set the DIGEST_RECIPIENTS script property (comma-separated
//       emails) — same mechanism as SS_ID/CALENDAR_ID/ALLOWED_EMAILS
//       above. Deliberately separate from ALLOWED_EMAILS — who signs
//       into the kiosk and who gets a morning email aren't necessarily
//       the same list.
//    2. Run createDailyDigestTrigger() once from this editor (function
//       dropdown → select it → Run) to install the 6am-ish daily
//       trigger. Re-running it is safe — it clears any existing
//       sendDailyDigest trigger first, so it never double-installs.
//    3. Authorize the Gmail/MailApp scope when prompted (first run only).
//    4. Optional extras — each line is simply left out of the email if
//       its property isn't set:
//         WEATHER_LAT / WEATHER_LON  home coordinates for the weather line
//                                    (same as VITE_WEATHER_LAT/LON in .env)
// ═══════════════════════════════════════════════════════════════

var SESSION_DAYS = 30;

var _props      = PropertiesService.getScriptProperties();
var SS_ID       = _props.getProperty('SS_ID');
var CALENDAR_ID = _props.getProperty('CALENDAR_ID');
// The Google Sign-In client ID the app uses (VITE_GOOGLE_CLIENT_ID). A
// sign-in token is only accepted if it was issued for this client.
var CLIENT_ID   = (_props.getProperty('CLIENT_ID') || '').trim();
var ALLOWED_EMAILS = (_props.getProperty('ALLOWED_EMAILS') || '')
  .split(',')
  .map(function(s) { return s.trim().toLowerCase(); })
  .filter(Boolean);
// Recipients for sendDailyDigest() below — separate from ALLOWED_EMAILS
// on purpose: who's allowed to sign into the app isn't necessarily who
// wants a morning email (e.g. a grandparent who gets the digest but
// doesn't use the kiosk, or vice versa).
var DIGEST_RECIPIENTS = (_props.getProperty('DIGEST_RECIPIENTS') || '')
  .split(',')
  .map(function(s) { return s.trim(); })
  .filter(Boolean);

// Run this once from the editor (see header comment), then feel free to
// blank out the values below again — they're only needed for that one run.
// Blank values are skipped, so you can fill in just the ones you're adding
// (e.g. only the weather pair) without wiping the others.
function setupProperties() {
  var values = {
    SS_ID:             '',  // paste your Sheet ID here, run once, then clear
    CALENDAR_ID:       '',  // paste your family Calendar ID here, run once, then clear
    ALLOWED_EMAILS:    '',  // comma-separated emails, run once, then clear
    CLIENT_ID:         '',  // same as VITE_GOOGLE_CLIENT_ID in .env
    DIGEST_RECIPIENTS: '',  // comma-separated emails for the daily digest, run once, then clear
    WEATHER_LAT:       '',  // optional — digest weather line (see header)
    WEATHER_LON:       ''   // optional
  };
  var toSave = {};
  Object.keys(values).forEach(function (k) { if (String(values[k]).trim()) toSave[k] = values[k]; });
  PropertiesService.getScriptProperties().setProperties(toSave);
  Logger.log('Saved script properties: ' + (Object.keys(toSave).join(', ') || '(none — all blank)') +
    '. You can blank this function out again now.');
}

// ─────────────────────────────────────────────
//  The household
// ─────────────────────────────────────────────
// This file is public, so it names nobody. Who's in the family, the bin
// night, the packing list and the outing ideas come from the spreadsheet:
// the Household tab (A = setting, B = JSON). Without that tab, people are
// read from the wishlist tabs that already exist.
var _household = null;
function householdSettings_() {
  if (_household) return _household;
  var out = {};
  var sheet = getSheet('Household');
  if (sheet) {
    sheet.getDataRange().getValues().forEach(function (r) {
      try { out[String(r[0]).trim()] = JSON.parse(r[1]); } catch (err) { /* a blank or hand-edited row */ }
    });
  }
  out.peopleFrom = 'sheet'
  if (!Array.isArray(out.people) || !out.people.length) {
    out.peopleFrom = 'tabs'
    var kids = SpreadsheetApp.openById(SS_ID).getSheets()
      .map(function (s) { var m = /^(.+)Wishlist$/.exec(s.getName()); return m ? m[1] : ''; })
      .filter(function (n) { return n && n !== 'Mom' && n !== 'Dad'; });
    out.people = ['Mom', 'Dad'].map(function (n) { return { name: n, role: 'parent' }; })
      .concat(kids.map(function (n) { return { name: n, role: 'kid' }; }));
  }
  return (_household = out);
}
function householdPeople_() { return householdSettings_().people; }
function householdNames_() { return householdPeople_().map(function (p) { return p.name; }); }
function householdKids_() {
  return householdPeople_().filter(function (p) { return p.role !== 'parent'; }).map(function (p) { return p.name; });
}
// What the signed-in app is told. Home is rounded to about 1 km.
function householdProfile_() {
  var h = householdSettings_();
  var round = function (v) { return Math.round(Number(v) * 100) / 100; };
  var at = h.location || { lat: _props.getProperty('WEATHER_LAT'), lon: _props.getProperty('WEATHER_LON') };
  return {
    people: h.people,
    peopleFrom: h.peopleFrom,
    collection: h.collection || null,
    packing: h.packing || null,
    kidSuggestions: h.kidSuggestions || null,
    outingStarters: h.outingStarters || null,
    location: at && at.lat && at.lon ? { lat: round(at.lat), lon: round(at.lon) } : null
  };
}

// ─────────────────────────────────────────────
//  Utility helpers
// ─────────────────────────────────────────────
function getSheet(name) {
  return SpreadsheetApp.openById(SS_ID).getSheetByName(name);
}

// Text someone typed, kept exactly as typed. Sheets reads a value that
// starts with = + - or @ as a formula, and drops a leading apostrophe;
// a leading apostrophe of its own tells Sheets "this is text" and isn't
// stored, so "=1+1" stays "=1+1" and "'tis" stays "'tis". Used for every
// typed value written to a sheet (numbers and dates are left as they are).
function plainText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string') return v;
  return /^[=+\-@']/.test(v) ? "'" + v : v;
}
// The same for a whole row read back and written again
function plainRow(row) {
  return row.map(function (v) { return plainText(v); });
}

// ── One lock per write request ───────────────────────────────────────
// Every write runs inside one script lock (doPost takes it once), so two
// devices saving at the same moment take turns instead of interleaving.
// Helpers that also need the lock (filling in IDs, say) call withLock
// too; when the lock is already held they just run, so it's never
// waited on twice.
var _lockHeld = false;
function withLock(fn) {
  if (_lockHeld) return fn();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  _lockHeld = true;
  try { return fn(); }
  finally { _lockHeld = false; lock.releaseLock(); }
}

// ── Record IDs: a permanent ID for every row ─────────────────────────
// A row's number changes when rows above it are deleted, sorted or
// inserted, so writes find their row by its ID instead. IDs look like
// T7K2QF: a letter for the kind of record, then five characters.
//   Chores     T…  column M          Wishlists  W…  column B
//   Bulletin   N…  column I          hub tables H…  a "Row ID" column
// (Chores, Bulletin and the wishlists have no header row, so their IDs
// sit in a fixed column; the hub tables have headers.) IDs are filled
// in automatically, the same way Meal IDs are: whenever the tab is read
// and a row is missing one. A copied row keeps its ID; when two rows
// share one, the first keeps it and the later one gets a new one.
var RECORD_ID_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L
var CHANGED_MSG = 'This changed on another device — reload and try again';

function newRecordId(prefix, taken) {
  var id;
  do {
    id = prefix;
    for (var k = 0; k < 5; k++) id += RECORD_ID_CHARS.charAt(Math.floor(Math.random() * RECORD_ID_CHARS.length));
  } while (taken[id]);
  taken[id] = true;
  return id;
}
function isRecordId(v, prefix) {
  return new RegExp('^' + prefix + '[' + RECORD_ID_CHARS + ']{5}$').test(String(v || '').trim());
}

// The tabs with no header row: where the ID goes, and what makes a row
// a record (a blank row needs no ID)
var ID_TABS = {
  chores:   { sheet: 'Chores',   col: 13, prefix: 'T', has: function (r) { return !!String(r[0] || '').trim(); } },
  bulletin: { sheet: 'Bulletin', col: 9,  prefix: 'N', has: function (r) { return !!(String(r[0] || '').trim() || String(r[1] || '').trim()); } }
};
function idTabFor(type) {
  if (ID_TABS[type]) return ID_TABS[type];
  if (wishlistSheets_().hasOwnProperty(type)) return { sheet: wishlistSheets_()[type], col: 2, prefix: 'W', has: function (r) { return !!String(r[0] || '').trim(); } };
  return null;
}

// All of a no-header tab's rows (at least as wide as its ID column), with
// every record given an ID. Reads without the lock; only if something's
// missing does it take the lock, read again and fill in. Refuses to touch
// an ID column that holds something else, so nothing is ever overwritten.
function readWithIds(sheet, spec) {
  var read = function () {
    var last = sheet.getLastRow();
    if (last < 1) return [];
    return sheet.getRange(1, 1, last, Math.max(sheet.getLastColumn(), spec.col)).getValues();
  };
  var needs = function (rows) {
    var seen = {};
    for (var i = 0; i < rows.length; i++) {
      var id = String(rows[i][spec.col - 1] || '').trim();
      if (id && !isRecordId(id, spec.prefix)) return true; // refused below
      if (!spec.has(rows[i])) continue;
      if (!id || seen[id]) return true;
      seen[id] = true;
    }
    return false;
  };
  var rows = read();
  if (!needs(rows)) return rows;
  return withLock(function () {
    rows = read();
    var taken = {}, seen = {}, changed = false, i, id;
    for (i = 0; i < rows.length; i++) {
      id = String(rows[i][spec.col - 1] || '').trim();
      if (!id) continue;
      if (!isRecordId(id, spec.prefix)) {
        throw new Error(spec.sheet + ' row ' + (i + 1) + ' has something in column ' + columnLetter(spec.col) +
          ' that isn\'t an ID — move it to another column so IDs can go there');
      }
      taken[id] = true;
    }
    for (i = 0; i < rows.length; i++) {
      if (!spec.has(rows[i])) continue;
      id = String(rows[i][spec.col - 1] || '').trim();
      if (!id || seen[id]) { id = newRecordId(spec.prefix, taken); rows[i][spec.col - 1] = id; changed = true; }
      seen[id] = true;
    }
    if (changed) {
      sheet.getRange(1, spec.col, rows.length, 1).setNumberFormat('@')
        .setValues(rows.map(function (r) { return [r[spec.col - 1]]; }));
    }
    return rows;
  });
}
function columnLetter(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }
function takenIds(rows, col) {
  var t = {};
  rows.forEach(function (r) { var id = String(r[col - 1] || '').trim(); if (id) t[id] = true; });
  return t;
}

// The sheet row (1-based) a write is for: the one row holding this record
// ID, or 0 — then the write is refused, never guessed. Since Phase 0.4 a
// row number alone (an app from before IDs) is no longer accepted.
function rowForWrite(rows, spec, uid) {
  uid = String(uid || '').trim();
  if (!uid) return 0; // no ID: an app from before record IDs — it must reload
  var hits = [];
  for (var i = 0; i < rows.length; i++) if (String(rows[i][spec.col - 1] || '').trim() === uid) hits.push(i + 1);
  return hits.length === 1 ? hits[0] : 0;
}

// ── A retried add never makes a second row ───────────────────────────
// The app sends a one-time request ID (rid) with each add. A request that
// times out on the phone may still have reached here; when the app sends
// it again, the first answer is returned instead of adding it twice.
//
// Remembered in Script Properties, which (unlike Apps Script's cache) keeps
// what it's given. The check, the add and the record all happen inside the
// one write lock, so two copies of a request can't both get through.
// Kept for RID_KEEP_MS, then cleared; only successful answers are kept, so
// a failed add can be tried again. Cleanup only ever touches "rid:" keys —
// the same store holds the script's settings.
//
// The one gap: if the script were stopped between adding the row and
// recording the request (Google's 6-minute limit, or an outage), a retry
// could add a second copy.
var RID_KEEP_MS = 24 * 60 * 60 * 1000;
var RID_PREFIX = 'rid:';

function requestOnce(p, run) {
  var rid = String(p.rid || '').trim().slice(0, 100);
  if (!rid) return run();
  var store = PropertiesService.getScriptProperties();
  var key = RID_PREFIX + rid;
  var seen = readRid_(store.getProperty(key));
  if (seen && Date.now() - seen.t < RID_KEEP_MS) {
    return ContentService.createTextOutput(seen.body).setMimeType(ContentService.MimeType.JSON);
  }
  var out = run();
  var body = out.getContent();
  var parsed = null;
  try { parsed = JSON.parse(body); } catch (e) { /* not JSON: don't remember */ }
  if (parsed && !parsed.error) {
    // A property holds up to 9 KB; a long add_many answer is kept short
    var keep = body.length > 8000 ? JSON.stringify({ status: 'ok' }) : body;
    store.setProperty(key, JSON.stringify({ t: Date.now(), body: keep }));
    clearOldRids_(store);
  }
  return out;
}

function readRid_(v) {
  if (!v) return null;
  try { var o = JSON.parse(v); return o && typeof o.body === 'string' && o.t ? o : null; } catch (e) { return null; }
}

function clearOldRids_(store) {
  var all = store.getProperties();
  var now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf(RID_PREFIX) !== 0) return;
    var o = readRid_(all[k]);
    if (!o || now - o.t >= RID_KEEP_MS) store.deleteProperty(k);
  });
}

// ── MealIdeas columns are found by HEADER NAME, not position ──
// So columns can be reordered or added in the sheet without breaking the
// app. Key = name the app uses; value = header text(s) it may appear as
// (case-insensitive; first match wins). "Link" is the old recipe column.
var MEAL_FIELDS = {
  name:        ['Name'],
  category:    ['Category'],
  ingredient:  ['Main Ingredient', 'Ingredient'],
  description: ['Description'],
  time:        ['Time (min)', 'Time'],
  method:      ['Method'],
  effort:      ['Effort'],
  mealPrep:    ['Meal Prep'],
  status:      ['Status'],
  servings:    ['Servings'],
  kidPick:     ['Family Favorite', 'Kid Pick'],
  contains:    ['Contains'],
  recipe:      ['Recipe', 'Link'],
  mealId:      ['Meal ID', 'Recipe ID', 'ID']
};

// { key: zero-based column index } for each field whose header exists.
// A helper for the MealIdeas handlers — running it by itself from the
// editor's Run button (no header row passed) just returns {}.
function mealColumns(headerRow) {
  var norm = (headerRow || []).map(function (h) { return String(h || '').trim().toLowerCase(); });
  var cols = {};
  for (var key in MEAL_FIELDS) {
    for (var i = 0; i < MEAL_FIELDS[key].length; i++) {
      var idx = norm.indexOf(MEAL_FIELDS[key][i].toLowerCase());
      if (idx !== -1) { cols[key] = idx; break; }
    }
  }
  return cols;
}

// Copy the posted fields into a row array. Only fields actually sent are
// written; an older app build posting `link` fills the Recipe column.
function mealApplyParams(row, cols, p) {
  p = p || {};
  if (p.recipe === undefined && p.link !== undefined) p.recipe = p.link;
  for (var key in MEAL_FIELDS) {
    if (key === 'mealId') continue; // only the script assigns IDs
    if (p[key] !== undefined && cols[key] != null) row[cols[key]] = plainText(p[key]);
  }
}

// ── Meal IDs — a permanent ID for each recipe ──────────────────────────
// A recipe's row number changes when rows are sorted, inserted or deleted,
// so anything that points at a recipe (DinnerPlan) uses its Meal ID. IDs
// look like M7K2QF: a letter first so they're never mistaken for a row
// number. The column is added (as "Meal ID") if the sheet doesn't have one
// yet, and every recipe without an ID gets one whenever recipes are read
// — so recipes pasted into the sheet by hand are covered automatically.
// A row copied in the sheet carries its ID along; when two rows share an
// ID, the first one keeps it and the later one gets a new one.
// Paste new recipes into empty rows, not over an existing recipe — the ID
// stays with the row, so the old recipe's plans would follow the new one.
var MEAL_ID_HEADER = 'Meal ID';
var MEAL_ID_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function newMealId(taken) {
  var id;
  do {
    id = 'M';
    for (var k = 0; k < 5; k++) id += MEAL_ID_CHARS.charAt(Math.floor(Math.random() * MEAL_ID_CHARS.length));
  } while (taken[id]);
  taken[id] = true;
  return id;
}

// The MealIdeas tab with every recipe row given a Meal ID (writing only if
// something was missing). Returns { sheet, rows, cols, taken }.
// A plain read takes no lock when every recipe already has its own ID (the
// usual case), so loading Recipes never waits behind other writes; only a
// missing or shared ID takes the lock, then reads again before filling in.
function mealSheetWithIds() {
  var sheet = getSheet('MealIdeas');
  if (!_lockHeld) {
    var rows0 = sheet.getDataRange().getValues();
    var cols0 = mealColumns(rows0[0] || []);
    if (cols0.name == null || rows0.length < 1) return { sheet: sheet, rows: rows0, cols: cols0, taken: {} };
    if (cols0.mealId != null) {
      var taken0 = {}, complete = true;
      for (var r0 = 1; r0 < rows0.length; r0++) {
        var id0 = String(rows0[r0][cols0.mealId] || '').trim();
        if (!String(rows0[r0][cols0.name] || '').trim()) { if (id0) taken0[id0] = true; continue; }
        if (!id0 || taken0[id0]) { complete = false; break; }
        taken0[id0] = true;
      }
      if (complete) return { sheet: sheet, rows: rows0, cols: cols0, taken: taken0 };
    }
  }
  return withLock(function () {
    var rows = sheet.getDataRange().getValues();
    var cols = mealColumns(rows[0] || []);
    if (cols.name == null || rows.length < 1) return { sheet: sheet, rows: rows, cols: cols, taken: {} };
    if (cols.mealId == null) {
      var c = rows[0].length; // first empty column, zero-based
      sheet.getRange(1, c + 1).setValue(MEAL_ID_HEADER);
      rows.forEach(function (r, i) { r.push(i === 0 ? MEAL_ID_HEADER : ''); });
      cols.mealId = c;
    }
    var taken = {}, i, id;
    for (i = 1; i < rows.length; i++) {
      id = String(rows[i][cols.mealId] || '').trim();
      if (id) taken[id] = true;
    }
    var seen = {}, changed = false;
    for (i = 1; i < rows.length; i++) {
      id = String(rows[i][cols.mealId] || '').trim();
      if (!String(rows[i][cols.name] || '').trim()) continue;
      if (!id || seen[id]) { id = newMealId(taken); rows[i][cols.mealId] = id; changed = true; }
      seen[id] = true;
    }
    if (changed && rows.length > 1) {
      var range = sheet.getRange(2, cols.mealId + 1, rows.length - 1, 1);
      range.setNumberFormat('@');
      range.setValues(rows.slice(1).map(function (r) { return [r[cols.mealId]]; }));
    }
    return { sheet: sheet, rows: rows, cols: cols, taken: taken };
  });
}

// Sheet row (1-based) of the recipe with this Meal ID, or -1
function mealRowById(m, mealId) {
  if (!m || !m.cols) return -1; // a helper — nothing to do when run from the editor on its own
  mealId = String(mealId || '').trim();
  if (!mealId || m.cols.mealId == null) return -1;
  for (var i = 1; i < m.rows.length; i++) {
    if (String(m.rows[i][m.cols.mealId] || '').trim() === mealId) return i + 1;
  }
  return -1;
}

// The Meal ID for an old-style reference: the recipe at that row if its
// name still matches, otherwise the one recipe with exactly that name.
// '' when it can't be told for sure.
function mealIdFor(m, name, row) {
  if (!m || !m.cols) return ''; // a helper — nothing to do when run from the editor on its own
  if (m.cols.mealId == null || m.cols.name == null) return '';
  var want = String(name || '').trim().toLowerCase();
  if (!want) return '';
  var r = parseInt(row, 10);
  if (r > 1 && m.rows[r - 1] && String(m.rows[r - 1][m.cols.name] || '').trim().toLowerCase() === want) {
    return String(m.rows[r - 1][m.cols.mealId] || '').trim();
  }
  var hits = [];
  for (var i = 1; i < m.rows.length; i++) {
    if (String(m.rows[i][m.cols.name] || '').trim().toLowerCase() === want) hits.push(String(m.rows[i][m.cols.mealId] || '').trim());
  }
  return hits.length === 1 ? hits[0] : '';
}

// ── One-time setup, run from the editor (Run ▸ pick the function) ──
// 1. assignMealIds          adds the Meal ID column and fills in every recipe
// 2. previewDinnerPlanIds   shows (in the log) how each DinnerPlan row would
//                           be matched to a recipe — changes nothing
// 3. migrateDinnerPlanIds   writes those Meal IDs into DinnerPlan column E
// Safe to run again; rows that already have a Meal ID are left alone.
// Don't sort or delete MealIdeas rows before step 3: old plans are matched
// by row number first.
function assignMealIds() {
  var m = mealSheetWithIds();
  var n = 0;
  for (var i = 1; i < m.rows.length; i++) if (String(m.rows[i][m.cols.mealId] || '').trim()) n++;
  Logger.log('MealIdeas: ' + n + ' recipes have a Meal ID (column "' + String(m.rows[0][m.cols.mealId]) + '").');
}
function previewDinnerPlanIds() { migrateDinnerPlanIds_(true); }
function migrateDinnerPlanIds() { migrateDinnerPlanIds_(false); }
function migrateDinnerPlanIds_(dry) {
  var m = mealSheetWithIds();
  var sheet = dinnerSheet(false);
  if (!sheet) { Logger.log('No DinnerPlan tab yet — nothing to migrate.'); return; }
  if (!dry) dinnerIdHeader(sheet);
  var rows = sheet.getDataRange().getValues();
  var had = 0, matched = 0, missed = [];
  for (var i = 1; i < rows.length; i++) {
    var name = String(rows[i][1] || '').trim();
    if (!name) continue;
    if (String(rows[i][4] || '').trim()) { had++; continue; }
    var id = mealIdFor(m, name, rows[i][2]);
    if (id) {
      matched++;
      Logger.log((dry ? 'Would set ' : 'Set ') + dinnerDateKey(rows[i][0]) + ' "' + name + '" → ' + id);
      if (!dry) sheet.getRange(i + 1, 5).setValue(id);
    } else {
      missed.push(dinnerDateKey(rows[i][0]) + ' "' + name + '"');
    }
  }
  Logger.log((dry ? 'PREVIEW — nothing changed. ' : 'Done. ') + matched + ' matched, ' + had + ' already had a Meal ID, ' +
    missed.length + ' not matched (they still show by name): ' + (missed.join(', ') || 'none'));
}

// ── DinnerPlan — "tonight's dinner", set from the app's Recipe Roulette ──
// A=Date (yyyy-MM-dd, stored as plain text)  B=Recipe name  C=Recipe row in
// MealIdeas (older app builds; kept up to date for them)  D=Set at
// E=Meal ID (which recipe — what the app opens). One row per date; setting
// a date again replaces it. The tab is created on first use. Read by the
// week planner on the Recipes tab, the Bulletin's "Tonight's Dinner" line
// and the morning email.
function dinnerSheet(create) {
  var ss = SpreadsheetApp.openById(SS_ID);
  var sheet = ss.getSheetByName('DinnerPlan');
  if (!sheet && create) {
    sheet = ss.insertSheet('DinnerPlan');
    sheet.getRange(1, 1, 1, 5).setValues([['Date', 'Recipe', 'Recipe Row', 'Set At', 'Meal ID']]);
    sheet.getRange('A:A').setNumberFormat('@'); // keep dates as text, no timezone shifts
  }
  return sheet;
}

// Column E's header, for a DinnerPlan tab made before Meal IDs
function dinnerIdHeader(sheet) {
  if (!String(sheet.getRange(1, 5).getValue() || '').trim()) sheet.getRange(1, 5).setValue('Meal ID');
}

function dinnerDateKey(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v || '').trim();
}

// { date, name, recipeId, mealId } for dateStr, or null if nothing's planned
function getDinnerPlan(dateStr) {
  return getDinnerPlans([dateStr])[dateStr] || null;
}

// { 'yyyy-MM-dd': { date, name, recipeId, mealId } } for the dates given
function getDinnerPlans(dates) {
  var out = {};
  var sheet = dinnerSheet(false);
  if (!sheet) return out;
  var want = {};
  dates.forEach(function (d) { want[d] = true; });
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var d = dinnerDateKey(rows[i][0]);
    if (want[d] && !out[d] && String(rows[i][1] || '').trim()) {
      out[d] = { date: d, name: String(rows[i][1]).trim(), recipeId: rows[i][2] || '', mealId: String(rows[i][4] || '').trim() };
    }
  }
  return out;
}

// `days` dates from `start` (yyyy-MM-dd), in the script's time zone
function dinnerDates(start, days) {
  var p = String(start).split('-');
  var out = [];
  for (var k = 0; k < days; k++) {
    out.push(Utilities.formatDate(new Date(+p[0], +p[1] - 1, +p[2] + k, 12), Session.getScriptTimeZone(), 'yyyy-MM-dd'));
  }
  return out;
}

// recipeRow is the recipe's row number (for older app builds); mealId is
// what's used to open it. Either may be blank — an older app build sends
// only the row, and the Meal ID is looked up from it (name checked).
function setDinnerPlan(dateStr, name, recipeRow, mealId) {
  if (!mealId) {
    try { mealId = mealIdFor(mealSheetWithIds(), name, recipeRow); } catch (e) { mealId = ''; }
  }
  var sheet = dinnerSheet(true);
  dinnerIdHeader(sheet);
  var rows = sheet.getDataRange().getValues();
  var values = [[dateStr, plainText(name), recipeRow || '', new Date(), mealId || '']];
  for (var i = 1; i < rows.length; i++) {
    if (dinnerDateKey(rows[i][0]) === dateStr) {
      sheet.getRange(i + 1, 1, 1, 5).setValues(values);
      return;
    }
  }
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, 5).setValues(values);
}

function clearDinnerPlan(dateStr) {
  var sheet = dinnerSheet(false);
  if (!sheet) return;
  var rows = sheet.getDataRange().getValues();
  for (var i = rows.length - 1; i >= 1; i--) {
    if (dinnerDateKey(rows[i][0]) === dateStr) sheet.deleteRow(i + 1);
  }
}

// ── Wishlists — one sheet tab per person, A=Item, no header row ──
var _wishlists = null;
function wishlistSheets_() {
  if (_wishlists) return _wishlists;
  var map = {};
  householdNames_().forEach(function (n) { map[n.toLowerCase() + '_wishlist'] = n + 'Wishlist'; });
  return (_wishlists = map);
}
// Creates the tab on first add, so Mom/Dad lists need no manual sheet
// setup. Reads never create it (a missing tab is just an empty list). If
// two devices add at the same moment, the second insertSheet throws
// because the tab now exists — fall back to the one that was created.
function getOrCreateWishlistSheet(type) {
  var name = wishlistSheets_()[type];
  var sheet = getSheet(name);
  if (sheet) return sheet;
  try {
    return SpreadsheetApp.openById(SS_ID).insertSheet(name);
  } catch (err) {
    sheet = getSheet(name);
    if (sheet) return sheet;
    throw err;
  }
}
function json(data) {
  return ContentService.createTextOutput(JSON.stringify(withErrorCode_(data))).setMimeType(ContentService.MimeType.JSON);
}
function jsonOut(obj) { return json(obj); }

// ── One shape for every failure: { error, code } ─────────────────────
// `error` is the words to show; `code` says what kind of failure, so the
// app never mistakes a failure for an empty list:
//   auth     — not signed in (the app asks for sign-in again)
//   changed  — the record moved, changed or went away on another device
//              (reload; sending it again won't help)
//   conflict — the sheet itself needs fixing first (two rows with one key)
//   invalid  — the request didn't make sense (missing or unknown fields)
//   server   — the script failed (sending it again may work)
function withErrorCode_(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !data.error || data.code) return data;
  var msg = String(data.error);
  data.code = data.authRequired ? 'auth'
    : msg === CHANGED_MSG ? 'changed'
    : /^Two rows in /.test(msg) ? 'conflict'
    : 'invalid';
  return data;
}
// A crash (or the lock not coming free in time): nothing was saved, so
// sending it again may work. `what` names the part that failed.
function serverError_(err, what) {
  return json({ error: (what || 'The sheet had a problem') + ': ' + String(err && err.message || err), code: 'server' });
}

// ─────────────────────────────────────────────
//  HUB TABLES — one sheet tab per table, header row on top. Columns are
//  found by header text (any order, case-insensitive), and a missing one
//  is added on the next save, so adding a field later needs no sheet
//  setup. Tabs are created on first save; reading a missing tab is just
//  an empty list. Everything is stored as plain text (dates as
//  yyyy-MM-dd, times as HH:mm) so Sheets can't turn it into numbers.
//
//  key:  a field that names a row (upsert finds the row by it)
// ─────────────────────────────────────────────
var HUB_TABLES = {
  wrestling: { sheet: 'Wrestling', key: 'key', fields: {
    key: 'Event Key', date: 'Date', title: 'Title', kids: 'Kids',
    weighIn: 'Weigh-in', depart: 'Leave By', drive: 'Drive (min)',
    driver: 'Driver', snacks: 'Snacks', notes: 'Notes',
    packedFamily: 'Packed Family'
  } },
  wrestling_packing: { sheet: 'WrestlingPacking', fields: {
    kid: 'Kid', item: 'Item', section: 'Section', event: 'Event Key'
  } },
  adventures: { sheet: 'Adventures', fields: {
    name: 'Name', kind: 'Type', drive: 'Drive (min)', seasons: 'Best Season',
    been: 'Been There', notes: 'Notes', addedBy: 'Added By', place: 'Map Search',
    category: 'Category', about: 'Description',
    interested: 'Interested', saved: 'Saved', skip: 'Not For Us', added: 'Added',
    minutes: 'Time Needed (min)', cost: 'Cost', effort: 'Effort', dogs: 'Dogs', hours: 'Hours'
  } },
  sunday_plans: { sheet: 'SundayPlans', key: 'date', fields: {
    date: 'Date', plan: 'Plan', note: 'Note', time: 'Time', adventure: 'Adventure'
  } },
  crafts: { sheet: 'CraftRequests', fields: {
    item: 'Item', who: 'Who', machine: 'Machine', details: 'Details',
    neededBy: 'Needed By', status: 'Status', requested: 'Requested'
  } },
  shopping: { sheet: 'Shopping', key: 'item', fields: {
    item: 'Item', category: 'Category', qty: 'Qty', note: 'Note', store: 'Store',
    purchased: 'Purchased', purchasedAt: 'Purchased At', addedAt: 'Added At', onList: 'On List'
  } },
  // The existing Movies tab (Title / Type / Status), grown with new columns
  watch: { sheet: 'Movies', fields: {
    title: ['Title', 'Name', 'Movie'], type: 'Type', status: 'Status', service: 'Service',
    season: 'Season', episode: 'Episode', group: 'Group', runtime: 'Runtime (min)',
    moods: 'Moods', flags: 'Flags', audience: 'Audience', notes: 'Notes', poster: 'Poster',
    description: 'Description', release: 'Release', rating: 'Rating',
    lastWatched: 'Last Watched', planned: 'Planned'
  } },
  activities: { sheet: 'Activities', key: 'name', fields: {
    name: 'Name', minutes: 'Minutes', season: 'Season', setting: 'Setting', needs: 'Needs',
    who: 'Who', lastDone: 'Last Done', favorite: 'Favorite', rating: 'Rating', notes: 'Notes',
    skipped: 'Skipped', planned: 'Planned', custom: 'Custom'
  } },
  // The Inbox: what was handed to Home Base by hand, and what became of it
  inbox: { sheet: 'Inbox', fields: {
    title: 'Title', kind: 'Kind', source: 'Source', link: 'Link', received: 'Received',
    status: 'Status', routed: 'Routed To', summary: 'Summary'
  } },
  // Household Reference: grows as the family uses it, nothing required
  reference: { sheet: 'Reference', fields: {
    title: 'Title', category: 'Category', room: 'Room', details: 'Details', model: 'Model',
    serial: 'Serial', part: 'Replacement Part', link: 'Link', purchased: 'Purchased',
    warranty: 'Warranty Until', maintenance: 'Maintenance', updated: 'Updated'
  } },
  polls: { sheet: 'Polls', fields: {
    question: 'Question', kind: 'Kind', options: 'Options', votes: 'Votes',
    status: 'Status', createdBy: 'Created By', created: 'Created', closes: 'Closes'
  } }
};

// Every hub table also has a Row ID column (H…): the row's permanent ID
// (see "Record IDs" above). Only the script writes it.
Object.keys(HUB_TABLES).forEach(function (t) { HUB_TABLES[t].fields.rowId = 'Row ID'; });
var HUB_ID_PREFIX = 'H';

// A table's settings; Wrestling also has one "Packed <name>" column per child
function hubCfg_(type) {
  var cfg = HUB_TABLES[type];
  if (type === 'wrestling') householdKids_().forEach(function (k) { cfg.fields['packed' + k] = 'Packed ' + k; });
  return cfg;
}
function hubSheet(cfg, create) {
  var ss = SpreadsheetApp.openById(SS_ID);
  var sheet = ss.getSheetByName(cfg.sheet);
  if (sheet || !create) return sheet;
  // Two devices saving at once: the second insertSheet throws because
  // the tab now exists — use the one that was just made
  try { return ss.insertSheet(cfg.sheet); }
  catch (err) {
    sheet = ss.getSheetByName(cfg.sheet);
    if (sheet) return sheet;
    throw err;
  }
}

// field → 1-based column number. With `grow`, missing headers are added.
function hubColumns(sheet, cfg, grow) {
  var lastCol = sheet.getLastColumn();
  var header = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
  var norm = header.map(function (h) { return String(h).trim().toLowerCase(); });
  var cols = {};
  Object.keys(cfg.fields).forEach(function (f) {
    // A field can be a list of header names it may already be under; the
    // first is used when the column has to be added
    var names = [].concat(cfg.fields[f]);
    var name = names[0];
    var i = -1;
    for (var n = 0; n < names.length && i === -1; n++) i = norm.indexOf(String(names[n]).toLowerCase());
    if (i === -1 && grow) {
      norm.push(name.toLowerCase());
      i = norm.length - 1;
      sheet.getRange(1, i + 1).setValue(name).setFontWeight('bold');
    }
    if (i !== -1) cols[f] = i + 1;
  });
  return cols;
}

// A cell as text. Values typed into the sheet by hand can still be real
// dates/times — format those the way the app writes them.
function hubCellText(v, tz) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, tz, v.getFullYear() < 1900 ? 'HH:mm' : 'yyyy-MM-dd');
  }
  if (v === true) return 'Yes';
  if (v === false || v === null || v === undefined) return '';
  return String(v).trim();
}

function hubRows(sheet, cfg, cols) {
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var tz = Session.getScriptTimeZone();
  var values = sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues();
  var out = [];
  values.forEach(function (r, i) {
    var o = { id: i + 2 }, any = false;
    Object.keys(cfg.fields).forEach(function (f) {
      o[f] = cols[f] ? hubCellText(r[cols[f] - 1], tz) : '';
      if (o[f]) any = true;
    });
    if (any) out.push(o);
  });
  return out;
}

function hubRead(type) {
  var cfg = hubCfg_(type);
  var sheet = hubSheet(cfg, false);
  if (!sheet) return [];
  var rows = hubRows(sheet, cfg, hubColumns(sheet, cfg, false));
  if (!hubNeedsIds(rows)) return rows;
  return withLock(function () {
    var cols = hubIdColumns(sheet, cfg);
    hubFillIds(sheet, cfg, cols);
    return hubRows(sheet, cfg, cols);
  });
}

// The table's columns, with a Row ID column added if it has none (and
// nothing else added)
function hubIdColumns(sheet, cfg) {
  var cols = hubColumns(sheet, cfg, false);
  if (cols.rowId) return cols;
  var c = sheet.getLastColumn() + 1;
  sheet.getRange(1, c).setValue(cfg.fields.rowId).setFontWeight('bold');
  return hubColumns(sheet, cfg, false);
}

function hubNeedsIds(rows) {
  var seen = {};
  for (var i = 0; i < rows.length; i++) {
    var id = rows[i].rowId;
    if (!id || seen[id]) return true;
    seen[id] = true;
  }
  return false;
}

// Gives every row of a hub table a Row ID (call with the lock held and
// the Row ID column present). Returns the IDs in use, for new rows.
function hubFillIds(sheet, cfg, cols) {
  var last = sheet.getLastRow();
  var taken = {};
  if (last < 2) return taken;
  var c = cols.rowId;
  var ids = sheet.getRange(2, c, last - 1, 1).getValues();
  var live = {};
  hubRows(sheet, cfg, cols).forEach(function (r) { live[r.id] = true; });
  var i, id, seen = {}, changed = false;
  for (i = 0; i < ids.length; i++) {
    id = String(ids[i][0] || '').trim();
    if (!id) continue;
    if (!isRecordId(id, HUB_ID_PREFIX)) throw new Error(cfg.sheet + ' row ' + (i + 2) + ': the Row ID column holds something that isn\'t an ID');
    taken[id] = true;
  }
  for (i = 0; i < ids.length; i++) {
    if (!live[i + 2]) continue;
    id = String(ids[i][0] || '').trim();
    if (!id || seen[id]) { id = newRecordId(HUB_ID_PREFIX, taken); ids[i][0] = id; changed = true; }
    seen[id] = true;
  }
  if (changed) sheet.getRange(2, c, ids.length, 1).setNumberFormat('@').setValues(ids);
  return taken;
}

// Writes the fields present in `src` to one row, as text. A leading
// = + - @ would make Sheets read the text as a formula, so it's escaped.
function hubSetFields(sheet, cols, cfg, row, src) {
  Object.keys(cfg.fields).forEach(function (f) {
    if (src[f] === undefined || !cols[f]) return;
    sheet.getRange(row, cols[f]).setNumberFormat('@').setValue(plainText(String(src[f])));
  });
}

// The row to update/delete by its Row ID, or 0 (then the write is
// refused, never guessed). Since Phase 0.4 the row number and `expect`
// an older app sent are ignored: without an ID, nothing is changed.
function hubFindRow(sheet, cfg, cols, rowId) {
  rowId = String(rowId || '').trim();
  if (!rowId) return 0; // no ID: an app from before row IDs — it must reload
  var byId = hubRows(sheet, cfg, cols).filter(function (r) { return r.rowId === rowId; });
  return byId.length === 1 ? byId[0].id : 0;
}

// Votes are stored as "Ava=2;Mia=0" (name = option number)
function parseVotes(s) {
  var out = {};
  String(s || '').split(';').forEach(function (x) {
    var kv = x.split('=');
    if (kv.length === 2 && kv[0].trim() && kv[1].trim() !== '') out[kv[0].trim()] = parseInt(kv[1], 10);
  });
  return out;
}
function encodeVotes(v) {
  return Object.keys(v).map(function (n) { return n + '=' + v[n]; }).join(';');
}

function hubWrite(type, action, p) {
  var cfg = hubCfg_(type);
  return withLock(function () {
    var sheet = hubSheet(cfg, action === 'add' || action === 'add_many' || action === 'upsert');
    if (!sheet) return { error: cfg.sheet + ' tab not found' };
    var cols = hubColumns(sheet, cfg, true);
    var taken = hubFillIds(sheet, cfg, cols);
    // Only the script sets a row's ID
    var fieldsOf = function (src) {
      var o = {};
      Object.keys(src).forEach(function (k) { if (k !== 'rowId') o[k] = src[k]; });
      return o;
    };

    if (action === 'add') {
      var nid = newRecordId(HUB_ID_PREFIX, taken);
      var f = fieldsOf(p); f.rowId = nid;
      hubSetFields(sheet, cols, cfg, sheet.getLastRow() + 1, f);
      return { status: 'ok', rowId: nid };
    }
    if (action === 'add_many') {
      var list = JSON.parse(p.rows || '[]');
      var ids = list.map(function (r) {
        var g = fieldsOf(r); g.rowId = newRecordId(HUB_ID_PREFIX, taken);
        hubSetFields(sheet, cols, cfg, sheet.getLastRow() + 1, g);
        return g.rowId;
      });
      return { status: 'ok', added: list.length, rowIds: ids };
    }
    if (action === 'upsert') {
      var keyVal = String(p[cfg.key] || '');
      if (!cfg.key || !keyVal) return { error: 'upsert needs ' + cfg.key };
      var found = hubRows(sheet, cfg, cols).filter(function (r) { return r[cfg.key] === keyVal; });
      if (found.length > 1) return { error: 'Two rows in ' + cfg.sheet + ' are both "' + keyVal + '" — remove one in the sheet, then try again' };
      var u = fieldsOf(p);
      if (!found.length) u.rowId = newRecordId(HUB_ID_PREFIX, taken);
      hubSetFields(sheet, cols, cfg, found.length ? found[0].id : sheet.getLastRow() + 1, u);
      return { status: 'ok', rowId: found.length ? found[0].rowId : u.rowId };
    }
    // A vote: one person's choice in a poll, changed here inside the lock
    // so everyone voting at once is counted (choice '' takes a vote back)
    if (action === 'vote') {
      var voter = String(p.voter || '').trim();
      var choice = String(p.choice == null ? '' : p.choice).trim();
      if (!cols.votes || !voter || /[=;]/.test(voter) || (choice !== '' && !/^\d+$/.test(choice))) return { error: 'vote needs a voter and a choice' };
      var vrow = hubFindRow(sheet, cfg, cols, p.rowId);
      if (!vrow) return { error: CHANGED_MSG };
      var vcell = sheet.getRange(vrow, cols.votes);
      var votes = parseVotes(vcell.getValue());
      if (choice === '') delete votes[voter]; else votes[voter] = parseInt(choice, 10);
      vcell.setNumberFormat('@').setValue(plainText(encodeVotes(votes)));
      return { status: 'ok', value: encodeVotes(votes) };
    }
    // One name in or out of a list cell ("Ava;Mia"), done here inside
    // the lock so two devices tapping at once both count. `on` says which
    // way, so a double tap can't flip it back.
    if (action === 'toggle_member') {
      var field = p.field || '';
      var member = String(p.member || '').trim();
      if (!cfg.fields.hasOwnProperty(field) || !cols[field] || !member) return { error: 'toggle_member needs field and member' };
      var trow = hubFindRow(sheet, cfg, cols, p.rowId);
      if (!trow) return { error: CHANGED_MSG };
      var cell = sheet.getRange(trow, cols[field]);
      var names = String(cell.getValue() || '').split(';')
        .map(function (n) { return n.trim(); })
        .filter(function (n) { return n && n !== member; });
      if (p.on === 'true') names.push(member);
      cell.setNumberFormat('@').setValue(plainText(names.join(';')));
      return { status: 'ok', value: names.join(';') };
    }
    if (action === 'update' || action === 'delete') {
      var row = hubFindRow(sheet, cfg, cols, p.rowId);
      if (!row) return { error: CHANGED_MSG };
      if (action === 'update') hubSetFields(sheet, cols, cfg, row, fieldsOf(p));
      else sheet.deleteRow(row);
      return { status: 'ok' };
    }
    return { error: 'unknown action: ' + action };
  });
}

// ─────────────────────────────────────────────
//  GROCERY LIST — the Shopping tab's rows with On List = Yes
//  (Until December 2026 the list lived in its own Apps Script, which
//  answered without a session. It now goes through this script's
//  session gate like everything else.) Item names match regardless of
//  case, so adding "milk" puts "Milk" back on the list. Taking an item
//  off keeps its row (category, store, when it was bought), which is what
//  "Recently bought" in the app reads.
// ─────────────────────────────────────────────
function groceryList() {
  return hubRead('shopping')
    .filter(function (r) { return /^yes$/i.test(r.onList || ''); })
    .map(function (r) { return r.item; });
}
function groceryFind(name) {
  var want = String(name || '').trim().toLowerCase();
  var rows = hubRead('shopping');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].item || '').trim().toLowerCase() === want) return rows[i];
  }
  return null;
}
function groceryWrite(action, item) {
  item = String(item || '').trim();
  if (!item) return { error: 'item needed' };
  var found = groceryFind(item);
  var name = found ? found.item : item;
  if (action === 'add') {
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ssXXX");
    return hubWrite('shopping', 'upsert', { item: name, onList: 'Yes', purchased: '', addedAt: stamp });
  }
  if (action === 'delete') {
    if (!found || !/^yes$/i.test(found.onList || '')) return { status: 'ok' }; // already off the list
    return hubWrite('shopping', 'upsert', { item: name, onList: '' });
  }
  return { error: 'unknown grocery action: ' + action };
}

// ── One-time move from the old grocery script (run from the editor) ──
// 1. Project Settings → Script Properties → add OLD_GROCERY_URL = the old
//    grocery script's web app URL (the app's VITE_SCRIPT_GROCERY value)
// 2. previewGroceryImport — logs what would be added; changes nothing
// 3. importGroceryList    — adds each item not already on the list
// Safe to run again: items already on the list are skipped. Afterwards,
// delete OLD_GROCERY_URL and archive the old script's deployment.
function previewGroceryImport() { groceryImport_(true); }
function importGroceryList() { groceryImport_(false); }
function groceryImport_(dry) {
  var url = _props.getProperty('OLD_GROCERY_URL');
  if (!url) { Logger.log('Add the OLD_GROCERY_URL script property (the old grocery script\'s web app URL) first.'); return; }
  var d = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText());
  var old = (Array.isArray(d) ? d : (d && (d.items || d.result || d.data)) || [])
    .map(function (x) { return String(x || '').trim(); }).filter(Boolean);
  var have = groceryList().map(function (n) { return String(n).toLowerCase(); });
  var toAdd = old.filter(function (n) { return have.indexOf(n.toLowerCase()) === -1; });
  Logger.log((dry ? 'PREVIEW — nothing changed. ' : '') + 'Old list: ' + old.length + ' items; already on the new list: ' +
    (old.length - toAdd.length) + '; ' + (dry ? 'would add' : 'adding') + ': ' + toAdd.length);
  if (dry) return;
  toAdd.forEach(function (n) { groceryWrite('add', n); });
  Logger.log('Done. The new list has ' + groceryList().length + ' items.');
}

// ── One-time: give every existing record an ID (run from the editor) ──
// 1. Back up the spreadsheet (File → Make a copy, and a named version).
// 2. previewRecordIds — logs, per tab, how many rows need an ID and
//    anything that would stop it (something else in an ID column, two
//    rows with the same key). Changes nothing.
// 3. assignRecordIds  — fills in the IDs. For each tab it compares the
//    row count and every cell outside the ID column before and after,
//    and logs MATCH (or MISMATCH, which means: restore the backup).
// Safe to run again. IDs also fill in by themselves as tabs are read;
// this just does it all at once, with the check.
function previewRecordIds() { recordIds_(true); }
function assignRecordIds() { recordIds_(false); }

function recordIdTabs_() {
  var out = [];
  ['chores', 'bulletin'].concat(Object.keys(wishlistSheets_())).forEach(function (t) {
    var spec = idTabFor(t), sheet = getSheet(spec.sheet);
    if (sheet) out.push({ name: spec.sheet, sheet: sheet, spec: spec });
  });
  Object.keys(HUB_TABLES).forEach(function (t) {
    var cfg = hubCfg_(t), sheet = hubSheet(cfg, false);
    if (sheet) out.push({ name: cfg.sheet + ' (' + t + ')', sheet: sheet, hub: cfg });
  });
  return out;
}

// Each row as one line of text, leaving out the ID column (and trailing
// blanks, since adding a column widens every row). Read-only.
function tabRowsText_(sh, spec) {
  var last = sh.getLastRow(), width = sh.getLastColumn();
  if (!last || !width) return [];
  var vals = sh.getRange(1, 1, last, width).getDisplayValues();
  var skip = spec ? spec.col - 1 : vals[0].map(function (h) { return String(h).trim().toLowerCase(); }).indexOf('row id');
  var text = vals.map(function (r) {
    var cells = r.filter(function (_, i) { return i !== skip; });
    while (cells.length && cells[cells.length - 1] === '') cells.pop();
    return cells.join('\u001f');
  });
  while (text.length && text[text.length - 1] === '') text.pop();
  return text;
}

// Row count plus a fingerprint of every cell except the ID column
function tabFingerprint_(tab) {
  var text = tabRowsText_(tab.sheet, tab.spec);
  if (!text.length) return { rows: 0, digest: 'empty' };
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text.join('\u001e'), Utilities.Charset.UTF_8);
  return { rows: text.length, digest: bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 16) };
}

// ── Compare with a backup copy (read-only; changes neither spreadsheet) ──
// For checking a migration after the fact: every tab that has record IDs,
// as it is now, against the same tab in a copy made before the new script
// ran. ID columns are left out, so only real content counts. Anything the
// family added, edited or removed since the backup shows up as a
// difference too — the log lists those rows so they can be recognized.
// Paste the backup's spreadsheet ID below, run, then clear it again (this
// file is public).
function compareWithBackup() {
  var backupId = '';  // paste the backup spreadsheet's ID here, run, then clear
  if (!backupId) { Logger.log('Paste the backup spreadsheet ID into compareWithBackup first.'); return; }
  var backup = SpreadsheetApp.openById(backupId);
  var same = 0, differ = 0;
  recordIdTabs_().forEach(function (tab) {
    var name = tab.sheet.getName();
    var old = backup.getSheetByName(name);
    if (!old) { Logger.log(name + ': not in the backup (new since then?)'); differ++; return; }
    var now = tabRowsText_(tab.sheet, tab.spec), was = tabRowsText_(old, tab.spec);
    var head = name + ': ' + was.length + ' rows in the backup, ' + now.length + ' now';
    if (now.join('\u001e') === was.join('\u001e')) { Logger.log(head + ' — IDENTICAL apart from IDs'); same++; return; }
    differ++;
    // Rows in one and not the other (a moved row isn't a difference)
    var count = function (list) { var m = {}; list.forEach(function (t) { m[t] = (m[t] || 0) + 1; }); return m; };
    var inNow = count(now), inWas = count(was);
    var gone = [], added = [];
    was.forEach(function (t, i) { if (inNow[t]) inNow[t]--; else gone.push(i + 1); });
    now.forEach(function (t, i) { if (inWas[t]) inWas[t]--; else added.push(i + 1); });
    var show = function (rows, list) {
      return rows.slice(0, 8).map(function (r) { return 'row ' + r + ' "' + String(list[r - 1].split('\u001f')[0]).slice(0, 40) + '"'; }).join(', ') +
        (rows.length > 8 ? ' … and ' + (rows.length - 8) + ' more' : '');
    };
    Logger.log(head + ' — DIFFERENT. Only in the backup (removed or edited since): ' + (gone.length ? show(gone, was) : 'none') +
      '. Only now (added or edited since): ' + (added.length ? show(added, now) : 'none') + '.');
  });
  Logger.log(same + ' tab(s) identical, ' + differ + ' with differences — check that each difference is a change the family made.');
}

function recordIds_(dry) {
  var problems = 0;
  recordIdTabs_().forEach(function (tab) {
    var before = tabFingerprint_(tab);
    var records = 0, missing = 0, dupes = 0, notes = [];
    if (tab.spec) {
      var last = tab.sheet.getLastRow();
      var rows = last ? tab.sheet.getRange(1, 1, last, Math.max(tab.sheet.getLastColumn(), tab.spec.col)).getValues() : [];
      var seen = {};
      rows.forEach(function (r, i) {
        var id = String(r[tab.spec.col - 1] || '').trim();
        if (id && !isRecordId(id, tab.spec.prefix)) notes.push('row ' + (i + 1) + ' has other data in column ' + columnLetter(tab.spec.col));
        if (!tab.spec.has(r)) return;
        records++;
        if (!id) missing++; else if (seen[id]) dupes++;
        seen[id] = true;
      });
    } else {
      var cols = hubColumns(tab.sheet, tab.hub, false);
      var hr = hubRows(tab.sheet, tab.hub, cols), seenH = {}, keys = {};
      hr.forEach(function (r) {
        records++;
        if (!r.rowId) missing++; else if (seenH[r.rowId]) dupes++;
        if (r.rowId && !isRecordId(r.rowId, HUB_ID_PREFIX)) notes.push('row ' + r.id + ' has other data in the Row ID column');
        seenH[r.rowId] = true;
        if (tab.hub.key && r[tab.hub.key]) {
          if (keys[r[tab.hub.key]]) notes.push('rows ' + keys[r[tab.hub.key]] + ' and ' + r.id + ' are both "' + r[tab.hub.key] + '" — saving that one will be refused until one is removed');
          keys[r[tab.hub.key]] = r.id;
        }
      });
    }
    var line = tab.name + ': ' + records + ' records, ' + missing + ' without an ID, ' + dupes + ' sharing one';
    var blocked = notes.some(function (n) { return /other data/.test(n); });
    if (notes.length) line += '. NOTE: ' + notes.join('; ');
    if (blocked) { problems++; Logger.log(line + ' — SKIPPED: move that data first.'); return; }
    if (dry || (!missing && !dupes)) { Logger.log(line + (dry ? '' : ' — nothing to do')); return; }
    if (tab.spec) readWithIds(tab.sheet, tab.spec);
    else withLock(function () { hubFillIds(tab.sheet, tab.hub, hubIdColumns(tab.sheet, tab.hub)); });
    var after = tabFingerprint_(tab);
    var same = before.rows === after.rows && before.digest === after.digest;
    if (!same) problems++;
    Logger.log(line + ' — filled. Rows ' + before.rows + ' → ' + after.rows + ', content ' + before.digest + ' → ' + after.digest +
      (same ? ' — MATCH' : ' — MISMATCH: restore the backup and tell the developer'));
  });
  Logger.log((dry ? 'PREVIEW — nothing changed. ' : 'Done. ') + (problems ? problems + ' tab(s) need attention (see above).' : 'No problems.'));
}

// ─────────────────────────────────────────────
//  HELPER: Upcoming Saturday and Sunday as 'YYYY-MM-DD'
// ─────────────────────────────────────────────
function getWeekendDates() {
  var tz = Session.getScriptTimeZone();
  var today = new Date();
  var dow = today.getDay();
  var daysToSat = (6 - dow + 7) % 7;
  if (daysToSat === 0) daysToSat = 7;
  var sat = new Date(today);
  sat.setDate(today.getDate() + daysToSat);
  var sun = new Date(sat);
  sun.setDate(sat.getDate() + 1);
  return {
    saturday: Utilities.formatDate(sat, tz, 'yyyy-MM-dd'),
    sunday:   Utilities.formatDate(sun, tz, 'yyyy-MM-dd')
  };
}

// ─────────────────────────────────────────────
//  HELPER: read this-week sheet
// ─────────────────────────────────────────────
function isThisWeek_(type) {
  var m = /^(.+)_this_week$/.exec(type);
  return !!m && householdKids_().some(function (k) { return k.toLowerCase() === m[1]; });
}
function readThisWeek(tabName) {
  var sheet = getSheet(tabName);
  if (!sheet) return { current: '', history: [] };
  var rows = sheet.getDataRange().getValues();
  var current = '';
  var history = [];
  for (var i = 0; i < rows.length; i++) {
    var text = String(rows[i][0] || '').trim();
    if (!text) continue;
    var dateVal = rows[i][1];
    var dateStr = '';
    if (dateVal) {
      var d = new Date(dateVal);
      dateStr = !isNaN(d.getTime())
        ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'M/d/yyyy')
        : String(dateVal);
    }
    if (i === 0) current = text;
    else history.push({ text: text, date: dateStr });
  }
  return { current: current, history: history };
}

// ─────────────────────────────────────────────
//  HELPER: sessions (Google Sign-In gate)
// ─────────────────────────────────────────────
// Returns the verified email for a valid, unexpired session token, or null.
function checkSession(token) {
  if (!token) return null;
  var sheet = getSheet('Sessions');
  if (!sheet) return null; // Sessions tab not created yet — treat as no valid session
  var rows = sheet.getDataRange().getValues();
  var now = new Date();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === token) {
      var expiresAt = new Date(rows[i][3]);
      if (!isNaN(expiresAt.getTime()) && expiresAt > now) return rows[i][1];
      return null; // expired (still counts as "found", so stop scanning)
    }
  }
  return null;
}

// Issues a new session for a verified email. Returns { token, expiresAt }.
function createSession(email) {
  var sheet = getSheet('Sessions');
  if (!sheet) return null;
  var token   = Utilities.getUuid();
  var tz      = Session.getScriptTimeZone();
  var now     = new Date();
  var expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  var fmt     = "yyyy-MM-dd'T'HH:mm:ssXXX";
  try { pruneSessions(sheet, now); } catch (e) { /* tidying must never block a sign-in */ }
  sheet.appendRow([token, email, Utilities.formatDate(now, tz, fmt), Utilities.formatDate(expires, tz, fmt)]);
  return { token: token, expiresAt: Utilities.formatDate(expires, tz, fmt) };
}

// Expired sessions are removed whenever someone signs in, so the Sessions
// tab (read on every request) stays short. Only rows whose expiry date
// has passed go; an unreadable date is left alone. Removed bottom-up, so
// the row numbers still to check don't shift. Sheets won't delete a tab's
// only remaining row, so that one is emptied instead.
function pruneSessions(sheet, now) {
  var last = sheet.getLastRow();
  if (last < 1) return 0;
  var rows = sheet.getRange(1, 1, last, 4).getValues();
  var removed = 0;
  for (var i = rows.length - 1; i >= 0; i--) {
    var exp = new Date(rows[i][3]);
    if (!rows[i][0] || isNaN(exp.getTime()) || exp >= now) continue;
    if (sheet.getMaxRows() - sheet.getFrozenRows() > 1) sheet.deleteRow(i + 1);
    else sheet.getRange(i + 1, 1, 1, 4).clearContent();
    removed++;
  }
  return removed;
}

// ─────────────────────────────────────────────
//  HELPER: set new goal, shift current into history (max 3 past)
// ─────────────────────────────────────────────
function setThisWeek(tabName, newValue, previous) {
  var sheet = getSheet(tabName);
  if (!sheet) return;
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'M/d/yyyy');
  if (!newValue) {
    sheet.getRange(1, 1, 1, 2).setValues([['', '']]);
    return;
  }
  var lastRow = sheet.getLastRow();
  var existing = lastRow > 0 ? sheet.getRange(1, 1, lastRow, 2).getValues() : [];
  var newRows = [[plainText(newValue), today]];
  var prevText = existing.length > 0 ? String(existing[0][0] || '').trim() : '';
  if (prevText && prevText !== newValue) {
    newRows.push([plainText(prevText), existing[0][1] || '']);
  }
  for (var i = 1; i < existing.length && newRows.length < 4; i++) {
    var t = String(existing[i][0] || '').trim();
    if (t) newRows.push([plainText(t), existing[i][1]]);
  }
  sheet.clearContents();
  sheet.getRange(1, 1, newRows.length, 2).setValues(newRows);
}

// ─────────────────────────────────────────────
//  GET
// ─────────────────────────────────────────────
function doGet(e) {
  try { return getRead(e); }
  catch (err) { return serverError_(err); }
}

// ── Reads (Phase 0.5) ────────────────────────────────────────────────
// A read comes in by GET (older apps) or by POST with action=read (the
// session token then travels in the body, not the address). Either way:
// one session check, then readType_ does the reading.
//
// type=bundle answers several reads in one execution:
//   reads = JSON list of read requests, each { type, days?, start?, date? }
//   → { results: [ <answer of read 1>, … ], stamps: { table: ms } }
// Each answer is exactly what that read would have said on its own,
// including { error, code } — one failing read never fails the others.
// `stamps` says when each table last changed (see noteChange_); the app
// doesn't poll them yet.
var BUNDLE_MAX = 30;

function getRead(e) {
  if (!e || !e.parameter) return jsonOut({ error: 'No parameters' });

  // ── AUTH GATE ── every read requires a valid, unexpired session token.
  if (!checkSession(e.parameter.session)) {
    return jsonOut({ error: 'unauthorized', authRequired: true });
  }

  if ((e.parameter.type || '') === 'bundle') {
    var list;
    try { list = JSON.parse(e.parameter.reads || '[]'); } catch (err) { list = null; }
    if (!Array.isArray(list)) return json({ error: 'bundle needs reads (a list)' });
    if (list.length > BUNDLE_MAX) return json({ error: 'bundle holds at most ' + BUNDLE_MAX + ' reads' });
    var results = list.map(function (spec) {
      try {
        if (!spec || typeof spec.type !== 'string' || spec.type === 'bundle') return withErrorCode_({ error: 'unknown type: ' + (spec && spec.type) });
        var one = {};
        Object.keys(spec).forEach(function (k) { one[k] = String(spec[k]); });
        return withErrorCode_(JSON.parse(readType_({ parameter: one }).getContent()));
      } catch (err) {
        return { error: 'The sheet had a problem: ' + String(err && err.message || err), code: 'server' };
      }
    });
    return json({ results: results, stamps: readStamps_() });
  }
  return readType_(e);
}

function readType_(e) {
  var type = e.parameter.type || '';

  // ── CHORES ──
  if (type === 'chores') {
    var sheet = getSheet('Chores');
    var rows = readWithIds(sheet, ID_TABS.chores);
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r[0]) continue;
      var dueDateVal = r[3];
      var dueDateStr = '';
      if (dueDateVal) {
        var dd = new Date(dueDateVal);
        dueDateStr = !isNaN(dd.getTime())
          ? Utilities.formatDate(dd, Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : String(dueDateVal);
      }
      result.push({
        id:        i + 1,
        name:      r[0] || '',
        who:       r[1] || '',
        frequency: r[2] || '',
        dueDate:   dueDateStr,
        done:      r[4] === true || r[4] === 'TRUE' || r[4] === 1,
        notes:     r[6] || '',
        completedAt: r[7] || '',
        category:  r[8] || '',
        season:    r[9] || '',
        subtasks:  r[10] || '',
        scene:     r[11] || '',
        uid:       String(r[12] || '')
      });
    }
    return json(result);
  }

  // ── REMINDERS ──
  if (type === 'reminders') {
    var sheet = getSheet('Reminders');
    var rows = sheet.getDataRange().getValues();
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r[0]) continue;
      var dateVal = r[1];
      var dateStr = '';
      if (dateVal) {
        var d = new Date(dateVal);
        dateStr = !isNaN(d.getTime())
          ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : String(dateVal);
      }
      result.push({ id: i + 1, text: r[0] || '', date: dateStr });
    }
    return json(result);
  }

  // ── HOUSEHOLD (who and where; see "The household" above) ──
  if (type === 'household') return json(householdProfile_());

  // ── THIS WEEK (one per child) ──
  if (isThisWeek_(type)) return json(readThisWeek(type));

  // ── WISHLISTS (one per person) ──
  if (wishlistSheets_().hasOwnProperty(type)) {
    var sheet = getSheet(wishlistSheets_()[type]);
    if (!sheet) return json([]);
    var rows = readWithIds(sheet, idTabFor(type));
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i][0]) continue;
      result.push({ id: i + 1, text: rows[i][0] || '', uid: String(rows[i][1] || '') });
    }
    return json(result);
  }

  // ── MOVIES ──
  if (type === 'movies') {
    var sheet = getSheet('Movies');
    var rows = sheet.getDataRange().getValues();
    var result = [];
    for (var i = 1; i < rows.length; i++) {
      if (!rows[i][0]) continue;
      result.push({ id: i + 1, title: rows[i][0] || '', type: rows[i][1] || '', status: rows[i][2] || '' });
    }
    return json(result);
  }

  // ── BOOKS ──
  if (type === 'books') {
    var sheet = getSheet('Books');
    var rows = sheet.getDataRange().getValues();
    var result = [];
    for (var i = 1; i < rows.length; i++) {
      if (!rows[i][0]) continue;
      result.push({ id: i + 1, title: rows[i][0] || '', author: rows[i][1] || '', category: rows[i][2] || '' });
    }
    return json(result);
  }

  // ── MEAL IDEAS ──
  if (type === 'mealideas') {
    var m = mealSheetWithIds(); // fills in any missing Meal IDs first
    var rows = m.rows;
    var cols = m.cols;
    var result = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      if (cols.name == null || !r[cols.name]) continue;
      var item = { id: i + 1 };
      for (var key in MEAL_FIELDS) {
        item[key] = cols[key] == null ? '' : (r[cols[key]] === null ? '' : r[cols[key]]);
      }
      item.link = item.recipe; // older app builds read `link`
      result.push(item);
    }
    return json(result);
  }

  // ── TONIGHT'S DINNER (DinnerPlan tab) ──
  // ?type=dinner[&date=yyyy-MM-dd] → { date, name, recipeId, mealId } or { date }
  // ?type=dinner&start=yyyy-MM-dd&days=7 → one of those per day, in order
  if (type === 'dinner') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(e.parameter.start || '')) {
      var nDays = Math.min(Math.max(parseInt(e.parameter.days, 10) || 7, 1), 31);
      var dList = dinnerDates(e.parameter.start, nDays);
      var plans = getDinnerPlans(dList);
      return json(dList.map(function (d) { return plans[d] || { date: d }; }));
    }
    var dDate = e.parameter.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    return json(getDinnerPlan(dDate) || { date: dDate });
  }

  // ── BULLETIN ──
  if (type === 'bulletin') {
    var sheet = getSheet('Bulletin');
    var rows = readWithIds(sheet, ID_TABS.bulletin);
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i][0] && !rows[i][1]) continue;
      var dateVal = rows[i][2];
      var dateStr = '';
      if (dateVal) {
        var d = new Date(dateVal);
        dateStr = !isNaN(d.getTime())
          ? (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear()
          : String(dateVal);
      }
      var expires = rows[i][6];
      result.push({
        row:   i + 1,
        text:  rows[i][0] || '',
        who:   rows[i][1] || '',
        date:  dateStr,
        color: rows[i][3] || 'amber',
        kind:  rows[i][4] || '',
        pinned: rows[i][5] === true ? 'Yes' : String(rows[i][5] || ''),
        expires: expires instanceof Date ? Utilities.formatDate(expires, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(expires || ''),
        dismissed: rows[i][7] === true ? 'Yes' : String(rows[i][7] || ''),
        uid:   String(rows[i][8] || '')
      });
    }
    return json(result.reverse());
  }

  // ── WHERE AM I ──
  if (type === 'whereami') {
    var sheet = getSheet('WhereAmI');
    if (!sheet) return json({ error: 'WhereAmI tab not found' });
    var rows = sheet.getDataRange().getValues();
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      // Location (col B) is the only required field — Name (col A) is
      // intentionally optional now, so don't skip rows just because it's blank.
      if (!r[1]) continue;
      var dateStr = '';
      if (r[2]) {
        var d = new Date(r[2]);
        dateStr = !isNaN(d.getTime())
          ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : String(r[2]);
      }
      var endDateStr = '';
      if (r[4]) {
        var ed = new Date(r[4]);
        endDateStr = !isNaN(ed.getTime())
          ? Utilities.formatDate(ed, Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : String(r[4]);
      }
      result.push({
        id:       i + 1,
        name:     r[0] || '',
        location: r[1] || '',
        date:     dateStr,
        time:     r[3] || '',
        endDate:  endDateStr,
        phone:    r[5] || ''
      });
    }
    return json(result);
  }

  // ── FAMILY REMINDERS (Home tab) ──
  if (type === 'family_reminders') {
    var sheet = getSheet('FamilyReminders');
    if (!sheet) return json({ error: 'FamilyReminders tab not found' });
    var rows = sheet.getDataRange().getValues();
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r[0]) continue;
      var dateVal = r[1];
      var dateStr = '';
      if (dateVal) {
        var d = new Date(dateVal);
        dateStr = !isNaN(d.getTime())
          ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : String(dateVal);
      }
      result.push({ id: i + 1, text: r[0] || '', date: dateStr });
    }
    return json(result);
  }

  // ── WEEKEND (Sat + Sun lookups via Calendar API) ──
  if (type === 'weekend') {
    try {
      var tz       = Session.getScriptTimeZone();
      var weekend  = getWeekendDates();
      var satStart = new Date(weekend.saturday + 'T00:00:00');
      var sunEnd   = new Date(weekend.sunday   + 'T23:59:59');

      var resp = Calendar.Events.list(CALENDAR_ID, {
        timeMin:      satStart.toISOString(),
        timeMax:      sunEnd.toISOString(),
        singleEvents: true,
        orderBy:      'startTime',
        maxResults:   500
      });

      var satEvents = [];
      var sunEvents = [];
      (resp.items || []).forEach(function(ev) {
        var isAllDay = !ev.start.dateTime;
        var start, end;
        if (isAllDay) {
          start = ev.start.date;
          var ed = new Date(ev.end.date + 'T00:00:00');
          ed.setDate(ed.getDate() - 1); // Google all-day end is exclusive
          end = Utilities.formatDate(ed, tz, 'yyyy-MM-dd');
        } else {
          start = Utilities.formatDate(new Date(ev.start.dateTime), tz, 'yyyy-MM-dd');
          end   = Utilities.formatDate(new Date(ev.end.dateTime),   tz, 'yyyy-MM-dd');
        }
        if (start <= weekend.saturday && end >= weekend.saturday) satEvents.push({ summary: ev.summary || '' });
        if (start <= weekend.sunday   && end >= weekend.sunday)   sunEvents.push({ summary: ev.summary || '' });
      });

      return json({
        saturday: { date: weekend.saturday, events: satEvents },
        sunday:   { date: weekend.sunday,   events: sunEvents }
      });
    } catch (err) {
      return serverError_(err, 'Weekend fetch error');
    }
  }

  // ── GROCERY LIST ── ?type=grocery → ["Milk", …]
  if (type === 'grocery') {
    try { return json(groceryList()); }
    catch (err) { return serverError_(err, 'grocery read error'); }
  }

  // ── HUB TABLES (wrestling, packing, adventures, Sunday plans, crafts) ──
  if (HUB_TABLES.hasOwnProperty(type)) {
    try { return json(hubRead(type)); }
    catch (err) { return serverError_(err, type + ' read error'); }
  }

  // ── UPCOMING (N-day window via Calendar API) ──
  if (type === 'upcoming') {
    try {
      var numDays = parseInt(e.parameter.days || '31', 10);
      return json(getUpcomingDays(numDays));
    } catch (err) {
      return serverError_(err, 'Upcoming fetch error');
    }
  }

  return json({ error: 'unknown type: ' + type });
}

// Shared by doGet's 'upcoming' branch above and sendDailyDigest() below —
// both need "the next N days, bucketed by date" from the same calendar,
// so this is the one place that logic lives. Returns
// [{ date: 'yyyy-MM-dd', events: [{ summary, location, startTime,
// endTime, isAllDay }] }, ...], one entry per day starting today.
function getUpcomingDays(numDays) {
  var tz       = Session.getScriptTimeZone();
  var today    = new Date(); today.setHours(0, 0, 0, 0);
  var end      = new Date(today); end.setDate(end.getDate() + numDays);
  var todayStr = Utilities.formatDate(today, tz, 'yyyy-MM-dd');
  var endStr   = Utilities.formatDate(end,   tz, 'yyyy-MM-dd');

  var resp = Calendar.Events.list(CALENDAR_ID, {
    timeMin:      today.toISOString(),
    timeMax:      end.toISOString(),
    singleEvents: true,
    orderBy:      'startTime',
    maxResults:   2500
  });

  var byDate = {};
  (resp.items || []).forEach(function(ev) {
    var isAllDay = !ev.start.dateTime;
    var startDate, endDate, startTime = null, endTime = null;

    if (isAllDay) {
      startDate = ev.start.date;
      var ed = new Date(ev.end.date + 'T00:00:00');
      ed.setDate(ed.getDate() - 1); // Google all-day end is exclusive
      endDate = Utilities.formatDate(ed, tz, 'yyyy-MM-dd');
    } else {
      var sd  = new Date(ev.start.dateTime);
      var edt = new Date(ev.end.dateTime);
      startDate = Utilities.formatDate(sd,  tz, 'yyyy-MM-dd');
      endDate   = Utilities.formatDate(edt, tz, 'yyyy-MM-dd');
      startTime = Utilities.formatDate(sd,  tz, 'h:mm a');
      endTime   = Utilities.formatDate(edt, tz, 'h:mm a');
    }

    var cursor = new Date(startDate + 'T00:00:00');
    var evEnd  = new Date(endDate   + 'T00:00:00');
    while (cursor <= evEnd) {
      var ds = Utilities.formatDate(cursor, tz, 'yyyy-MM-dd');
      if (ds >= todayStr && ds < endStr) {
        if (!byDate[ds]) byDate[ds] = [];
        byDate[ds].push({
          // Stable per event (and per occurrence of a recurring one) —
          // the Wrestling board keys its hub details to it
          id:        ev.id || '',
          summary:   ev.summary || '',
          location:  ev.location || '',
          startTime: startTime,
          endTime:   endTime,
          isAllDay:  isAllDay
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  });

  var days = [];
  for (var i = 0; i < numDays; i++) {
    var d = new Date(today); d.setDate(d.getDate() + i);
    var ds = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    days.push({ date: ds, events: byDate[ds] || [] });
  }
  return days;
}

// ─────────────────────────────────────────────
//  POST
// ─────────────────────────────────────────────
function doPost(e) {
  // A crash anywhere (or the lock not coming free in time) still answers
  // in the usual shape; nothing was saved, so the app may send it again
  try { return postRequest_(e); }
  catch (err) { return serverError_(err); }
}

function postRequest_(e) {
  if (!e || !e.parameter) return jsonOut({ error: 'No parameters' });
  var p = e.parameter;
  var type   = p.type   || '';
  var action = p.action || '';

  // ── TOKEN VERIFICATION (auth flow) — the one action exempt from the
  //    session gate below, since this is how a session gets created. ──
  if (type === 'verify_token') {
    var token = p.token || '';
    if (!token) return jsonOut({ authorized: false, error: 'No token' });
    if (!CLIENT_ID) return jsonOut({ authorized: false, error: 'CLIENT_ID script property not set (see header comment).' });
    try {
      var res = UrlFetchApp.fetch(
        'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token),
        { muteHttpExceptions: true }
      );
      var info = JSON.parse(res.getContentText());
      if (info.error) return jsonOut({ authorized: false, error: info.error });
      var email = (info.email || '').toLowerCase();
      // aud: the token must have been issued to this app's client ID, not
      // to some other site the same person signed in to.
      if (info.aud !== CLIENT_ID) return jsonOut({ authorized: false, error: 'Sign-in was made for a different app.' });
      var authorized = info.email_verified === 'true' && ALLOWED_EMAILS.includes(email);
      if (!authorized) return jsonOut({ authorized: false, email: email });
      var session = createSession(email);
      if (!session) return jsonOut({ authorized: false, error: 'Sessions tab not found — create it first (see header comment).' });
      return jsonOut({ authorized: true, email: email, session: session.token, expiresAt: session.expiresAt });
    } catch (err) {
      return jsonOut({ authorized: false, error: err.message });
    }
  }

  // ── READS BY POST ── no lock, nothing written; getRead checks the session
  if (action === 'read') return getRead(e);

  // ── AUTH GATE ── every other POST requires a valid, unexpired session.
  if (!checkSession(p.session)) {
    return jsonOut({ error: 'unauthorized', authRequired: true });
  }

  // One lock for the whole write; a retried add is answered once
  return withLock(function () {
    var out = requestOnce(p, function () { return postWrite(p, type, action); });
    try { noteChange_(type, out); } catch (err) { /* a stamp must never fail a save */ }
    return out;
  });
}

// ── "Last changed" stamps (Phase 0.5) ────────────────────────────────
// Each saved write stamps its table with the time, kept as one Script
// Property ("chg": { table: ms }). A bundled read hands the stamps back, so
// an app can later ask "has anything changed?" without reading the tables.
// Written now, not polled yet. Called inside the write lock, so two writes
// can't overwrite each other's stamp. Failed writes don't stamp.
function noteChange_(type, out) {
  var parsed = null;
  try { parsed = JSON.parse(out.getContent()); } catch (err) { return; }
  if (!parsed || parsed.error) return;
  var table = type === 'grocery' ? 'shopping' : type;
  if (!table || table === 'verify_token') return;
  var stamps = readStamps_();
  stamps[table] = Date.now();
  PropertiesService.getScriptProperties().setProperty('chg', JSON.stringify(stamps));
}
function readStamps_() {
  try {
    var o = JSON.parse(PropertiesService.getScriptProperties().getProperty('chg') || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch (err) { return {}; }
}

function postWrite(p, type, action) {
  // ── CHORES ──
  if (type === 'chores') {
    var sheet = getSheet('Chores');
    var cRows = readWithIds(sheet, ID_TABS.chores);
    if (action === 'add') {
      // Column F (old Weight) is left blank so Notes/CompletedAt stay in G/H
      var tid = newRecordId('T', takenIds(cRows, 13));
      sheet.appendRow([plainText(p.name || ''), plainText(p.who || ''), plainText(p.frequency || ''), plainText(p.dueDate || ''), false, '', plainText(p.notes || ''), '',
        plainText(p.category || ''), plainText(p.season || ''), plainText(p.subtasks || ''), plainText(p.scene || ''), tid]);
      return json({ status: 'ok', uid: tid });
    }
    // Which task: by its ID only (no ID → refused; the app must reload)
    var row = rowForWrite(cRows, ID_TABS.chores, p.uid);
    if (!row && ['update', 'toggle', 'delete'].indexOf(action) !== -1) return json({ error: CHANGED_MSG });
    if (action === 'update') {
      if (row > 0) {
        // Only the fields sent change, so two people editing different
        // parts of one task both keep their change
        if (p.name !== undefined) sheet.getRange(row, 1).setValue(plainText(p.name || ''));
        if (p.who !== undefined) sheet.getRange(row, 2).setValue(plainText(p.who || ''));
        if (p.frequency !== undefined) sheet.getRange(row, 3).setValue(plainText(p.frequency || ''));
        if (p.dueDate !== undefined) sheet.getRange(row, 4).setValue(plainText(p.dueDate || ''));
        if (p.notes !== undefined) sheet.getRange(row, 7).setValue(plainText(p.notes || ''));
        var extra = { category: 9, season: 10, subtasks: 11, scene: 12 };
        for (var ek in extra) if (p[ek] !== undefined) sheet.getRange(row, extra[ek]).setNumberFormat('@').setValue(plainText(p[ek] || ''));
      }
      return json({ status: 'ok' });
    }
    if (action === 'toggle') {
      if (row > 0) {
        var isNowDone = p.done === 'true';
        sheet.getRange(row, 5).setValue(isNowDone);
        // Stamp CompletedAt when marked done, clear it if un-checked — powers
        // the "recently completed" feed (sorted by this column).
        // Include the zone offset (XXX) — without it, a browser in a
        // different timezone than the script would misread "recently
        // completed" times, same fix already applied to session ExpiresAt.
        sheet.getRange(row, 8).setValue(
          isNowDone ? Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ssXXX") : ''
        );
      }
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── REMINDERS ──
  if (type === 'reminders') {
    var sheet = getSheet('Reminders');
    if (action === 'add') {
      sheet.appendRow([plainText(p.text || ''), plainText(p.date || '')]);
      return json({ status: 'ok' });
    }
    if (action === 'update') {
      var row = parseInt(p.idx);
      if (row > 0) {
        sheet.getRange(row, 1).setValue(plainText(p.text || ''));
        sheet.getRange(row, 2).setValue(plainText(p.date || ''));
      }
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── THIS WEEK (one per child) ──
  if (isThisWeek_(type)) {
    if (action === 'set') {
      setThisWeek(type, p.value || '', p.previous || '');
      return json({ status: 'ok' });
    }
    if (action === 'delete_history') {
      var row = parseInt(p.row);
      if (row > 1) getSheet(type).deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── WISHLISTS (one per person) ──
  if (wishlistSheets_().hasOwnProperty(type)) {
    var sheet = action === 'add' ? getOrCreateWishlistSheet(type) : getSheet(wishlistSheets_()[type]);
    if (!sheet) return json({ error: wishlistSheets_()[type] + ' tab not found' });
    var wSpec = idTabFor(type);
    var wRows = readWithIds(sheet, wSpec);
    if (action === 'add') {
      var wid = newRecordId('W', takenIds(wRows, 2));
      sheet.appendRow([plainText(p.text || ''), wid]);
      return json({ status: 'ok', uid: wid });
    }
    var wRow = rowForWrite(wRows, wSpec, p.uid);
    if (!wRow && (action === 'update' || action === 'delete')) return json({ error: CHANGED_MSG });
    if (action === 'update') {
      sheet.getRange(wRow, 1).setValue(plainText(p.text || ''));
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      sheet.deleteRow(wRow);
      return json({ status: 'ok' });
    }
  }

  // ── MOVIES ──
  if (type === 'movies') {
    var sheet = getSheet('Movies');
    if (action === 'add') {
      sheet.appendRow([plainText(p.title || ''), plainText(p.mediaType || 'Movie'), '']);
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── BOOKS ──
  if (type === 'books') {
    var sheet = getSheet('Books');
    if (action === 'add') {
      sheet.appendRow([plainText(p.title || ''), plainText(p.author || ''), '']);
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── MEAL IDEAS ──
  if (type === 'mealideas') {
    var m = mealSheetWithIds();
    var sheet = m.sheet;
    var width = sheet.getLastColumn();
    var cols = m.cols;
    // Which row: by Meal ID only (since Phase 0.4 a row number alone is
    // refused). Not found → -1, and the edit is refused, never guessed.
    var targetRow = function () { return mealRowById(m, p.mealId); };
    if (action === 'add') {
      var newRow = [];
      for (var c = 0; c < width; c++) newRow.push('');
      mealApplyParams(newRow, cols, p);
      var newId = cols.mealId != null ? newMealId(m.taken) : '';
      if (newId) newRow[cols.mealId] = newId;
      sheet.appendRow(newRow);
      return json({ status: 'ok', mealId: newId });
    }
    if (action === 'update') {
      var row = targetRow();
      if (!(row > 1)) return json({ error: CHANGED_MSG });
      // Read-modify-write: only the fields the app sent change, so
      // columns the app doesn't edit are never blanked.
      var range = sheet.getRange(row, 1, 1, width);
      var current = range.getValues()[0];
      current = plainRow(current); // cells read back stay text
      mealApplyParams(current, cols, p);
      range.setValues([current]);
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = targetRow();
      if (!(row > 1)) return json({ error: CHANGED_MSG });
      sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── WHERE AM I ──
  if (type === 'whereami') {
    var sheet = getSheet('WhereAmI');
    if (!sheet) return json({ error: 'WhereAmI tab not found' });
    if (action === 'add') {
      sheet.appendRow([plainText(p.name || ''), plainText(p.location || ''), plainText(p.date || ''), plainText(p.time || ''), plainText(p.endDate || ''), plainText(p.phone || '')]);
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── FAMILY REMINDERS (Home tab) ──
  if (type === 'family_reminders') {
    var sheet = getSheet('FamilyReminders');
    if (!sheet) return json({ error: 'FamilyReminders tab not found' });
    if (action === 'add') {
      sheet.appendRow([plainText(p.text || ''), plainText(p.date || '')]);
      return json({ status: 'ok' });
    }
    if (action === 'update') {
      var row = parseInt(p.idx);
      if (row > 0) {
        sheet.getRange(row, 1).setValue(plainText(p.text || ''));
        sheet.getRange(row, 2).setValue(plainText(p.date || ''));
      }
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── TONIGHT'S DINNER (DinnerPlan tab) ──
  // action=set: date, name, mealId (+ recipeId = row, for older builds)
  // action=clear: date
  if (type === 'dinner') {
    var dDate = String(p.date || '').trim() ||
      Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dDate)) return json({ error: 'bad date' });
    if (action === 'set' && String(p.name || '').trim()) {
      setDinnerPlan(dDate, String(p.name).trim(), p.recipeId || '', String(p.mealId || '').trim());
      return json({ status: 'ok' });
    }
    if (action === 'clear') {
      clearDinnerPlan(dDate);
      return json({ status: 'ok' });
    }
  }

  // ── GROCERY LIST ── action=add|delete, item
  if (type === 'grocery') {
    try { return json(groceryWrite(action, p.item)); }
    catch (err) { return serverError_(err, 'grocery write error'); }
  }

  // ── CALENDAR EVENT (the Add button) ──
  if (type === 'calendar_event' && action === 'add') {
    try { return json(addCalendarEvent_(p)); }
    catch (err) { return serverError_(err, 'calendar write error'); }
  }

  // ── HUB TABLES ──
  if (HUB_TABLES.hasOwnProperty(type)) {
    try { return json(hubWrite(type, action, p)); }
    catch (err) { return serverError_(err, type + ' write error'); }
  }

  // ── BULLETIN ──
  if (type === 'bulletin') {
    var sheet = getSheet('Bulletin');
    var bRows = readWithIds(sheet, ID_TABS.bulletin);
    if (action === 'add') {
      var dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'M/d/yyyy');
      var nid = newRecordId('N', takenIds(bRows, 9));
      sheet.appendRow([plainText(p.text || ''), plainText(p.who || 'Someone'), dateStr, plainText(p.color || 'amber'),
        plainText(p.kind || 'Note'), plainText(p.pinned || ''), plainText(p.expires || ''), '', nid]);
      return json({ status: 'ok', uid: nid });
    }
    // Which note: by its ID only (no ID → refused; the app must reload)
    var bRow = rowForWrite(bRows, ID_TABS.bulletin, p.uid);
    if (!bRow && ['update', 'dismiss', 'delete'].indexOf(action) !== -1) return json({ error: CHANGED_MSG });
    // Edit a note (only the fields sent change), or dismiss it: a dismissed
    // note stays in the sheet but leaves the board
    if (action === 'update' || action === 'dismiss') {
      if (action === 'dismiss') { sheet.getRange(bRow, 8).setValue('Yes'); return json({ status: 'ok' }); }
      var bCols = { text: 1, who: 2, kind: 5, pinned: 6, expires: 7 };
      for (var bk in bCols) if (p[bk] !== undefined) sheet.getRange(bRow, bCols[bk]).setNumberFormat('@').setValue(plainText(String(p[bk])));
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      sheet.deleteRow(bRow);
      return json({ status: 'ok' });
    }
  }

  return json({ error: 'unhandled: ' + type + '/' + action });
}

// A new event on the family calendar. date is yyyy-MM-dd; start and end are
// HH:mm in the script's time zone. No start = all day. No end = one hour.
function addCalendarEvent_(p) {
  var title = String(p.title || '').trim().slice(0, 200);
  var date = String(p.date || '');
  var start = String(p.start || ''), end = String(p.end || '');
  var TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  // Date.UTC is only used for calendar arithmetic, so no time zone applies
  var parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  var at = parts ? Date.UTC(+parts[1], +parts[2] - 1, +parts[3]) : NaN;
  if (!title) return { error: 'Give the event a title' };
  if (isNaN(at) || new Date(at).toISOString().slice(0, 10) !== date) return { error: 'Pick a date' };
  if (start && !TIME.test(start)) return { error: 'That start time isn’t a time' };
  if (end && (!start || !TIME.test(end) || end <= start)) return { error: 'The end must be after the start' };
  var nextDay = new Date(at + 864e5).toISOString().slice(0, 10);
  var event = { summary: title };
  if (!start) {
    event.start = { date: date };
    event.end = { date: nextDay };
  } else {
    var tz = Session.getScriptTimeZone();
    var endDate = date;
    if (!end) {
      var hour = +start.slice(0, 2) + 1;
      if (hour === 24) endDate = nextDay;
      end = ('0' + (hour % 24)).slice(-2) + start.slice(2);
    }
    event.start = { dateTime: date + 'T' + start + ':00', timeZone: tz };
    event.end = { dateTime: endDate + 'T' + end + ':00', timeZone: tz };
  }
  var made = Calendar.Events.insert(event, CALENDAR_ID);
  return { status: 'ok', id: made && made.id || '' };
}

function listMyCalendars() {
  var cals = CalendarApp.getAllCalendars();
  cals.forEach(function(c) {
    Logger.log(c.getId() + ' | ' + c.getName());
  });
}

// ═══════════════════════════════════════════════════════════════
//  DAILY DIGEST EMAIL
//  See the header comment at the top of this file for one-time setup.
// ═══════════════════════════════════════════════════════════════

// Mirrors src/utils/calendar.js on the frontend (EVENT_PEOPLE,
// SPORTS_KEYWORDS, ERRAND_RE, parsePersonEvent, classifyEvent) so a "Ava - Dentist
// Appointment" event reads the same way in the email as it does on the
// At A Glance page — kid name pulled out as a badge, sport keyword
// flagged. Kept in sync by hand; there's no code sharing between an
// Apps Script project and the Vite frontend.
var DIGEST_SPORTS_KEYWORDS = [
  'tournament', 'meet', 'match', 'practice', 'wrestling', 'game',
  'scrimmage', 'tryout', 'competition', 'qualifier', 'regional',
  'championship', 'dual'
];
var DIGEST_SPORTS_RE = new RegExp(
  '\\b(?:' + DIGEST_SPORTS_KEYWORDS.join('|') + ')(?:e?s)?\\b', 'i'
);

// Errands for a sports event ("Pick up Ava from practice") aren't the
// event itself — see calendar.js's ERRAND_RE.
var DIGEST_ERRAND_RE = /^\s*(?:pick[\s-]*up|drop[\s-]*off|drive|take|bring|get)\b/i;

function digestHasSportsKeyword(text) {
  var t = String(text || '');
  return DIGEST_SPORTS_RE.test(t) && !DIGEST_ERRAND_RE.test(t);
}

function digestParsePersonEvent(summary, name) {
  var re = new RegExp('^\\s*' + name + "(?:['’]s)?\\b\\s*(?:[-:–—|]\\s*)?(.+)$", 'i');
  var m = String(summary || '').match(re);
  return m ? m[1].trim() : null;
}

// Kid's name anywhere in the title, as a whole word ("Pick up Ava",
// "Meet - Ava") — see calendar.js's mentionsPerson.
function digestMentionsPerson(summary, name) {
  return new RegExp('\\b' + name + '\\b', 'i').test(String(summary || ''));
}

// Returns { isSports, person, title } — see calendar.js's classifyEvent.
// Exactly one person named anywhere → their badge; none or several (a
// joint event) → no badge, full title.
function digestClassifyEvent(summary) {
  var raw = String(summary || '').trim();
  var mentioned = householdNames_().filter(function (k) { return digestMentionsPerson(raw, k); });
  if (mentioned.length !== 1) {
    return { isSports: digestHasSportsKeyword(raw), person: null, title: raw };
  }
  var person = mentioned[0];
  // "Ava - Dentist" drops the prefix; "Pick up Ava" stays as written;
  // "Mom's birthday" → "Birthday"
  var stripped = digestParsePersonEvent(raw, person);
  var title = stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : raw;
  // Errand check on both the full and the stripped title — see calendar.js
  return { isSports: digestHasSportsKeyword(raw) && !DIGEST_ERRAND_RE.test(title), person: person, title: title };
}

// Same hex values as src/styles/tokens.css (--person-*), so the email's
// name badges match the app's colors instead of picking their own palette.
var DIGEST_KID_COLORS = ['#f5b8ce', '#87ceeb'];
function digestPersonColor_(name) {
  if (name === 'Mom') return '#c3a6f0';
  if (name === 'Dad') return '#f0a868';
  var i = householdKids_().indexOf(name);
  return i < 0 ? undefined : DIGEST_KID_COLORS[i % DIGEST_KID_COLORS.length];
}

// App's actual dark palette (src/styles/tokens.css) — kept in sync by
// hand since this GAS project can't import the frontend's CSS. This is
// what makes the digest read as a snip of the real app instead of a
// generic email template: same background/surface/border/accent/text
// colors the At A Glance page itself uses.
var DIGEST_COLORS = {
  bg:      '#0f1117',
  surface: '#181c27',
  border:  '#2a3045',
  accent:  '#e8b86d',
  accent6: '#88c9a8', // sports green — matches the 7-day strip's sport pills
  text:    '#e8eaf0',
  muted:   '#8891a8'
};
var DIGEST_FONT = "-apple-system,'Segoe UI',Roboto,sans-serif";

function digestEscapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ── Reminders for the digest ─────────────────────────────────────────
// FamilyReminders falling on any of `dates` (yyyy-MM-dd, today first).
// Anything dated before today that's still on the list folds into today,
// so nothing silently falls off the radar. Personal per-kid reminders are
// deliberately excluded — this is a family-wide email.
// Returns { 'yyyy-MM-dd': ['text', …], … } with a key for every date.
function getDigestReminders(dates) {
  var out = {};
  for (var i = 0; i < dates.length; i++) out[dates[i]] = [];
  var sheet = getSheet('FamilyReminders');
  if (!sheet) return out;
  var tz = Session.getScriptTimeZone();
  var rows = sheet.getDataRange().getValues();
  for (var r = 0; r < rows.length; r++) {
    var text = String(rows[r][0] || '').trim();
    var dateVal = rows[r][1];
    if (!text || !dateVal) continue;
    var d = new Date(dateVal);
    if (isNaN(d.getTime())) continue;
    var ds = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    if (ds < dates[0]) out[dates[0]].push(text);
    else if (out[ds]) out[ds].push(text);
  }
  return out;
}

// ── Today's weather (same National Weather Service forecast the app's
//    top bar uses — see src/hooks/useWeather.js) ──────────────────────
// Needs the WEATHER_LAT / WEATHER_LON script properties (the same values
// as VITE_WEATHER_LAT / VITE_WEATHER_LON in the app's .env). Returns
// { high, low, condition, icon } or null if unset or NWS is unreachable,
// in which case the email simply leaves the weather line out.
var DIGEST_NWS_HEADERS = { 'User-Agent': 'HomeBaseApp (home-base)' };

function digestWeatherIcon(shortForecast) {
  var f = String(shortForecast || '').toLowerCase();
  if (/thunder/.test(f))                   return '⛈️';
  if (/snow|blizzard/.test(f))             return '🌨️';
  if (/rain|showers|sleet|freezing/.test(f)) return '🌧️';
  if (/drizzle/.test(f))                   return '🌦️';
  if (/fog|haze|smoke/.test(f))            return '🌫️';
  if (/windy|breezy/.test(f))              return '💨';
  if (/mostly cloudy|partly cloudy/.test(f)) return '⛅';
  if (/overcast|cloudy/.test(f))           return '☁️';
  if (/mostly sunny|partly sunny/.test(f)) return '🌤️';
  if (/sunny|clear/.test(f))               return '☀️';
  return '🌡️';
}

function getDigestWeather(dateStr) {
  var lat = _props.getProperty('WEATHER_LAT');
  var lon = _props.getProperty('WEATHER_LON');
  if (!lat || !lon) return null;
  try {
    var opts = { headers: DIGEST_NWS_HEADERS, muteHttpExceptions: true };
    var points = JSON.parse(UrlFetchApp.fetch('https://api.weather.gov/points/' + lat + ',' + lon, opts).getContentText());
    var url = points.properties && points.properties.forecast;
    if (!url) return null;
    var fx = JSON.parse(UrlFetchApp.fetch(url, opts).getContentText());
    var periods = (fx.properties && fx.properties.periods) || [];
    var w = {};
    // NWS splits each day into a daytime (high) and night (low) period
    for (var i = 0; i < periods.length; i++) {
      var p = periods[i];
      if (String(p.startTime).slice(0, 10) !== dateStr) continue;
      if (p.isDaytime) { w.high = p.temperature; w.condition = p.shortForecast; }
      else { w.low = p.temperature; if (!w.condition) w.condition = p.shortForecast; }
    }
    if (w.high == null && w.low == null) return null;
    w.icon = digestWeatherIcon(w.condition);
    return w;
  } catch (e) {
    Logger.log('getDigestWeather: ' + e);
    return null;
  }
}

// ── Tonight's dinner (the Bulletin board's "Tonight's Dinner" line) ──
// From the DinnerPlan tab (the week planner on the Recipes tab). Returns
// the meal name, or null (line left out).
function getDigestDinner(dateStr) {
  try {
    var planned = getDinnerPlan(dateStr);
    return planned ? planned.name : null;
  } catch (e) {
    Logger.log('getDigestDinner (DinnerPlan): ' + e);
    return null;
  }
}

// ── Shared bits of markup ────────────────────────────────────────────
function digestPersonBadgeHtml(person, size) {
  if (!person) return '';
  return '<span style="display:inline-block;font-size:' + (size || 11) + 'px;font-weight:700;' +
    'text-transform:uppercase;letter-spacing:0.04em;color:' + (digestPersonColor_(person) || DIGEST_COLORS.muted) +
    ';margin-right:6px;">' + digestEscapeHtml(person) + '</span>';
}

function digestTableHtml(rows) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ' +
    'style="width:100%;border-collapse:collapse;">' + rows + '</table>';
}

// One <tr> per event — time, person badge, sport medal (with the same
// green accent-edge treatment the 7-day strip uses for sports), title,
// location. The last row in a list drops its bottom border.
function digestEventRowHtml(ev, i, arr) {
  var c = DIGEST_COLORS;
  var cls = digestClassifyEvent(ev.summary);
  var when = ev.isAllDay ? 'All day' : (ev.startTime || '');
  var rowBorder = i === arr.length - 1 ? '' : ('border-bottom:1px solid ' + c.border + ';');
  var medal = cls.isSports ? '🏅 ' : '';
  var location = ev.location
    ? '<div style="font-size:12px;color:' + c.muted + ';margin-top:2px;">' + digestEscapeHtml(ev.location) + '</div>'
    : '';
  var sportAccent = cls.isSports
    ? 'border-left:2px solid ' + c.accent6 + ';background:rgba(136,201,168,0.08);'
    : '';
  return '' +
    '<tr>' +
      '<td style="padding:10px 0;' + rowBorder + 'width:76px;' +
        'font-size:12px;color:' + c.muted + ';vertical-align:top;white-space:nowrap;">' +
        digestEscapeHtml(when) +
      '</td>' +
      '<td style="padding:10px 0 10px 12px;' + rowBorder + sportAccent +
        'font-size:14px;color:' + c.text + ';">' +
        digestPersonBadgeHtml(cls.person) + medal + digestEscapeHtml(cls.title) + location +
      '</td>' +
    '</tr>';
}

// A day's reminders, under their own small "Reminders" label so they
// never read as calendar events.
function digestRemindersHtml(reminders) {
  var c = DIGEST_COLORS;
  if (!reminders || !reminders.length) return '';
  var rows = reminders.map(function (text, i) {
    var rowBorder = i === reminders.length - 1 ? '' : ('border-bottom:1px solid ' + c.border + ';');
    return '<tr>' +
      '<td style="padding:8px 0;' + rowBorder + 'width:22px;font-size:13px;vertical-align:top;">📌</td>' +
      '<td style="padding:8px 0 8px 4px;' + rowBorder + 'font-size:14px;color:' + c.text + ';">' +
        digestEscapeHtml(text) + '</td>' +
    '</tr>';
  }).join('');
  return '' +
    '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed ' + c.border + ';' +
      'font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:' + c.accent + ';">' +
      'Reminders</div>' +
    digestTableHtml(rows);
}

// One section of the main tile ("Today" / "Tomorrow"): label, date,
// events (or "Nothing on the calendar"), then that day's reminders.
function digestDaySectionHtml(label, day, reminders) {
  var c = DIGEST_COLORS;
  var tz = Session.getScriptTimeZone();
  var dateLabel = Utilities.formatDate(new Date(day.date + 'T00:00:00'), tz, 'EEEE, MMMM d');
  var events = (day.events && day.events.length)
    ? digestTableHtml(day.events.map(digestEventRowHtml).join(''))
    : '<div style="padding:8px 0;color:' + c.muted + ';font-style:italic;font-size:13px;">Nothing on the calendar</div>';
  return '' +
    '<div style="padding:16px 18px;">' +
      '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;' +
        'color:' + c.muted + ';margin-bottom:2px;">' + label + '</div>' +
      '<div style="font-size:13px;color:' + c.muted + ';margin-bottom:6px;">' + dateLabel + '</div>' +
      events +
      digestRemindersHtml(reminders) +
    '</div>';
}

// The "This Week" look-ahead: one compact row per day that has anything on it —
// events as "MIA Piano recital · 4:00 PM", reminders pinned. Smaller and
// dimmer than the main tile on purpose; it's a heads-up, not the focus.
function digestWeekAheadHtml(days, remindersByDate) {
  var c = DIGEST_COLORS;
  var tz = Session.getScriptTimeZone();
  var busy = [];
  days.forEach(function (day) {
    var lines = [];
    (day.events || []).forEach(function (ev) {
      var cls = digestClassifyEvent(ev.summary);
      var time = ev.isAllDay ? '' : ' <span style="color:' + c.muted + ';">· ' + digestEscapeHtml(ev.startTime || '') + '</span>';
      lines.push(digestPersonBadgeHtml(cls.person, 10) + (cls.isSports ? '🏅 ' : '') + digestEscapeHtml(cls.title) + time);
    });
    (remindersByDate[day.date] || []).forEach(function (text) {
      lines.push('📌 ' + digestEscapeHtml(text));
    });
    if (lines.length) busy.push({ date: day.date, lines: lines });
  });
  if (!busy.length) {
    return '<div style="padding:6px 0;color:' + c.muted + ';font-style:italic;font-size:13px;">Nothing else on the calendar this week.</div>';
  }
  return digestTableHtml(busy.map(function (b, i) {
    var rowBorder = i === busy.length - 1 ? '' : ('border-bottom:1px solid ' + c.border + ';');
    return '<tr>' +
      '<td style="padding:7px 0;' + rowBorder + 'width:62px;vertical-align:top;' +
        'font-size:12px;font-weight:700;color:' + c.muted + ';white-space:nowrap;">' +
        Utilities.formatDate(new Date(b.date + 'T00:00:00'), tz, 'EEE d') +
      '</td>' +
      '<td style="padding:7px 0 7px 8px;' + rowBorder + 'font-size:13px;color:' + c.text + ';line-height:1.5;">' +
        b.lines.join('<br>') +
      '</td>' +
    '</tr>';
  }).join(''));
}

// Full email: a header (Home Base label, title, date + weather, tonight's
// dinner), the main Today/Tomorrow tile styled like the app's own panels,
// then a quieter "This Week" tile. Colors come from DIGEST_COLORS so
// it reads as a snip of the actual app, not a generic email template.
function buildDigestHtml(d) {
  var c = DIGEST_COLORS;
  var tz = Session.getScriptTimeZone();
  var todayLabel = Utilities.formatDate(new Date(d.days[0].date + 'T00:00:00'), tz, 'EEEE, MMMM d');
  var weather = d.weather
    ? ' &nbsp;·&nbsp; ' + d.weather.icon + ' ' + digestEscapeHtml(d.weather.condition || '') +
      (d.weather.high != null ? ', ' + d.weather.high + '°' : '') +
      (d.weather.low != null ? ' / ' + d.weather.low + '°' : '')
    : '';
  var dinner = d.dinner
    ? '<div style="margin-top:8px;font-size:14px;color:' + c.text + ';">🍽️ <span style="color:' + c.muted + ';">Tonight&#39;s dinner:</span> ' +
      digestEscapeHtml(d.dinner) + '</div>'
    : '';
  var divider = '<tr><td style="padding:0 18px;"><div style="height:1px;line-height:1px;font-size:0;' +
    'background:' + c.border + ';">&nbsp;</div></td></tr>';
  var mainCard = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;' +
    'background:' + c.surface + ';border:1px solid ' + c.border + ';border-top:3px solid ' + c.accent + ';' +
    'border-radius:12px;font-family:' + DIGEST_FONT + ';">';
  var fyiCard = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;' +
    'background:' + c.surface + ';border:1px solid ' + c.border + ';border-radius:12px;font-family:' + DIGEST_FONT + ';">';
  var sectionLabel = function (text, color) {
    return '<tr><td style="padding-bottom:8px;font-family:' + DIGEST_FONT + ';font-size:11px;font-weight:700;' +
      'text-transform:uppercase;letter-spacing:0.1em;color:' + color + ';">' + text + '</td></tr>';
  };
  return '' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + c.bg + ';">' +
      '<tr><td align="center" style="padding:28px 16px;">' +
        '<table role="presentation" width="440" cellpadding="0" cellspacing="0" style="width:440px;max-width:100%;">' +
          '<tr><td style="padding-bottom:18px;font-family:' + DIGEST_FONT + ';">' +
            '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;' +
              'color:' + c.accent + ';margin-bottom:6px;">🏠 Home Base</div>' +
            '<div style="font-size:22px;font-weight:700;color:' + c.text + ';">Here&#39;s the Plan</div>' +
            '<div style="margin-top:4px;font-size:13px;color:' + c.muted + ';">' + todayLabel + weather + '</div>' +
            dinner +
          '</td></tr>' +
          '<tr><td>' +
            mainCard +
              '<tr><td>' + digestDaySectionHtml('Today', d.days[0], d.reminders[d.days[0].date]) + '</td></tr>' +
              divider +
              '<tr><td>' + digestDaySectionHtml('Tomorrow', d.days[1], d.reminders[d.days[1].date]) + '</td></tr>' +
            '</table>' +
          '</td></tr>' +
          '<tr><td style="height:18px;line-height:18px;font-size:0;">&nbsp;</td></tr>' +
          sectionLabel('This Week', c.muted) +
          '<tr><td>' +
            fyiCard +
              '<tr><td style="padding:8px 16px;">' + digestWeekAheadHtml(d.days.slice(2), d.reminders) + '</td></tr>' +
            '</table>' +
          '</td></tr>' +
          '<tr><td style="padding-top:14px;font-family:' + DIGEST_FONT + ';font-size:11px;color:' + c.muted + ';">' +
            'Sent automatically each morning by Home Base.' +
          '</td></tr>' +
        '</table>' +
      '</td></tr>' +
    '</table>';
}

// Plain-text fallback for clients that don't render HTML.
function buildDigestPlainText(d) {
  var tz = Session.getScriptTimeZone();
  var fmt = function (ds, pattern) { return Utilities.formatDate(new Date(ds + 'T00:00:00'), tz, pattern); };
  var eventLine = function (ev) {
    var cls = digestClassifyEvent(ev.summary);
    var when = ev.isAllDay ? 'All day' : (ev.startTime || '');
    return when + '  ' + (cls.person ? cls.person + ' - ' : '') + cls.title + (ev.location ? ' (' + ev.location + ')' : '');
  };
  var out = "HERE'S THE PLAN — HOME BASE\n" + fmt(d.days[0].date, 'EEEE, MMMM d');
  if (d.weather) {
    out += ' · ' + (d.weather.condition || '') +
      (d.weather.high != null ? ', ' + d.weather.high + '°' : '') +
      (d.weather.low != null ? ' / ' + d.weather.low + '°' : '');
  }
  out += '\n';
  if (d.dinner) out += "Tonight's dinner: " + d.dinner + '\n';

  ['TODAY', 'TOMORROW'].forEach(function (label, i) {
    var day = d.days[i];
    out += '\n' + label + ' — ' + fmt(day.date, 'EEEE, MMMM d') + '\n';
    if (!day.events.length) out += '  Nothing on the calendar\n';
    day.events.forEach(function (ev) { out += '  ' + eventLine(ev) + '\n'; });
    var rem = d.reminders[day.date] || [];
    if (rem.length) {
      out += '  Reminders:\n';
      rem.forEach(function (t) { out += '    * ' + t + '\n'; });
    }
  });

  out += '\nTHIS WEEK\n';
  var any = false;
  d.days.slice(2).forEach(function (day) {
    var lines = day.events.map(eventLine).concat((d.reminders[day.date] || []).map(function (t) { return 'Reminder: ' + t; }));
    if (!lines.length) return;
    any = true;
    out += '  ' + fmt(day.date, 'EEE d') + '\n';
    lines.forEach(function (l) { out += '    ' + l + '\n'; });
  });
  if (!any) out += '  Nothing else on the calendar this week.\n';
  return out;
}

// Everything the email needs, gathered once: 7 days of calendar (today,
// tomorrow, then 5 more for the This Week tile), reminders for those days,
// today's weather and tonight's dinner (each null if unavailable).
function getDigestData() {
  var days = getUpcomingDays(7);
  var dates = days.map(function (day) { return day.date; });
  return {
    days:      days,
    reminders: getDigestReminders(dates),
    weather:   getDigestWeather(dates[0]),
    dinner:    getDigestDinner(dates[0])
  };
}

// The function the daily trigger calls. Safe to run manually too (from
// the editor's function dropdown) to preview/test — it'll actually send.
function sendDailyDigest() {
  if (DIGEST_RECIPIENTS.length === 0) {
    Logger.log('sendDailyDigest: DIGEST_RECIPIENTS is empty, skipping send. ' +
      'Set the DIGEST_RECIPIENTS script property (see header comment) first.');
    return;
  }
  var data = getDigestData();
  var tz = Session.getScriptTimeZone();
  var subject = "Here's the Plan — " + Utilities.formatDate(new Date(), tz, 'EEEE, MMM d');
  MailApp.sendEmail({
    to:       DIGEST_RECIPIENTS.join(','),
    subject:  subject,
    body:     buildDigestPlainText(data),
    htmlBody: buildDigestHtml(data),
    name:     'Home Base'
  });
}

// Preview without sending: run from the editor, then View → Logs (or
// Executions) and paste the logged HTML into any .html file to look at it.
function previewDailyDigest() {
  Logger.log(buildDigestHtml(getDigestData()));
}

// Run once from the editor (see header comment) to install the daily
// trigger. Safe to re-run — clears any existing sendDailyDigest
// trigger first, so it never ends up with two firing the same day.
function createDailyDigestTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'sendDailyDigest') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  // atHour(6) fires sometime within the 6am hour (GAS time triggers
  // aren't to-the-minute) — script timezone, not the reader's.
  ScriptApp.newTrigger('sendDailyDigest')
    .timeBased()
    .atHour(6)
    .everyDays(1)
    .create();
  Logger.log('Daily digest trigger installed — fires ~6am, script timezone: ' + Session.getScriptTimeZone());
}
