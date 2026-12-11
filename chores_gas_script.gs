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
//    FamilyReminders  A=Name  B=Date  (home tab reminders)
//    WhereAmI         A=Name  B=Location  C=Date(start)  D=Time(note)  E=EndDate  F=Phone
//    ToriWishlist     A=Item
//    NovaWishlist     A=Item
//    MomWishlist      A=Item  (created automatically on first add)
//    DadWishlist      A=Item  (created automatically on first add)
//    tori_this_week   A=GoalText  B=DateSaved  (row1=current, rows2-4=past)
//    nova_this_week   A=GoalText  B=DateSaved  (row1=current, rows2-4=past)
//    Sessions         A=Token  B=Email  C=IssuedAt  D=ExpiresAt  (create this
//                      tab manually — auth sessions live here, see below)
//
//  Hub tables (see HUB_TABLES) — created automatically on first save, with
//  a header row; columns are matched by header text, any order:
//    Wrestling        hub details per calendar tournament: Event Key, Date,
//                     Title, Kids, Weigh-in, Leave By, Drive (min), Driver,
//                     Snacks, Notes, Packed Tori, Packed Nova, Packed Family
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
function mealSheetWithIds() {
  var sheet = getSheet('MealIdeas');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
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
  } finally {
    lock.releaseLock();
  }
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
var WISHLIST_SHEETS = {
  tori_wishlist: 'ToriWishlist',
  nova_wishlist: 'NovaWishlist',
  mom_wishlist:  'MomWishlist',
  dad_wishlist:  'DadWishlist'
};
// Creates the tab on first add, so Mom/Dad lists need no manual sheet
// setup. Reads never create it (a missing tab is just an empty list). If
// two devices add at the same moment, the second insertSheet throws
// because the tab now exists — fall back to the one that was created.
function getOrCreateWishlistSheet(type) {
  var name = WISHLIST_SHEETS[type];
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
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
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
    packedTori: 'Packed Tori', packedNova: 'Packed Nova', packedFamily: 'Packed Family'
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
  polls: { sheet: 'Polls', fields: {
    question: 'Question', kind: 'Kind', options: 'Options', votes: 'Votes',
    status: 'Status', createdBy: 'Created By', created: 'Created', closes: 'Closes'
  } }
};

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
  var cfg = HUB_TABLES[type];
  var sheet = hubSheet(cfg, false);
  if (!sheet) return [];
  return hubRows(sheet, cfg, hubColumns(sheet, cfg, false));
}

// Writes the fields present in `src` to one row, as text. A leading
// = + - @ would make Sheets read the text as a formula, so it's escaped.
function hubSetFields(sheet, cols, cfg, row, src) {
  Object.keys(cfg.fields).forEach(function (f) {
    if (src[f] === undefined || !cols[f]) return;
    sheet.getRange(row, cols[f]).setNumberFormat('@').setValue(plainText(String(src[f])));
  });
}

// The row to update/delete. The app sends the row number it last saw plus
// `expect` — the row's identifying fields — so if rows have shifted since
// (someone else deleted one), the right row is found by those instead of
// the wrong row being changed. Returns 0 if it's gone.
function hubFindRow(sheet, cfg, cols, idx, expect) {
  var rows = hubRows(sheet, cfg, cols);
  var matches = function (r) {
    return Object.keys(expect).every(function (f) { return r[f] === String(expect[f]); });
  };
  for (var i = 0; i < rows.length; i++) if (rows[i].id === idx && matches(rows[i])) return idx;
  if (!Object.keys(expect).length) return 0;
  for (var j = 0; j < rows.length; j++) if (matches(rows[j])) return rows[j].id;
  return 0;
}

