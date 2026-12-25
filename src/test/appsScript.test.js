import { describe, it, expect } from 'vitest'
import { fakeAppsScript } from './fakeAppsScript'

// The Apps Script's write rules (Phase 0.3): every record has a permanent
// ID, a write lands on exactly the record it was meant for or is refused,
// votes are counted on the server, a retried add makes one row, and each
// write takes the lock once.
const CHANGED = /changed on another device/

// Chores: A name … L scene, no header row
const chore = (name, extra = []) => [name, '', '', '', false, '', '', '', ...extra]
// A row without its trailing blanks, for comparing
const trim = r => { const x = [...r]; while (x.length && (x[x.length - 1] === '' || x[x.length - 1] == null)) x.pop(); return x }

describe('record IDs on the no-header tabs', () => {
  it('gives every task an ID when the list is read, changing nothing else', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Feed the cat'), chore('Feed the cat'), chore('Mow')] } })
    const before = gas.sheet('Chores').rows().map(trim)
    const list = gas.get({ type: 'chores' })
    expect(list).toHaveLength(3)
    const ids = list.map(t => t.uid)
    expect(ids.every(id => /^T[2-9A-Z]{5}$/.test(id))).toBe(true)
    expect(new Set(ids).size).toBe(3)
    // Same rows, same cells; the IDs sit in column M
    expect(gas.sheet('Chores').rows().map(r => trim(r.slice(0, 12)))).toEqual(before)
    expect(gas.sheet('Chores').rows().map(r => r[12])).toEqual(ids)
    // Reading again keeps them
    expect(gas.get({ type: 'chores' }).map(t => t.uid)).toEqual(ids)
  })

  it('gives a copied row its own ID; the first keeps the original', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('A', ['', '', '', '', 'T22222']), chore('B', ['', '', '', '', 'T22222'])] } })
    const [a, b] = gas.get({ type: 'chores' })
    expect(a.uid).toBe('T22222')
    expect(b.uid).not.toBe('T22222')
  })

  it('refuses to put IDs over something else in column M', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('A', ['', '', '', '', 'my notes'])] } })
    expect(gas.get({ type: 'chores' }).error).toMatch(/column M/)
    expect(gas.sheet('Chores').get(1, 13)).toBe('my notes')
  })

  it('numbers notes (column I) and wishes (column B)', () => {
    const gas = fakeAppsScript({ sheets: {
      Bulletin: [['Hello', 'Mom', '', 'amber', 'Note', '', '', '']],
      AvaWishlist: [['Lego'], ['Skates']],
    } })
    expect(gas.get({ type: 'bulletin' })[0].uid).toMatch(/^N/)
    expect(gas.get({ type: 'ava_wishlist' }).map(w => w.uid)).toEqual([expect.stringMatching(/^W/), expect.stringMatching(/^W/)])
  })
})

