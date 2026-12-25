import { readFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import vm from 'node:vm'

// ── The Apps Script, run in Node against a pretend spreadsheet ─────────
// Loads chores_gas_script.gs as-is with stand-ins for the Google services
// it uses (sheets, locks, cache, properties), so the server's rules can
// be tested without touching the real spreadsheet. Only what the script
// actually calls is imitated.

const blank = v => v === '' || v === null || v === undefined

class FakeSheet {
  constructor(name, rows = []) {
    this.name = name
    this.cells = rows.map(r => [...r])
    this.maxRows = Math.max(1000, rows.length)
  }
  getName() { return this.name }
  getLastRow() {
    for (let r = this.cells.length; r > 0; r--) if ((this.cells[r - 1] || []).some(v => !blank(v))) return r
    return 0
  }
  getLastColumn() {
    let c = 0
    this.cells.forEach(r => r.forEach((v, i) => { if (!blank(v)) c = Math.max(c, i + 1) }))
    return c
  }
  getMaxRows() { return this.maxRows }
  getFrozenRows() { return 0 }
  getDataRange() { return this.getRange(1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)) }
  get(r, c) { return (this.cells[r - 1] || [])[c - 1] ?? '' }
  set(r, c, v) {
    while (this.cells.length < r) this.cells.push([])
    const row = this.cells[r - 1]
    while (row.length < c) row.push('')
    row[c - 1] = v
  }
  getRange(r, c, nr = 1, nc = 1) {
    if (typeof r === 'string') { const col = r.charCodeAt(0) - 64; return this.getRange(1, col, this.maxRows, 1) }
    const sh = this
    const grid = () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => sh.get(r + i, c + j)))
    const range = {
      getValues: grid,
      getDisplayValues: () => grid().map(row => row.map(v => (v instanceof Date ? v.toISOString() : String(v ?? '')))),
      getValue: () => sh.get(r, c),
      setValues(vals) { vals.forEach((row, i) => row.forEach((v, j) => sh.set(r + i, c + j, v))); return range },
      setValue(v) {
        // A leading apostrophe tells Sheets "text" and isn't stored
        sh.set(r, c, typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v)
        return range
      },
      clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sh.set(r + i, c + j, ''); return range },
      setNumberFormat() { return range },
      setFontWeight() { return range },
    }
    return range
  }
  appendRow(vals) { const r = this.getLastRow() + 1; vals.forEach((v, j) => this.getRange(r, j + 1).setValue(v)) }
  deleteRow(r) { this.cells.splice(r - 1, 1) }
  insertSheet() { throw new Error('not here') }
  clearContents() { this.cells = [] }
  // Test helpers: rows as plain values
  rows() { return this.cells.slice(0, this.getLastRow()).map(r => [...r]) }
}

export function fakeAppsScript({ sheets = {}, backup = {}, now = new Date('2027-01-13T10:00:00') } = {}) {
  const book = new Map(Object.entries(sheets).map(([n, rows]) => [n, new FakeSheet(n, rows)]))
  // A second spreadsheet, opened by the ID 'backup'
  const backupBook = new Map(Object.entries(backup).map(([n, rows]) => [n, new FakeSheet(n, rows)]))
  // A signed-in device
  book.set('Sessions', new FakeSheet('Sessions', [['tok', 'someone@example.com', '', new Date(now.getTime() + 864e5).toISOString()]])) // privacy-check: allow
  const cache = new Map()
  const props = new Map([['CLIENT_ID', 'test-client']])   // a setting that must survive cleanup
  const stats = { locks: 0, held: 0 }
  const text = s => ({ getContent: () => s, setMimeType() { return this } })
  const ctx = {
    console, Date, JSON, Math, String, Number, Array, Object, RegExp, Error, isNaN, parseInt, parseFloat,
    SpreadsheetApp: {
      openById: id => (id === 'backup' ? {
        getSheetByName: n => backupBook.get(n) || null,
      } : {
        getSheetByName: n => book.get(n) || null,
        getSheets: () => [...book.values()],
        insertSheet: n => { const s = new FakeSheet(n); book.set(n, s); return s },
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (props.has(k) ? props.get(k) : null),
        getProperties: () => Object.fromEntries(props),
        setProperty(k, v) { props.set(k, String(v)); return this },
        setProperties(o) { for (const [k, v] of Object.entries(o)) props.set(k, String(v)); return this },
        deleteProperty(k) { props.delete(k); return this },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() { stats.locks++; if (stats.held) throw new Error('lock waited on twice'); stats.held++ },
        releaseLock() { stats.held-- },
      }),
    },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    ContentService: { createTextOutput: text, MimeType: { JSON: 'json' } },
    Session: { getScriptTimeZone: () => 'America/Los_Angeles' },
    Logger: { log: m => ctx.logs.push(String(m)) },
    logs: [],
    Utilities: {
      formatDate: d => new Date(d).toISOString(),
      getUuid: () => randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (_, s) => [...createHash('sha256').update(s, 'utf8').digest()].map(b => (b > 127 ? b - 256 : b)),
    },
    UrlFetchApp: { fetch() { throw new Error('no network in tests') } },
  }
  vm.createContext(ctx)
  vm.runInContext(readFileSync(new URL('../../chores_gas_script.gs', import.meta.url), 'utf8'), ctx)
  vm.runInContext('SS_ID = "test"', ctx)

  const parse = out => JSON.parse(out.getContent())
  return {
    sheet: n => book.get(n),
    addSheet: (n, rows) => { const s = new FakeSheet(n, rows); book.set(n, s); return s },
    get: params => parse(ctx.doGet({ parameter: { session: 'tok', ...params } })),
    post: params => parse(ctx.doPost({ parameter: { session: 'tok', ...params } })),
    run: code => vm.runInContext(code, ctx),
    logs: ctx.logs,
    props,
    cache,
    stats,
  }
}