function hubWrite(type, action, p) {
  var cfg = HUB_TABLES[type];
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = hubSheet(cfg, action === 'add' || action === 'add_many' || action === 'upsert');
    if (!sheet) return { error: cfg.sheet + ' tab not found' };
    var cols = hubColumns(sheet, cfg, action !== 'delete');
    var expect = {};
    try { expect = p.expect ? JSON.parse(p.expect) : {}; } catch (e) { expect = {}; }

    if (action === 'add') {
      hubSetFields(sheet, cols, cfg, sheet.getLastRow() + 1, p);
      return { status: 'ok' };
    }
    if (action === 'add_many') {
      var list = JSON.parse(p.rows || '[]');
      list.forEach(function (r) { hubSetFields(sheet, cols, cfg, sheet.getLastRow() + 1, r); });
      return { status: 'ok', added: list.length };
    }
    if (action === 'upsert') {
      var keyVal = String(p[cfg.key] || '');
      if (!cfg.key || !keyVal) return { error: 'upsert needs ' + cfg.key };
      var found = hubRows(sheet, cfg, cols).filter(function (r) { return r[cfg.key] === keyVal; })[0];
      hubSetFields(sheet, cols, cfg, found ? found.id : sheet.getLastRow() + 1, p);
      return { status: 'ok' };
    }
    // One name in or out of a list cell ("Tori;Nova"), done here inside
    // the lock so two devices tapping at once both count. `on` says which
    // way, so a double tap can't flip it back.
    if (action === 'toggle_member') {
      var field = p.field || '';
      var member = String(p.member || '').trim();
      if (!cfg.fields.hasOwnProperty(field) || !cols[field] || !member) return { error: 'toggle_member needs field and member' };
      var trow = hubFindRow(sheet, cfg, cols, parseInt(p.idx, 10), expect);
      if (!trow) return { error: 'row not found — it may have been changed on another device' };
      var cell = sheet.getRange(trow, cols[field]);
      var names = String(cell.getValue() || '').split(';')
        .map(function (n) { return n.trim(); })
        .filter(function (n) { return n && n !== member; });
      if (p.on === 'true') names.push(member);
      cell.setNumberFormat('@').setValue(plainText(names.join(';')));
      return { status: 'ok', value: names.join(';') };
    }
    if (action === 'update' || action === 'delete') {
      var row = hubFindRow(sheet, cfg, cols, parseInt(p.idx, 10), expect);
      if (!row) return { error: 'row not found — it may have been changed on another device' };
      if (action === 'update') hubSetFields(sheet, cols, cfg, row, p);
      else sheet.deleteRow(row);
      return { status: 'ok' };
    }
    return { error: 'unknown action: ' + action };
  } finally {
    lock.releaseLock();
  }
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
  if (!e || !e.parameter) return jsonOut({ error: 'No parameters' });
  var type = e.parameter.type || '';

  // ── AUTH GATE ── every GET requires a valid, unexpired session token.
  if (!checkSession(e.parameter.session)) {
    return jsonOut({ error: 'unauthorized', authRequired: true });
  }

  // ── CHORES ──
  if (type === 'chores') {
    var sheet = getSheet('Chores');
    var rows = sheet.getDataRange().getValues();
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
        scene:     r[11] || ''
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

  // ── THIS WEEK (TORI / NOVA) ──
  if (type === 'tori_this_week') return json(readThisWeek('tori_this_week'));
  if (type === 'nova_this_week') return json(readThisWeek('nova_this_week'));

  // ── WISHLISTS (TORI / NOVA / MOM / DAD) ──
  if (WISHLIST_SHEETS.hasOwnProperty(type)) {
    var sheet = getSheet(WISHLIST_SHEETS[type]);
    if (!sheet) return json([]);
    var rows = sheet.getDataRange().getValues();
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i][0]) continue;
      result.push({ id: i + 1, text: rows[i][0] || '' });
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
    var rows = sheet.getDataRange().getValues();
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
        dismissed: rows[i][7] === true ? 'Yes' : String(rows[i][7] || '')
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
      return json({ error: 'Weekend fetch error: ' + err.toString() });
    }
  }

  // ── GROCERY LIST ── ?type=grocery → ["Milk", …]
  if (type === 'grocery') {
    try { return json(groceryList()); }
    catch (err) { return json({ error: 'grocery read error: ' + err.toString() }); }
  }

  // ── HUB TABLES (wrestling, packing, adventures, Sunday plans, crafts) ──
  if (HUB_TABLES.hasOwnProperty(type)) {
    try { return json(hubRead(type)); }
    catch (err) { return json({ error: type + ' read error: ' + err.toString() }); }
  }

  // ── UPCOMING (N-day window via Calendar API) ──
  if (type === 'upcoming') {
    try {
      var numDays = parseInt(e.parameter.days || '31', 10);
      return json(getUpcomingDays(numDays));
    } catch (err) {
      return json({ error: 'Upcoming fetch error: ' + err.toString() });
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

  // ── AUTH GATE ── every other POST requires a valid, unexpired session.
  if (!checkSession(p.session)) {
    return jsonOut({ error: 'unauthorized', authRequired: true });
  }

  // ── CHORES ──
  if (type === 'chores') {
    var sheet = getSheet('Chores');
    if (action === 'add') {
      // Column F (old Weight) is left blank so Notes/CompletedAt stay in G/H
      sheet.appendRow([plainText(p.name || ''), plainText(p.who || ''), plainText(p.frequency || ''), plainText(p.dueDate || ''), false, '', plainText(p.notes || ''), '',
        plainText(p.category || ''), plainText(p.season || ''), plainText(p.subtasks || ''), plainText(p.scene || '')]);
      return json({ status: 'ok' });
    }
    if (action === 'update') {
      var row = parseInt(p.idx);
      if (row > 0) {
        sheet.getRange(row, 1).setValue(plainText(p.name || ''));
        sheet.getRange(row, 2).setValue(plainText(p.who || ''));
        sheet.getRange(row, 3).setValue(plainText(p.frequency || ''));
        if (p.dueDate !== undefined) sheet.getRange(row, 4).setValue(plainText(p.dueDate || ''));
        if (p.notes !== undefined) sheet.getRange(row, 7).setValue(plainText(p.notes || ''));
        var extra = { category: 9, season: 10, subtasks: 11, scene: 12 };
        for (var ek in extra) if (p[ek] !== undefined) sheet.getRange(row, extra[ek]).setNumberFormat('@').setValue(plainText(p[ek] || ''));
      }
      return json({ status: 'ok' });
    }
    if (action === 'toggle') {
      var row = parseInt(p.idx);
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
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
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

  // ── THIS WEEK (TORI) ──
  if (type === 'tori_this_week') {
    if (action === 'set') {
      setThisWeek('tori_this_week', p.value || '', p.previous || '');
      return json({ status: 'ok' });
    }
    if (action === 'delete_history') {
      var row = parseInt(p.row);
      if (row > 1) getSheet('tori_this_week').deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── THIS WEEK (NOVA) ──
  if (type === 'nova_this_week') {
    if (action === 'set') {
      setThisWeek('nova_this_week', p.value || '', p.previous || '');
      return json({ status: 'ok' });
    }
    if (action === 'delete_history') {
      var row = parseInt(p.row);
      if (row > 1) getSheet('nova_this_week').deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  // ── WISHLISTS (TORI / NOVA / MOM / DAD) ──
  if (WISHLIST_SHEETS.hasOwnProperty(type)) {
    var sheet = action === 'add' ? getOrCreateWishlistSheet(type) : getSheet(WISHLIST_SHEETS[type]);
    if (!sheet) return json({ error: WISHLIST_SHEETS[type] + ' tab not found' });
    if (action === 'add') {
      sheet.appendRow([plainText(p.text || '')]);
      return json({ status: 'ok' });
    }
    if (action === 'update') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.getRange(row, 1).setValue(plainText(p.text || ''));
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.idx);
      if (row > 0) sheet.deleteRow(row);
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
    // Which row: by Meal ID (the app sends it), else the row number older
    // app builds send
    var targetRow = function () {
      if (String(p.mealId || '').trim()) return mealRowById(m, p.mealId);
      return parseInt(p.idx);
    };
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
      if (row > 1) {
        // Read-modify-write: only the fields the app sent change, so
        // columns the app doesn't edit are never blanked.
        var range = sheet.getRange(row, 1, 1, width);
        var current = range.getValues()[0];
        current = plainRow(current); // cells read back stay text
        mealApplyParams(current, cols, p);
        range.setValues([current]);
      }
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = targetRow();
      if (row > 1) sheet.deleteRow(row);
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
    catch (err) { return json({ error: 'grocery write error: ' + err.toString() }); }
  }

  // ── HUB TABLES ──
  if (HUB_TABLES.hasOwnProperty(type)) {
    try { return json(hubWrite(type, action, p)); }
    catch (err) { return json({ error: type + ' write error: ' + err.toString() }); }
  }

  // ── BULLETIN ──
  if (type === 'bulletin') {
    var sheet = getSheet('Bulletin');
    if (action === 'add') {
      var dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'M/d/yyyy');
      sheet.appendRow([plainText(p.text || ''), plainText(p.who || 'Someone'), dateStr, plainText(p.color || 'amber'),
        plainText(p.kind || 'Note'), plainText(p.pinned || ''), plainText(p.expires || ''), '']);
      return json({ status: 'ok' });
    }
    // Edit a note (only the fields sent change), or dismiss it: a dismissed
    // note stays in the sheet but leaves the board
    if (action === 'update' || action === 'dismiss') {
      var bRow = parseInt(p.id || p.row);
      if (!(bRow > 0)) return json({ error: 'bad row' });
      // The app sends the note's text as it last saw it, so a row that's
      // moved (someone deleted one above) isn't the one changed
      if (p.expectText !== undefined && String(sheet.getRange(bRow, 1).getValue()) !== String(p.expectText)) {
        return json({ error: 'note changed — reload and try again' });
      }
      if (action === 'dismiss') { sheet.getRange(bRow, 8).setValue('Yes'); return json({ status: 'ok' }); }
      var bCols = { text: 1, who: 2, kind: 5, pinned: 6, expires: 7 };
      for (var bk in bCols) if (p[bk] !== undefined) sheet.getRange(bRow, bCols[bk]).setNumberFormat('@').setValue(plainText(String(p[bk])));
      return json({ status: 'ok' });
    }
    if (action === 'delete') {
      var row = parseInt(p.id || p.row);
      if (row > 0) sheet.deleteRow(row);
      return json({ status: 'ok' });
    }
  }

  return json({ error: 'unhandled: ' + type + '/' + action });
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
// SPORTS_KEYWORDS, ERRAND_RE, parsePersonEvent, classifyEvent) so a "Tori - Dentist
// Appointment" event reads the same way in the email as it does on the
// At A Glance page — kid name pulled out as a badge, sport keyword
// flagged. Kept in sync by hand; there's no code sharing between an
// Apps Script project and the Vite frontend.
var DIGEST_PEOPLE = ['Tori', 'Nova', 'Mom', 'Dad'];
var DIGEST_SPORTS_KEYWORDS = [
  'tournament', 'meet', 'match', 'practice', 'wrestling', 'game',
  'scrimmage', 'tryout', 'competition', 'qualifier', 'regional',
  'championship', 'dual'
];
var DIGEST_SPORTS_RE = new RegExp(
  '\\b(?:' + DIGEST_SPORTS_KEYWORDS.join('|') + ')(?:e?s)?\\b', 'i'
);

// Errands for a sports event ("Pick up Tori from practice") aren't the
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

// Kid's name anywhere in the title, as a whole word ("Pick up Tori",
// "Meet - Tori") — see calendar.js's mentionsPerson.
function digestMentionsPerson(summary, name) {
  return new RegExp('\\b' + name + '\\b', 'i').test(String(summary || ''));
}

// Returns { isSports, person, title } — see calendar.js's classifyEvent.
// Exactly one person named anywhere → their badge; none or several (a
// joint event) → no badge, full title.
function digestClassifyEvent(summary) {
  var raw = String(summary || '').trim();
  var mentioned = DIGEST_PEOPLE.filter(function (k) { return digestMentionsPerson(raw, k); });
  if (mentioned.length !== 1) {
    return { isSports: digestHasSportsKeyword(raw), person: null, title: raw };
  }
  var person = mentioned[0];
  // "Tori - Dentist" drops the prefix; "Pick up Tori" stays as written;
  // "Mom's birthday" → "Birthday"
  var stripped = digestParsePersonEvent(raw, person);
  var title = stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : raw;
  // Errand check on both the full and the stripped title — see calendar.js
  return { isSports: digestHasSportsKeyword(raw) && !DIGEST_ERRAND_RE.test(title), person: person, title: title };
}

// Same hex values as src/styles/tokens.css (--person-*), so the email's
// name badges match the app's colors instead of picking their own palette.
var DIGEST_PERSON_COLOR = { Tori: '#f5b8ce', Nova: '#87ceeb', Mom: '#c3a6f0', Dad: '#f0a868' };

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
    'text-transform:uppercase;letter-spacing:0.04em;color:' + (DIGEST_PERSON_COLOR[person] || DIGEST_COLORS.muted) +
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
// events as "NOVA Piano recital · 4:00 PM", reminders pinned. Smaller and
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