describe('writes land on the right record, or are refused', () => {
  const setup = () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes'), chore('Laundry'), chore('Mow')] } })
    const [dishes, laundry, mow] = gas.get({ type: 'chores' })
    return { gas, dishes, laundry, mow }
  }

  it('finds a task by its ID after a row above it was deleted', () => {
    const { gas, dishes, mow } = setup()
    // Another device deletes Dishes; this one still thinks Mow is row 3
    expect(gas.post({ type: 'chores', action: 'delete', uid: dishes.uid, idx: 1 }).status).toBe('ok')
    expect(gas.post({ type: 'chores', action: 'toggle', uid: mow.uid, idx: 3, done: 'true' }).status).toBe('ok')
    const rows = gas.sheet('Chores').rows()
    expect(rows.map(r => r[0])).toEqual(['Laundry', 'Mow'])
    expect(rows[1][4]).toBe(true)  // Mow done
    expect(rows[0][4]).toBe(false) // Laundry untouched
  })

  it('refuses a write to a task that was deleted', () => {
    const { gas, laundry } = setup()
    gas.post({ type: 'chores', action: 'delete', uid: laundry.uid })
    expect(gas.post({ type: 'chores', action: 'update', uid: laundry.uid, name: 'Fold laundry' }).error).toMatch(CHANGED)
    expect(gas.sheet('Chores').rows().map(r => r[0])).toEqual(['Dishes', 'Mow'])
  })

  it('changes only the fields sent', () => {
    const { gas, mow } = setup()
    gas.post({ type: 'chores', action: 'update', uid: mow.uid, notes: 'Front and back' })
    expect(gas.sheet('Chores').rows()[2].slice(0, 7)).toEqual(['Mow', '', '', '', false, '', 'Front and back'])
  })

  it('refuses a row number without an ID (Phase 0.4: no more fallback)', () => {
    const { gas } = setup()
    const out = gas.post({ type: 'chores', action: 'update', idx: 2, expectName: 'Laundry', name: 'Fold laundry' })
    expect(out.error).toMatch(CHANGED)
    expect(out.code).toBe('changed')
    expect(gas.sheet('Chores').get(2, 1)).toBe('Laundry')
  })

  it('returns the new ID from an add', () => {
    const { gas } = setup()
    const res = gas.post({ type: 'chores', action: 'add', name: 'Vacuum' })
    expect(res.uid).toMatch(/^T/)
    expect(gas.get({ type: 'chores' }).find(t => t.name === 'Vacuum').uid).toBe(res.uid)
  })

  it('refuses a note edit when the text it saw has changed (older app)', () => {
    const gas = fakeAppsScript({ sheets: { Bulletin: [['First', 'Mom'], ['Second', 'Dad']] } })
    expect(gas.post({ type: 'bulletin', action: 'update', id: 1, expectText: 'Second', text: 'X' }).error).toMatch(CHANGED)
    const notes = gas.get({ type: 'bulletin' })
    const second = notes.find(n => n.text === 'Second')
    expect(gas.post({ type: 'bulletin', action: 'dismiss', uid: second.uid }).status).toBe('ok')
    expect(gas.sheet('Bulletin').get(2, 8)).toBe('Yes')
  })

  it('edits and removes wishes by ID', () => {
    const gas = fakeAppsScript({ sheets: { MiaWishlist: [['Lego'], ['Paints']] } })
    const [lego, paints] = gas.get({ type: 'mia_wishlist' })
    gas.post({ type: 'mia_wishlist', action: 'delete', uid: lego.uid })
    gas.post({ type: 'mia_wishlist', action: 'update', uid: paints.uid, text: 'Watercolors' })
    expect(gas.sheet('MiaWishlist').rows().map(r => r[0])).toEqual(['Watercolors'])
  })
})

describe('hub tables', () => {
  const header = ['Item', 'Category', 'Qty', 'Note', 'Store', 'Purchased', 'Purchased At', 'Added At', 'On List']
  const shopping = rows => ({ Shopping: [header, ...rows.map(r => [r, '', '', '', '', '', '', '', 'Yes'])] })

  it('adds a Row ID column and fills it, changing nothing else', () => {
    const gas = fakeAppsScript({ sheets: shopping(['Milk', 'Eggs']) })
    const before = gas.sheet('Shopping').rows()
    const rows = gas.get({ type: 'shopping' })
    expect(rows.map(r => r.rowId)).toEqual([expect.stringMatching(/^H/), expect.stringMatching(/^H/)])
    expect(gas.sheet('Shopping').rows().map(r => r.slice(0, 9))).toEqual(before)
    expect(gas.sheet('Shopping').get(1, 10)).toBe('Row ID')
  })

  it('refuses an ambiguous match from an older app', () => {
    const gas = fakeAppsScript({ sheets: { Polls: [['Question', 'Created'], ['Pizza?', '2027-01-01'], ['Pizza?', '2027-01-01']] } })
    gas.get({ type: 'polls' })
    // Rows moved (idx 9 is gone) and two rows match what it expected
    const res = gas.post({ type: 'polls', action: 'update', idx: 9, expect: JSON.stringify({ question: 'Pizza?', created: '2027-01-01' }), status: 'Closed' })
    expect(res.error).toMatch(CHANGED)
  })

  it('refuses to save over two rows with the same key', () => {
    const gas = fakeAppsScript({ sheets: shopping(['Milk', 'Milk']) })
    expect(gas.post({ type: 'shopping', action: 'upsert', item: 'Milk', qty: '2' }).error).toMatch(/both "Milk"/)
  })

  it('never lets the app set a Row ID', () => {
    const gas = fakeAppsScript({ sheets: shopping(['Milk']) })
    const [milk] = gas.get({ type: 'shopping' })
    gas.post({ type: 'shopping', action: 'update', rowId: milk.rowId, qty: '2' })
    gas.post({ type: 'shopping', action: 'add', item: 'Eggs', rowId: milk.rowId })
    const ids = gas.get({ type: 'shopping' }).map(r => r.rowId)
    expect(new Set(ids).size).toBe(2)
  })

  it('counts votes cast at the same time, each by name', () => {
    const gas = fakeAppsScript({ sheets: { Polls: [['Question', 'Options', 'Votes'], ['Movie?', 'A|B', '']] } })
    const [poll] = gas.get({ type: 'polls' })
    // Two phones, both showing no votes yet
    gas.post({ type: 'polls', action: 'vote', rowId: poll.rowId, voter: 'Ava', choice: '1' })
    gas.post({ type: 'polls', action: 'vote', rowId: poll.rowId, voter: 'Mia', choice: '0' })
    gas.post({ type: 'polls', action: 'vote', rowId: poll.rowId, voter: 'Ava', choice: '0' })
    expect(gas.get({ type: 'polls' })[0].votes).toBe('Ava=0;Mia=0')
    gas.post({ type: 'polls', action: 'vote', rowId: poll.rowId, voter: 'Mia', choice: '' })
    expect(gas.get({ type: 'polls' })[0].votes).toBe('Ava=0')
    expect(gas.post({ type: 'polls', action: 'vote', rowId: poll.rowId, voter: 'A=B', choice: '1' }).error).toBeTruthy()
  })
})

describe('one write, one lock, once', () => {
  it('makes one row when an add is sent twice', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    const a = gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-123' })
    const b = gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-123' })
    expect(b).toEqual(a)
    expect(gas.sheet('Chores').rows().filter(r => r[0] === 'Vacuum')).toHaveLength(1)
    gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-456' })
    expect(gas.sheet('Chores').rows().filter(r => r[0] === 'Vacuum')).toHaveLength(2)
  })

  it("doesn't remember a failed add, so it can be retried", () => {
    const gas = fakeAppsScript({ sheets: { Shopping: [['Item']] } })
    expect(gas.post({ type: 'shopping', action: 'upsert', rid: 'r-9' }).error).toBeTruthy()
    expect(gas.post({ type: 'shopping', action: 'upsert', item: 'Milk', rid: 'r-9' }).status).toBe('ok')
  })

  it("remembers a request without Apps Script's cache, which may drop it early", () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-1' })
    gas.cache.clear()
    gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-1' })
    expect(gas.sheet('Chores').rows().filter(r => r[0] === 'Vacuum')).toHaveLength(1)
  })

  it('clears requests after 24 hours, and never touches the settings', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    const old = Date.now() - 25 * 3600e3
    gas.props.set('rid:r-old', JSON.stringify({ t: old, body: '{"status":"ok"}' }))
    gas.props.set('rid:r-junk', 'not json')
    gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-new' })
    expect([...gas.props.keys()].sort()).toEqual(['CLIENT_ID', 'chg', 'rid:r-new'])
    expect(gas.props.get('CLIENT_ID')).toBe('test-client')
  })

  it('treats a request older than 24 hours as new', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    gas.props.set('rid:r-1', JSON.stringify({ t: Date.now() - 25 * 3600e3, body: '{"status":"ok"}' }))
    expect(gas.post({ type: 'chores', action: 'add', name: 'Vacuum', rid: 'r-1' }).uid).toMatch(/^T/)
  })

  it('loads recipes without the lock, unless a Meal ID is missing', () => {
    const gas = fakeAppsScript({ sheets: { MealIdeas: [['Name', 'Meal ID'], ['Tacos', 'M22222'], ['Soup', 'M33333']] } })
    gas.stats.locks = 0
    expect(gas.get({ type: 'mealideas' }).map(r => r.mealId)).toEqual(['M22222', 'M33333'])
    expect(gas.stats.locks).toBe(0)
    gas.sheet('MealIdeas').getRange(3, 2).setValue('')
    const ids = gas.get({ type: 'mealideas' }).map(r => r.mealId)
    expect(gas.stats.locks).toBe(1)
    expect(ids[0]).toBe('M22222')
    expect(ids[1]).toMatch(/^M[2-9A-Z]{5}$/)
    expect(gas.sheet('MealIdeas').get(3, 2)).toBe(ids[1])
  })

  it('takes the lock once per write, even when filling in IDs too', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')], Shopping: [['Item'], ['Milk']] } })
    gas.stats.locks = 0
    gas.post({ type: 'chores', action: 'add', name: 'Vacuum' })
    gas.post({ type: 'shopping', action: 'upsert', item: 'Eggs' })
    expect(gas.stats.locks).toBe(2)
    expect(gas.stats.held).toBe(0)
  })
})

describe('the one-time ID migration', () => {
  it('previews without changing anything, then fills in with a matching before/after check', () => {
    const gas = fakeAppsScript({ sheets: {
      Chores: [chore('Dishes'), chore('Mow')],
      Bulletin: [['Hi', 'Mom', '1/1/2027', 'amber', 'Note']],
      AvaWishlist: [['Lego']],
      Shopping: [['Item', 'On List'], ['Milk', 'Yes'], ['Milk', '']],
    } })
    const snapshot = () => ['Chores', 'Bulletin', 'AvaWishlist', 'Shopping'].map(n => JSON.stringify(gas.sheet(n).rows()))
    const start = snapshot()
    gas.run('previewRecordIds()')
    expect(snapshot()).toEqual(start)
    expect(gas.logs.join('\n')).toMatch(/Chores: 2 records, 2 without an ID/)
    expect(gas.logs.join('\n')).toMatch(/both "Milk"/)
    gas.logs.length = 0
    gas.run('assignRecordIds()')
    const log = gas.logs.join('\n')
    expect(log).not.toMatch(/MISMATCH/)
    expect(log.match(/MATCH/g)).toHaveLength(4)
    expect(log).toMatch(/No problems/)
    gas.logs.length = 0
    gas.run('assignRecordIds()')
    expect(gas.logs.join('\n')).toMatch(/nothing to do/)
  })

  it('skips a tab with other data in its ID column and says so', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes', ['', '', '', '', 'old note'])] } })
    gas.run('assignRecordIds()')
    expect(gas.logs.join('\n')).toMatch(/SKIPPED/)
    expect(gas.sheet('Chores').get(1, 13)).toBe('old note')
  })
})

// What the app before Phase 0.3 sends (origin/main at b260302). Since
// Phase 0.4 its edits are refused — it must reload — and nothing changes;
// its adds still work (an add doesn't point at an existing row)
describe('an app from before record IDs', () => {
  const unchanged = (gas, tab, run) => {
    const before = JSON.stringify(gas.sheet(tab).rows())
    const out = run()
    expect(out).toMatchObject({ error: expect.stringMatching(CHANGED), code: 'changed' })
    expect(JSON.stringify(gas.sheet(tab).rows())).toBe(before)
  }

  it('tasks: can add; edits, ticks and deletes are refused', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes'), chore('Laundry')] } })
    expect(gas.post({ type: 'chores', action: 'add', name: 'Mow', who: '' }).status).toBe('ok')
    unchanged(gas, 'Chores', () => gas.post({ type: 'chores', action: 'update', idx: 2, name: 'Laundry', who: 'Mom' }))
    unchanged(gas, 'Chores', () => gas.post({ type: 'chores', action: 'toggle', idx: 2, done: 'true' }))
    unchanged(gas, 'Chores', () => gas.post({ type: 'chores', action: 'delete', idx: 1 }))
  })

  it('notes: can add; edits, dismissals and deletes are refused', () => {
    const gas = fakeAppsScript({ sheets: { Bulletin: [['First', 'Mom']] } })
    expect(gas.post({ type: 'bulletin', action: 'add', text: 'Second', who: 'Dad', kind: 'Note' }).status).toBe('ok')
    unchanged(gas, 'Bulletin', () => gas.post({ type: 'bulletin', action: 'update', id: 1, expectText: 'First', pinned: 'Yes' }))
    unchanged(gas, 'Bulletin', () => gas.post({ type: 'bulletin', action: 'dismiss', id: 1, expectText: 'First' }))
    unchanged(gas, 'Bulletin', () => gas.post({ type: 'bulletin', action: 'delete', id: 2, expectText: 'Second' }))
  })

  it('wishes: can add; edits and deletes are refused', () => {
    const gas = fakeAppsScript({ sheets: { MiaWishlist: [['Lego'], ['Paints']] } })
    expect(gas.post({ type: 'mia_wishlist', action: 'add', text: 'Kite' }).status).toBe('ok')
    unchanged(gas, 'MiaWishlist', () => gas.post({ type: 'mia_wishlist', action: 'update', idx: '2', text: 'Watercolors' }))
    unchanged(gas, 'MiaWishlist', () => gas.post({ type: 'mia_wishlist', action: 'delete', idx: '1' }))
  })

  it('hub tables: edits and deletes by row number plus expect are refused', () => {
    const header = ['Item', 'Category', 'Qty', 'Note', 'Store', 'Purchased', 'Purchased At', 'Added At', 'On List']
    const gas = fakeAppsScript({ sheets: { Shopping: [header, ['Milk'], ['Eggs']] } })
    gas.get({ type: 'shopping' })
    unchanged(gas, 'Shopping', () => gas.post({ type: 'shopping', action: 'update', idx: 3, expect: '{"item":"Eggs"}', note: 'a dozen' }))
    unchanged(gas, 'Shopping', () => gas.post({ type: 'shopping', action: 'delete', idx: 2, expect: '{"item":"Milk"}' }))
  })
})

// Every failure answers { error, code }, so the app can tell a failure
// from an empty list and knows whether sending again could help
describe('one shape for every failure', () => {
  it('names each kind of failure', () => {
    const header = ['Item', 'Category', 'Qty', 'Note', 'Store', 'Purchased', 'Purchased At', 'Added At', 'On List']
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')], Shopping: [header, ['Milk'], ['Milk']] } })
    expect(gas.post({ type: 'chores', action: 'toggle', uid: 'T99999', done: 'true' }).code).toBe('changed')
    expect(gas.post({ type: 'shopping', action: 'upsert', item: 'Milk', note: 'x' }).code).toBe('conflict')
    expect(gas.post({ type: 'shopping', action: 'fly' }).code).toBe('invalid')
    expect(gas.get({ type: 'chores', session: 'nope' })).toMatchObject({ authRequired: true, code: 'auth' })
    expect(gas.post({ type: 'chores', action: 'add', name: 'X', session: 'nope' }).code).toBe('auth')
  })

  it('answers a crash as a server failure, on reads and writes', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    gas.run("getSheet = function () { throw new Error('boom') }")
    expect(gas.get({ type: 'chores' })).toMatchObject({ code: 'server', error: expect.stringMatching(/boom/) })
    expect(gas.post({ type: 'chores', action: 'add', name: 'X' })).toMatchObject({ code: 'server' })
  })

  it('names a crash inside a hub table or the grocery list a server failure', () => {
    const header = ['Item', 'Category', 'Qty', 'Note', 'Store', 'Purchased', 'Purchased At', 'Added At', 'On List']
    const gas = fakeAppsScript({ sheets: { Shopping: [header, ['Milk']] } })
    gas.run("hubRows = function () { throw new Error('boom') }")
    expect(gas.get({ type: 'shopping' })).toMatchObject({ code: 'server' })
    expect(gas.post({ type: 'shopping', action: 'update', rowId: 'H00001', note: 'x' })).toMatchObject({ code: 'server' })
  })

  it("leaves a list as a list (a list isn't an error)", () => {
    const gas = fakeAppsScript({ sheets: { Chores: [] } })
    expect(gas.get({ type: 'chores' })).toEqual([])
  })
})

describe('comparing with a backup made before the new script ran', () => {
  const runCompare = gas => gas.run(`(function () {
    var src = compareWithBackup.toString().replace("var backupId = ''", "var backupId = 'backup'");
    eval('(' + src + ')')();
  })()`)
  const header = ['Item', 'Category', 'Qty', 'Note', 'Store', 'Purchased', 'Purchased At', 'Added At', 'On List']
  const before = { Chores: [chore('Dishes'), chore('Laundry')], MiaWishlist: [['Lego']], Shopping: [header, ['Milk']] }
  const copy = o => JSON.parse(JSON.stringify(o))

  it('finds no difference once only IDs were added', () => {
    const gas = fakeAppsScript({ sheets: copy(before), backup: copy(before) })
    gas.get({ type: 'chores' }); gas.get({ type: 'mia_wishlist' }); gas.get({ type: 'shopping' })
    expect(gas.sheet('Chores').get(1, 13)).toMatch(/^T/)
    runCompare(gas)
    expect(gas.logs.filter(l => /IDENTICAL/.test(l))).toHaveLength(3)
    expect(gas.logs.at(-1)).toMatch(/^3 tab\(s\) identical, 0 with differences/)
  })

  it('lists rows the family changed since, and changes nothing', () => {
    const gas = fakeAppsScript({ sheets: copy(before), backup: copy(before) })
    gas.get({ type: 'chores' })
    gas.post({ type: 'chores', action: 'add', name: 'Mow' })
    const prod = JSON.stringify(gas.sheet('Chores').rows())
    runCompare(gas)
    expect(gas.logs.find(l => l.startsWith('Chores:'))).toMatch(/2 rows in the backup, 3 now — DIFFERENT.*Only in the backup.*none.*Only now.*row 3 "Mow"/)
    expect(JSON.stringify(gas.sheet('Chores').rows())).toBe(prod)
  })
})

// Recipes are found by Meal ID only (Phase 0.4): a row number alone, or a
// Meal ID that isn't there, is refused — never a silent "ok"
describe('recipes by Meal ID only', () => {
  const setup = () => fakeAppsScript({ sheets: { MealIdeas: [['Name', 'Meal ID'], ['Tacos', 'M22222'], ['Soup', 'M33333']] } })

  it('edits and deletes the recipe with that Meal ID', () => {
    const gas = setup()
    expect(gas.post({ type: 'mealideas', action: 'update', mealId: 'M33333', name: 'Lentil soup' }).status).toBe('ok')
    expect(gas.sheet('MealIdeas').get(3, 1)).toBe('Lentil soup')
    expect(gas.post({ type: 'mealideas', action: 'delete', mealId: 'M22222' }).status).toBe('ok')
    expect(gas.sheet('MealIdeas').rows().slice(1).map(r => r[0])).toEqual(['Lentil soup'])
  })

  it('refuses a row number alone, or an unknown Meal ID, and changes nothing', () => {
    const gas = setup()
    const before = JSON.stringify(gas.sheet('MealIdeas').rows())
    for (const fields of [{ idx: 2 }, { mealId: 'M99999' }, {}]) {
      expect(gas.post({ type: 'mealideas', action: 'update', name: 'X', ...fields })).toMatchObject({ code: 'changed' })
      expect(gas.post({ type: 'mealideas', action: 'delete', ...fields })).toMatchObject({ code: 'changed' })
    }
    expect(JSON.stringify(gas.sheet('MealIdeas').rows())).toBe(before)
  })
})

// Reads by POST, the bundled read and the change stamps (Phase 0.5)
describe('reads by POST and the bundled read', () => {
  const setup = () => fakeAppsScript({ sheets: {
    Chores: [chore('Dishes'), chore('Mow')],
    AvaWishlist: [['Lego']],
    MealIdeas: [['Name', 'Meal ID'], ['Tacos', 'M22222']],
  } })
  const bundle = (gas, reads, extra = {}) => gas.post({ type: 'bundle', action: 'read', reads: JSON.stringify(reads), ...extra })

  it('answers a read sent by POST exactly like the same read by GET', () => {
    const gas = setup()
    const byGet = gas.get({ type: 'chores' })
    expect(gas.post({ type: 'chores', action: 'read' })).toEqual(byGet)
    expect(byGet.map(t => t.name)).toEqual(['Dishes', 'Mow'])
  })

  it('refuses a read by POST without a valid session', () => {
    const gas = setup()
    expect(gas.post({ type: 'chores', action: 'read', session: 'nope' })).toMatchObject({ authRequired: true, code: 'auth' })
    expect(bundle(gas, [{ type: 'chores' }], { session: 'nope' })).toMatchObject({ authRequired: true, code: 'auth' })
  })

  it('takes no lock for a read, and writes nothing', () => {
    const gas = fakeAppsScript({ sheets: { AvaWishlist: [['Lego', 'W22222']], MealIdeas: [['Name', 'Meal ID'], ['Tacos', 'M22222']] } })
    const before = JSON.stringify([gas.sheet('AvaWishlist').rows(), gas.sheet('MealIdeas').rows()])
    gas.post({ type: 'bundle', action: 'read', reads: JSON.stringify([{ type: 'ava_wishlist' }, { type: 'mealideas' }]) })
    expect(gas.stats.locks).toBe(0)
    expect(JSON.stringify([gas.sheet('AvaWishlist').rows(), gas.sheet('MealIdeas').rows()])).toBe(before)
    expect(gas.props.has('chg')).toBe(false)
  })

  it('returns every read in one answer, in order, each as it would be alone', () => {
    const gas = setup()
    const out = bundle(gas, [{ type: 'chores' }, { type: 'ava_wishlist' }, { type: 'mealideas' }, { type: 'upcoming', days: 2 }].slice(0, 3))
    expect(out.results).toHaveLength(3)
    expect(out.results[0]).toEqual(gas.get({ type: 'chores' }))
    expect(out.results[1]).toEqual(gas.get({ type: 'ava_wishlist' }))
    expect(out.results[2]).toEqual(gas.get({ type: 'mealideas' }))
    expect(out.stamps).toEqual({})
  })

  it("one read failing doesn't fail the others, and says what kind of failure it was", () => {
    const gas = setup()
    const out = bundle(gas, [{ type: 'chores' }, { type: 'nonsense' }, { type: 'bundle' }, { type: 'ava_wishlist' }])
    expect(out.results[0]).toHaveLength(2)
    expect(out.results[1]).toMatchObject({ error: expect.stringMatching(/unknown type/), code: 'invalid' })
    expect(out.results[2]).toMatchObject({ code: 'invalid' })
    expect(out.results[3]).toHaveLength(1)
  })

  it('refuses a malformed or oversized bundle', () => {
    const gas = setup()
    expect(gas.post({ type: 'bundle', action: 'read', reads: 'not json' })).toMatchObject({ code: 'invalid' })
    expect(gas.post({ type: 'bundle', action: 'read', reads: '{"type":"chores"}' })).toMatchObject({ code: 'invalid' })
    expect(bundle(gas, Array.from({ length: 31 }, () => ({ type: 'chores' })))).toMatchObject({ code: 'invalid' })
    expect(bundle(gas, Array.from({ length: 30 }, () => ({ type: 'chores' }))).results).toHaveLength(30)
  })

  it('still answers a plain GET (apps from before this phase)', () => {
    const gas = setup()
    expect(gas.get({ type: 'chores' })).toHaveLength(2)
    expect(gas.get({ type: 'chores', session: 'nope' })).toMatchObject({ code: 'auth' })
  })
})

describe('"last changed" stamps', () => {
  const stamps = gas => JSON.parse(gas.props.get('chg') || '{}')

  it('stamps the table a saved write changed, and only that one', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')], AvaWishlist: [] } })
    expect(gas.post({ type: 'chores', action: 'add', name: 'Mow' }).status).toBe('ok')
    expect(Object.keys(stamps(gas))).toEqual(['chores'])
    gas.post({ type: 'ava_wishlist', action: 'add', text: 'Skates' })
    expect(Object.keys(stamps(gas)).sort()).toEqual(['ava_wishlist', 'chores'])
    expect(stamps(gas).chores).toBeGreaterThan(0)
  })

  it("doesn't stamp a write that was refused", () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    expect(gas.post({ type: 'chores', action: 'delete', uid: 'T99999' })).toMatchObject({ code: 'changed' })
    expect(gas.props.has('chg')).toBe(false)
  })

  it('counts a grocery change as the shopping table, and a bundle hands the stamps back', () => {
    const gas = fakeAppsScript({ sheets: {} })
    expect(gas.post({ type: 'grocery', action: 'add', item: 'Milk' }).status).toBe('ok')
    expect(Object.keys(stamps(gas))).toEqual(['shopping'])
    const out = gas.post({ type: 'bundle', action: 'read', reads: JSON.stringify([{ type: 'grocery' }]) })
    expect(out.results[0]).toEqual(['Milk'])
    expect(out.stamps.shopping).toBe(stamps(gas).shopping)
  })

  it('an empty bundle is a cheap "what changed?" check: stamps only, no sheet read', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [chore('Dishes')] } })
    gas.post({ type: 'chores', action: 'add', name: 'Mow' })
    const out = gas.post({ type: 'bundle', action: 'read', reads: '[]' })
    expect(out.results).toEqual([])
    expect(Object.keys(out.stamps)).toEqual(['chores'])
  })

  it('keeps the other script settings and any remembered requests', () => {
    const gas = fakeAppsScript({ sheets: { Chores: [] } })
    gas.post({ type: 'chores', action: 'add', name: 'A', rid: 'r1' })
    expect(gas.props.get('CLIENT_ID')).toBe('test-client')
    expect([...gas.props.keys()].sort()).toEqual(['CLIENT_ID', 'chg', 'rid:r1'])
  })
})

// The public script names nobody: the household comes from the spreadsheet
describe('household profile', () => {
  it('reads people from the wishlist tabs when there is no Household tab', () => {
    const gas = fakeAppsScript({ sheets: { MomWishlist: [], AvaWishlist: [], MiaWishlist: [] } })
    const h = gas.get({ type: 'household' })
    expect(h.people).toEqual([
      { name: 'Mom', role: 'parent' }, { name: 'Dad', role: 'parent' },
      { name: 'Ava', role: 'kid' }, { name: 'Mia', role: 'kid' },
    ])
    expect(h).toMatchObject({ collection: null, packing: null, outingStarters: null, location: null })
  })

  it('takes the Household tab, rounds home, and keeps the wrestling columns', () => {
    const people = [{ name: 'Mom', role: 'parent' }, { name: 'Ava', role: 'kid' }]
    const gas = fakeAppsScript({ sheets: { Household: [
      ['people', JSON.stringify(people)],
      ['location', JSON.stringify({ lat: 12.3456, lon: -65.4321 })], // privacy-check: allow
      ['packing', 'not json'],
    ] } })
    const h = gas.get({ type: 'household' })
    expect(h.people).toEqual(people)
    expect(h.location).toEqual({ lat: 12.35, lon: -65.43 })
    expect(h.packing).toBeNull()
    expect(gas.run("hubCfg_('wrestling').fields.packedAva")).toBe('Packed Ava')
  })

  it('is refused without a session', () => {
    const gas = fakeAppsScript({ sheets: {} })
    expect(gas.get({ type: 'household', session: 'nope' })).toMatchObject({ authRequired: true })
  })
})

describe('household profile: access and incomplete setup', () => {
  const household = { Household: [['people', JSON.stringify([{ name: 'Ava', role: 'kid' }])]] }

  it('gives nothing to a visitor without a current session, however it is asked', () => {
    const gas = fakeAppsScript({ sheets: household })
    gas.sheet('Sessions').appendRow(['old', 'someone@example.com', '', '2020-01-01T00:00:00Z']) // privacy-check: allow
    const asks = [
      { type: 'household', session: '' },
      { type: 'household', session: 'old' },
      { action: 'read', type: 'household', session: 'guess' },
      { action: 'read', type: 'bundle', reads: JSON.stringify([{ type: 'household' }]), session: '' },
    ]
    for (const ask of asks) {
      for (const answer of [gas.get(ask), gas.post(ask)]) {
        expect(answer).toMatchObject({ authRequired: true })
        expect(JSON.stringify(answer)).not.toContain('Ava')
      }
    }
  })

  it('says when names were guessed from the tabs and leaves unset settings empty', () => {
    const gas = fakeAppsScript({ sheets: { AvaWishlist: [] } })
    expect(gas.get({ type: 'household' })).toMatchObject({ peopleFrom: 'tabs', outingStarters: null, packing: null })
  })
})

describe('adding a calendar event', () => {
  const setup = () => {
    const gas = fakeAppsScript({ sheets: {} })
    gas.run('var made = []; Calendar = { Events: { insert: function (e) { made.push(e); return { id: "ev" + made.length } } } }')
    return { gas, made: () => JSON.parse(gas.run('JSON.stringify(made)')), add: f => gas.post({ type: 'calendar_event', action: 'add', title: 'Dentist', date: '2027-03-31', ...f }) }
  }

  it('makes an all-day event, or a timed one an hour long, or to the end given', () => {
    const t = setup()
    t.add({}); t.add({ start: '15:30' }); t.add({ start: '09:00', end: '11:15' }); t.add({ start: '23:30' })
    const [allDay, hour, range, late] = t.made()
    expect([allDay.start, allDay.end]).toEqual([{ date: '2027-03-31' }, { date: '2027-04-01' }])
    expect([hour.start.dateTime, hour.end.dateTime]).toEqual(['2027-03-31T15:30:00', '2027-03-31T16:30:00'])
    expect(range.end.dateTime).toBe('2027-03-31T11:15:00')
    expect(late.end.dateTime).toBe('2027-04-01T00:30:00')
    expect(hour.start.timeZone).toBeTruthy()
  })

  it('refuses what it can’t make, and writes nothing', () => {
    const t = setup()
    for (const bad of [{ title: ' ' }, { date: '2027-02-30' }, { date: 'soon' }, { start: '25:00' }, { end: '10:00' }, { start: '10:00', end: '09:00' }]) {
      expect(t.add(bad).error).toBeTruthy()
    }
    expect(t.made()).toEqual([])
  })

  it('adds a repeated send once, and needs a session', () => {
    const t = setup()
    t.add({ rid: 'same' }); t.add({ rid: 'same' })
    expect(t.made()).toHaveLength(1)
    expect(t.add({ session: 'nope' })).toMatchObject({ authRequired: true })
    expect(t.made()).toHaveLength(1)
  })
})
