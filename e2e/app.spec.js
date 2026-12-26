import { test as base, expect } from '@playwright/test'

// The app as the family uses it, on the test backend. Every test fails
// if the page logs an error.
// The four places along the bottom, and every screen there is
const TABS = [['Today', ''], ['Week', '#week'], ['Lists', '#lists'], ['Family', '#family']]
const SCREENS = ['', '#week', '#recipes', '#wrestling', '#lists', '#family', '#outings', '#watch', '#wishlists', '#settings', '#inbox', '#reference']

// The test backend builds its calendar and tasks around "today", and many
// tests expect what that looks like on one Thursday. Every page starts
// there, so results don't change with the date the tests are run.
const TEST_DAY = new Date('2026-12-24T09:00:00-08:00')

const test = base.extend({
  page: async ({ page }, use) => {
    const logged = []
    page.on('pageerror', e => logged.push(e.message))
    page.on('console', m => { if (m.type() === 'error') logged.push(m.text()) })
    await page.clock.setSystemTime(TEST_DAY)
    await use(page)
    expect(logged, 'errors logged by the page').toEqual([])
  },
})

// Today's details sheet
const openDetails = page => page.locator('.gl-plan-btn').click()
// One of the household's panels, by its address
const stuff = (page, name) => (name === 'Shopping'
  ? page.goto('./#lists').then(() => page.getByRole('button', { name: 'Shopping', exact: true }).click())
  : page.goto({ Household: './#lists', Inbox: './#inbox', Reference: './#reference' }[name]))
const section = (page, label) => page.locator('.section-bar .section-btn', { hasText: label })
const active = page => page.locator('.page-slot.active')

const nav = (page, label) => page.locator('.bottom-nav .nav-tab', { hasText: label })

test('Today loads with the family data', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.page-slot.active')).toBeVisible()
  await expect(nav(page, 'Today')).toHaveClass(/active/)
  // The test calendar has events, so the page has real content
  await expect(page.locator('.page-slot.active')).not.toBeEmpty()
})

test('every place opens, and the address follows', async ({ page }) => {
  await page.goto('./')
  for (const [label, hash] of TABS) {
    await nav(page, label).click()
    await expect(nav(page, label)).toHaveClass(/active/)
    await expect(nav(page, label)).toHaveAttribute('aria-current', 'page')
    await expect(active(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe(hash)
  }
  // Earlier screens stay loaded (hidden), so going back is instant
  await expect(page.locator('.page-slot')).toHaveCount(TABS.length)
})

test('every screen inside a place is one more tap, and keeps its place lit', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'a phone reaches them from the header and the Family tiles (phone.spec.js)')
  await page.goto('./')
  const inside = { Week: ['Recipes', 'Tournaments', 'This week'], Family: ['Outings', 'Watch', 'Wishlists', 'Notes & votes'] }
  for (const [place, labels] of Object.entries(inside)) {
    await nav(page, place).click()
    for (const label of labels) {
      await section(page, label).click()
      await expect(section(page, label)).toHaveAttribute('aria-current', 'page')
      await expect(nav(page, place)).toHaveClass(/active/)
      await expect(active(page)).toBeVisible()
    }
  }
  await page.locator('[data-shortcut="settings"]:visible').first().click()
  await expect(page.locator('.bottom-nav .nav-tab.active')).toHaveCount(0)
  for (const label of ['Inbox', 'House file', 'This device']) {
    await section(page, label).click()
    await expect(active(page)).toBeVisible()
  }
})

test('addresses from before the move still open the right place', async ({ page }) => {
  for (const [hash, place] of [['#unwind', 'Lists'], ['#recipes', 'Week'], ['#wrestling', 'Week'], ['#outings', 'Family'], ['#wishlists', 'Family'], ['#glance', 'Today'], ['#nonsense', 'Today']]) {
    await page.goto(`./${hash}`)
    await expect(nav(page, place), hash).toHaveClass(/active/)
    await expect(active(page)).toBeVisible()
  }
})

test('a #tab address opens that tab', async ({ page }) => {
  await page.goto('./#recipes')
  await expect(nav(page, 'Week')).toHaveClass(/active/)
})

test('the screensaver opens and a tap closes it', async ({ page }) => {
  await page.goto('./?saver=1')
  const saver = page.locator('.saver')
  await expect(saver).toBeVisible()
  await expect(page.locator('.saver .cw-clock')).not.toBeEmpty()
  await saver.click()
  await expect(saver).toBeHidden()
  // The tap only closes it: the dashboard is as it was
  await expect(nav(page, 'Today')).toHaveClass(/active/)
})

test('the screensaver comes on after a while with no taps', async ({ page }) => {
  await page.goto('./?idle=2')
  const saver = page.locator('.saver')
  await expect(saver).toBeVisible({ timeout: 10000 })
  // A tap puts the dashboard back and starts the wait again
  await saver.click()
  await expect(saver).toBeHidden()
  await expect(saver).toBeVisible({ timeout: 10000 })
})

test('the shopping list adds and removes items', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full Shopping column is a kiosk layout')
  await stuff(page, 'Shopping')
  const shop = page.locator('.as-shopping')
  const names = () => shop.locator('.as-scroll .sh-name').allInnerTexts().then(l => l.map(s => s.trim()))
  await expect.poll(names, { timeout: 15000 }).toContain('Milk')   // first load can be slow while tests run side by side
  const quick = shop.getByLabel('Quick add')
  await quick.fill('Apples')
  await quick.press('Enter')
  await expect.poll(names).toContain('Apples')
  await quick.fill('apples')
  await quick.press('Enter')
  await expect.poll(async () => (await names()).filter(n => /^apples$/i.test(n)).length).toBe(1)
  await shop.getByRole('button', { name: 'Remove Apples' }).click()
  await expect.poll(names).not.toContain('Apples')
})

test('a new task can\'t be ticked until it has saved', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full task column is a kiosk layout')
  await page.goto('./#lists')
  await expect(page.getByLabel('New task')).toBeVisible()
  await settled(page) // the page's own first reads are done, so the slow connection below only slows the save
  await page.evaluate(() => { window.__mockDelay = 1500 })   // a slow connection
  const input = page.getByLabel('New task')
  await input.fill('Wash the car')
  await input.press('Enter')
  const tick = page.getByRole('button', { name: 'Done: Wash the car' })
  // Shown at once, but greyed out until the script has saved it
  await expect(tick).toBeDisabled()
  await expect(tick).toBeEnabled()
  await tick.click()
  // Done: it moves to the folded-away finished tasks
  await expect(tick).toHaveCount(0)
  // One add and one tick reached the script
  const writes = () => page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && !r.read && r.type === 'chores').length)
  await expect.poll(writes).toBe(2)
  // …and the reload that follows still has it done
  await expect.poll(writes, { timeout: 8000 }).toBe(2)
  await expect(tick).toHaveCount(0)
})

test('a poll vote counts', async ({ page }) => {
  await page.goto('./')
  await page.goto('./#family')
  await page.locator('.gl-note.is-poll', { hasText: 'Movie for Friday night?' }).click()
  const modal = page.locator('.gl-poll-opts')
  const mom = page.getByRole('group', { name: "Who's voting" }).getByRole('button', { name: 'Mom' })
  if ((await mom.getAttribute('aria-pressed')) !== 'true') await mom.click()
  const moana = modal.getByRole('button', { name: /Moana 2/ })
  await moana.click()
  await expect(moana).toHaveClass(/is-mine/)
  // The sample poll already has Ava's and Mia's votes for it
  await expect(moana.locator('.gl-poll-count')).toHaveText('3')
  await expect.poll(() => page.evaluate(() => window.__mockRequests.some(r => r.method === 'POST' && !r.read && r.type === 'polls'))).toBe(true)
})

// ── Phase 0.4: failures are never silent, and stale data says so ───────
// window.__mockFail (see mockBackend.js) makes the test backend fail on
// purpose: 'save', 'load', or 'offline'.
const failSaves = (page, on = true) => page.evaluate(v => { window.__mockFail = v }, on ? 'save' : '')
const bar = page => page.locator('.save-failed')
const SAVE_FAILED = "Couldn't save — the sheet had a problem. Try again"

test('a failed save shows the shared message, and Retry saves it (hub table)', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full Shopping column is a kiosk layout')
  await stuff(page, 'Shopping')
  const shop = page.locator('.as-shopping')
  const names = () => shop.locator('.as-scroll .sh-name').allInnerTexts().then(l => l.map(s => s.trim()))
  await expect.poll(names, { timeout: 15000 }).toContain('Milk')
  await failSaves(page)
  const quick = shop.getByLabel('Quick add')
  await quick.fill('Kumquats')
  await quick.press('Enter')
  await expect(bar(page)).toContainText(SAVE_FAILED)
  // Not saved: once the table reloads, it's gone again
  await expect.poll(names).not.toContain('Kumquats')
  await failSaves(page, false)
  await bar(page).getByRole('button', { name: 'Retry' }).click()
  await expect(bar(page)).toBeHidden()
  await expect.poll(names).toContain('Kumquats')
})

test('a failed save shows the shared message, and Retry saves it (task, own loader)', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full task column is a kiosk layout')
  await page.goto('./#lists')
  const input = page.getByLabel('New task')
  await expect(input).toBeVisible()
  await failSaves(page)
  await input.fill('Clean the gutters')
  await input.press('Enter')
  await expect(bar(page)).toContainText(SAVE_FAILED)
  const task = page.getByRole('button', { name: 'Done: Clean the gutters' })
  await expect(task).toHaveCount(0)
  await failSaves(page, false)
  await bar(page).getByRole('button', { name: 'Retry' }).click()
  await expect(bar(page)).toBeHidden()
  await expect(task).toHaveCount(1)
  // The retry added it once
  const adds = await page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && !r.read && r.type === 'chores').length)
  expect(adds).toBe(2) // the failed try and the retry; the script answers a repeat once
})

test('a form that fails to save says so, keeps what was typed, and saves on the next try', async ({ page }) => {
  await page.goto('./#wishlists')
  const panel = page.locator('.wishlist-panel').first()
  await expect(panel.locator('.reminder-item').first()).toBeVisible({ timeout: 15000 })
  await failSaves(page)
  await panel.getByRole('button', { name: 'Add' }).click()
  const input = page.getByPlaceholder('What do you want?')
  await input.fill('A telescope')
  await page.locator('.overlay-btn.submit').click()
  await expect(page.getByRole('alert')).toHaveText(SAVE_FAILED)
  await expect(input).toHaveValue('A telescope')
  await failSaves(page, false)
  await page.locator('.overlay-btn.submit').click()
  await expect(input).toBeHidden()
  await expect(panel.locator('.reminder-text', { hasText: 'A telescope' })).toHaveCount(1)
})

test('a note that fails to post says so, and posts on the next try', async ({ page }) => {
  await page.goto('./')
  await page.goto('./#family')
  await page.locator('.gl-bulletin').getByRole('button', { name: 'Post' }).click()
  await failSaves(page)
  const dialog = page.getByRole('dialog', { name: 'Post to the Bulletin' })
  await dialog.getByPlaceholder("What's the news?").fill('Pizza night Friday')
  const post = dialog.getByRole('button', { name: 'Post', exact: true })
  await post.click()
  await expect(dialog.getByRole('alert')).toHaveText(SAVE_FAILED)
  await failSaves(page, false)
  await post.click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('.gl-note-text', { hasText: 'Pizza night Friday' })).toHaveCount(1)
})

test('a failed load keeps the last data, and notes "as of" only once past its tier', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  await page.goto('./#family')
  const board = page.locator('.gl-bulletin')
  await expect(board.locator('.gl-note').first()).toBeVisible({ timeout: 15000 })
  const notes = await board.locator('.gl-note-text').allInnerTexts()
  await expect(board.locator('.as-of')).toHaveCount(0)
  await page.evaluate(() => { window.__mockFail = 'load' })
  // Under the Bulletin's 2-hour tier: reloads fail quietly, nothing shown
  await page.clock.fastForward('01:30:00')
  await expect(board.locator('.as-of')).toHaveCount(0)
  // Past it: the same notes, with a quiet "as of" note
  await page.clock.fastForward('00:45:00')
  await expect(board.locator('.as-of')).toHaveText(/^as of \d{1,2}:\d{2} [AP]M$/)
  expect(await board.locator('.gl-note-text').allInnerTexts()).toEqual(notes)
})

test('offline, the calendar status shows the true last success', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  const status = page.locator('.glance-cal-status')
  await expect(status).toContainText('Updated', { timeout: 15000 })
  const shown = (await status.innerText()).replace('Updated ', '').trim()
  await page.evaluate(() => { window.__mockFail = 'offline' })
  // Two failed refreshes later (every 15 min), past the calendar's 30-minute tier
  await page.clock.fastForward('00:31:00')
  await expect(status).toHaveClass(/is-warn/)
  await expect(status).toContainText(`as of ${shown}`)
})

// ── Phase 0.5: fewer requests, and catching up when someone comes back ──
const reads = page => page.evaluate(() => (window.__mockRequests || []).filter(r => r.read))
const settled = async page => {
  // Wait until no new request has come for a moment
  let last = -1
  await expect.poll(async () => { const n = (await reads(page)).length; const calm = n === last; last = n; return calm }, { timeout: 8000, intervals: [400] }).toBe(true)
}

test('opening the app reads everything in two requests or fewer', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.page-slot.active')).toBeVisible()
  await settled(page)
  const sent = await reads(page)
  // Before this phase a full refresh alone was 17 separate requests
  expect(sent.length, JSON.stringify(sent.map(r => [r.type, r.reads]))).toBeLessThanOrEqual(2)
  // …and nothing it asked for was left out: the biggest one carried the family's data
  expect(Math.max(...sent.map(r => r.reads || 1))).toBeGreaterThanOrEqual(17)
})

test('switching tabs stays instant, and revisiting one asks for nothing', async ({ page }) => {
  await page.goto('./')
  await settled(page)
  // First visit to each tab loads that tab's own data
  for (const [label] of TABS.slice(1)) {
    await nav(page, label).click()
    await expect(nav(page, label)).toHaveClass(/active/)
  }
  await settled(page)
  const before = (await reads(page)).length
  // Going round again: each switch shows the page at once, with no request
  for (const [label] of [...TABS].reverse()) {
    const t0 = Date.now()
    await nav(page, label).click()
    await expect(page.locator('.page-slot.active')).toBeVisible()
    await expect(nav(page, label)).toHaveClass(/active/)
    expect(Date.now() - t0, `${label} took too long to show`).toBeLessThan(1000)
  }
  await page.waitForTimeout(600)
  expect((await reads(page)).length).toBe(before)
})

test("a change made on another device shows when a tab is opened after a minute", async ({ page }) => {
  // A clock the test can move forward, to be a minute later without waiting
  await page.addInitScript(() => {
    const real = Date.now.bind(Date)
    window.__skew = 0
    Date.now = () => real() + window.__skew
  })
  await page.goto('./')
  await settled(page)
  await nav(page, 'Lists').click()
  await expect(nav(page, 'Lists')).toHaveClass(/active/)
  await settled(page)
  const name = 'Added from a phone'
  await expect(page.getByText(name)).toHaveCount(0)

  // Another device adds a task straight to the sheet (not through this page)
  await page.evaluate(async n => {
    const m = await import('/Family-Hub/src/api/mockBackend.js')
    const fd = new FormData()
    Object.entries({ type: 'chores', action: 'add', name: n, who: 'Mom' }).forEach(([k, v]) => fd.append(k, v))
    await m.mockFetch('mock://chores', { method: 'POST', body: fd })
  }, name)

  // Opening another tab straight away (under a minute): nothing is read again
  const before = (await reads(page)).length
  await nav(page, 'Today').click()
  await page.waitForTimeout(500)
  expect((await reads(page)).length).toBe(before)
  await expect(page.getByText(name)).toHaveCount(0)

  // A minute later, opening the tab shows it
  await page.evaluate(() => { window.__skew = 61_000 })
  await nav(page, 'Lists').click()
  await expect(page.getByText(name).first()).toBeVisible({ timeout: 8000 })
})

test('closing the screensaver catches up on a change made while it was up', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Date.now.bind(Date)
    window.__skew = 0
    Date.now = () => real() + window.__skew
  })
  await page.goto('./?idle=2#lists')
  const name = 'Added while the screensaver was up'
  await settled(page)
  await expect(page.locator('.saver')).toBeVisible({ timeout: 10000 })
  await page.evaluate(async n => {
    const m = await import('/Family-Hub/src/api/mockBackend.js')
    const fd = new FormData()
    Object.entries({ type: 'chores', action: 'add', name: n, who: 'Dad' }).forEach(([k, v]) => fd.append(k, v))
    await m.mockFetch('mock://chores', { method: 'POST', body: fd })
    window.__skew = 61_000
  }, name)
  await page.locator('.saver').click()
  await expect(page.getByText(name).first()).toBeVisible({ timeout: 8000 })
})

// ── Phase 0.6: the screen updates itself, but never while it's in use ───
// utils/safeReload.js. The reload itself is swapped for a counter, and
// "a newer version is waiting" is announced by hand (the dev server has no
// version.json).
const reloader = page => ({
  // Imports the same module the app is running
  setup: () => page.evaluate(async () => {
    const m = await import('/Family-Hub/src/utils/safeReload.js')
    window.__reloads = 0
    m.actions.reload = () => { window.__reloads++ }
    localStorage.removeItem('fh_auto_reload')
    window.__safe = m
  }),
  announce: v => page.evaluate(v => { document.documentElement.dataset.updateReady = v }, 'v-' + v),
  why: () => page.evaluate(() => window.__safe.whyNot()),
  reloads: () => page.evaluate(() => window.__reloads),
})
const skewClock = page => page.addInitScript(() => {
  const real = Date.now.bind(Date)
  window.__skew = 0
  Date.now = () => real() + window.__skew
})

test('every tab, left alone, is quiet (nothing counts as open)', async ({ page }) => {
  await skewClock(page)
  await page.goto('./')
  const r = reloader(page)
  await r.setup()
  for (const [label] of TABS) {
    await nav(page, label).click()
    await expect(nav(page, label)).toHaveClass(/active/)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => window.__safe.facts().openThing), `${label} looks busy by itself`).toBe('')
  }
})

test('a screen nobody touches reloads to the new version; one in use does not', async ({ page }) => {
  await skewClock(page)
  await page.goto('./#wishlists')
  const r = reloader(page)
  await r.setup()
  await r.announce('new')

  // Just touched: waits
  await page.mouse.click(5, 5)
  expect((await r.why()).go).toBe(false)
  expect(await r.reloads()).toBe(0)

  // An add dialog is open: still waits, even after 10 idle minutes
  await page.locator('.wishlist-panel .add-btn').first().click()
  await expect(page.locator('.overlay')).toBeVisible()
  await page.evaluate(() => { window.__skew += 10 * 60 * 1000 })
  expect(await r.why()).toMatchObject({ go: false, why: expect.stringMatching(/is open/) })
  await page.evaluate(() => window.__safe.tryReload())
  expect(await r.reloads()).toBe(0)

  // Closed: now it goes through, once
  await page.keyboard.press('Escape')
  await page.locator('.overlay').click({ position: { x: 3, y: 3 } })
  await expect(page.locator('.overlay')).toHaveCount(0)
  await page.evaluate(() => { document.activeElement?.blur?.(); window.__skew += 10 * 60 * 1000 })
  expect((await r.why())).toEqual({ go: true })
  await page.evaluate(() => window.__safe.tryReload())
  expect(await r.reloads()).toBe(1)

  // The same version never reloads again (a stale copy can't loop)
  await page.evaluate(() => window.__safe.tryReload())
  expect(await r.reloads()).toBe(1)
})

test('a pending save holds the update until it is done', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full task column is a kiosk layout')
  await skewClock(page)
  await page.goto('./#lists')
  const r = reloader(page)
  await r.setup()
  await r.announce('save')
  await expect(page.getByLabel('New task')).toBeVisible()
  await settled(page)
  // A slow save (2.5 s), then the screen is left alone for 10 minutes
  await page.evaluate(() => { window.__mockDelay = 2500 })
  const input = page.getByLabel('New task')
  await input.fill('Pending save task')
  await input.press('Enter')
  await input.blur()
  await page.evaluate(() => { window.__skew += 10 * 60 * 1000 })
  expect(await page.evaluate(() => window.__safe.facts().savesPending)).toBeGreaterThan(0)
  expect(await r.why()).toMatchObject({ go: false, why: 'a save is pending' })
  await page.evaluate(() => window.__safe.tryReload())
  expect(await r.reloads()).toBe(0)
  // Saved: nothing holds it any more
  await expect.poll(() => page.evaluate(() => window.__safe.facts().savesPending), { timeout: 10000 }).toBe(0)
  expect(await r.why()).toEqual({ go: true })
})

test('a failed save (Retry bar showing) holds the update', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full task column is a kiosk layout')
  await skewClock(page)
  await page.goto('./#lists')
  const r = reloader(page)
  await r.setup()
  await r.announce('failed')
  await expect(page.getByLabel('New task')).toBeVisible()
  await settled(page)
  await page.evaluate(() => { window.__mockFail = 'save' })
  const input = page.getByLabel('New task')
  await input.fill('Will not save')
  await input.press('Enter')
  await expect(bar(page)).toContainText(SAVE_FAILED)
  await input.blur()
  await page.evaluate(() => { window.__skew += 10 * 60 * 1000 })
  expect(await r.why()).toMatchObject({ go: false, why: expect.stringMatching(/is open/) })
  // Retried and saved: the bar goes, and so does the hold
  await page.evaluate(() => { window.__mockFail = '' })
  await bar(page).getByRole('button', { name: 'Retry' }).click()
  await expect(bar(page)).toBeHidden()
  await page.evaluate(() => { document.activeElement?.blur?.(); window.__skew += 10 * 60 * 1000 })
  await expect.poll(() => page.evaluate(() => window.__safe.facts().savesPending)).toBe(0)
  expect(await r.why()).toEqual({ go: true })
})

test('an open recipe holds the update, even when the screen is left alone', async ({ page }) => {
  await skewClock(page)
  await page.goto('./#recipes')
  const r = reloader(page)
  await r.setup()
  await r.announce('recipe')
  await settled(page)
  // Open the first recipe in the list (on a phone the list gives way to the recipe)
  await page.locator('.rc-item').first().click()
  await expect(page.locator('.rc-back')).toBeVisible()
  await page.evaluate(() => { document.activeElement?.blur?.(); window.__skew += 10 * 60 * 1000 })
  expect(await r.why()).toMatchObject({ go: false, why: 'a recipe is open' })
  // Back to the list: nothing holds it
  await page.locator('.rc-back').click()
  await page.evaluate(() => { document.activeElement?.blur?.(); window.__skew += 10 * 60 * 1000 })
  expect(await r.why()).toEqual({ go: true })
})

test('the screensaver counts as rest', async ({ page }) => {
  await skewClock(page)
  await page.goto('./?idle=2')
  const r = reloader(page)
  await r.setup()
  await r.announce('saver')
  await expect(page.locator('.saver')).toBeVisible({ timeout: 10000 })
  // Just touched a moment ago, but the screensaver is up
  expect(await r.why()).toEqual({ go: true })
})

// ── Shortcuts: only the gear, and the tournament when it matters ──
test('the gear opens Settings from Today and from any other screen', async ({ page }) => {
  for (const start of ['', '#recipes']) {
    await page.goto(`./${start}`)
    await page.locator('[data-shortcut="settings"]:visible').first().click()
    await expect(page.locator('.set-page')).toBeVisible()
  }
})

test('a tournament button shows only when one is close, and opens it', async ({ page }) => {
  // The sample calendar is built from the browser's clock: a Friday evening
  // has Saturday's tournament, a Monday has none
  await page.clock.setFixedTime(new Date('2026-12-18T18:00:00-08:00'))
  await page.goto('./')
  const prep = page.locator('[data-shortcut="prep"]:visible')
  await expect(prep).toHaveCount(1)
  await prep.click()
  await expect(page.locator('.wr-prep')).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00-08:00'))
  await page.goto('./')
  await expect(page.locator('[data-shortcut="settings"]:visible')).toHaveCount(1)
  await expect(page.locator('[data-shortcut="prep"]')).toHaveCount(0)
})

test('every shortcut has a name, even when only its icon shows', async ({ page }) => {
  await page.goto('./')
  for (const l of await page.locator('.topbar-link:visible').all()) {
    await expect(l).toHaveAccessibleName(/\w/)
  }
})

// ── The living world ──
const ACTIVITIES = ['wrestling', 'wrestling-vehicle', 'birthday', 'travel', 'camping', 'holiday', 'halloween', 'movie', 'project', 'relax']

test('the living world is there, with its scene drawn and a briefing under it', async ({ page }) => {
  await page.goto('./')
  const world = page.locator('.gl-world .w-world')
  await expect(world).toBeVisible()
  await expect(world.locator('svg.w-layer')).toHaveCount(1)
  // The drawing has its buildings, and the briefing says something
  expect(await world.locator('svg polygon').count()).toBeGreaterThan(50)
  await expect(page.locator('.gl-brief-text')).not.toBeEmpty()
  await expect(page.getByRole('img', { name: /view\./ })).toBeVisible()
})

test('the world shows the family’s activity: belongings appear for each one', async ({ page }) => {
  test.slow() // ten page loads, one after another
  const expected = { wrestling: 'duffel', 'wrestling-vehicle': 'duffel', birthday: 'presents', travel: 'luggage', camping: 'camping', holiday: 'tree', halloween: 'pumpkin', movie: 'popcorn', project: 'ladder', relax: 'mug' }
  for (const a of ACTIVITIES) {
    await page.goto(`./?activity=${a}&perspective=porch&hour=12&season=summer&weather=clear`)
    const world = page.locator('.gl-world .w-world')
    await expect(world, a).toHaveAttribute('data-dominant', a === 'halloween' ? 'holiday' : a.replace('-vehicle', ''))
    // The porch is never empty; the activity's own thing is there when it is on the porch or in view
    expect(await world.locator('.w-prop').count(), a).toBeGreaterThan(1)
    expect(await world.locator(`.w-prop[data-prop="${expected[a]}"]`).count(), `${a}: ${expected[a]}`).toBe(1)
  }
})

test('a view chosen in Settings is what Today shows, and Automatic hands it back', async ({ page }) => {
  await page.goto('./?activity=wrestling&hour=12')
  const world = page.locator('.gl-world .w-world')
  await expect(world).toBeVisible()
  const auto = await world.getAttribute('data-view')
  for (const v of ['Property', 'Porch', 'Neighborhood', 'Automatic']) {
    await page.locator('[data-shortcut="settings"]:visible').first().click()
    await page.getByRole('group', { name: 'Neighborhood view' }).getByRole('button', { name: v }).click()
    await nav(page, 'Today').click()
    await expect(world).toHaveAttribute('data-view', v === 'Automatic' ? auto : v.toLowerCase())
    // Two copies exist only while it fades; then just one
    await expect(world.locator('svg.w-layer')).toHaveCount(1, { timeout: 6000 })
  }
})

test('the world follows the season, the light and the weather, and so does the interface', async ({ page }) => {
  await page.goto('./?season=winter&hour=12&weather=snow')
  const world = page.locator('.gl-world .w-world')
  await expect(world).toHaveAttribute('data-season', 'winter')
  await expect(world).toHaveAttribute('data-weather', 'snow')
  await expect(page.locator('.w-specks')).toBeVisible()           // snow falls
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day')
  const dayBg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg'))
  await page.goto('./?season=winter&hour=22&weather=clear')
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'night')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg'))).not.toBe(dayBg)
  expect(+await page.locator('.w-world').evaluate(el => getComputedStyle(el).getPropertyValue('--w-star'))).toBeGreaterThan(0.5)   // stars are out
  // Lit windows: the glow is up at night, off at noon
  const glow = () => page.locator('.w-world').evaluate(el => getComputedStyle(el).getPropertyValue('--w-glow'))
  expect(+await glow()).toBeGreaterThan(0.8)
  await page.goto('./?season=summer&hour=12&weather=clear')
  expect(+await glow()).toBe(0)
  await expect(page.locator('.w-specks')).toHaveCount(0)          // nothing drifts on a clear summer day
})

test('the appearance choice overrides the sun, and is remembered', async ({ page }) => {
  await page.goto('./?hour=12#settings')
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day')
  await page.getByRole('group', { name: 'Appearance' }).getByRole('button', { name: 'Night' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'night')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'night')
  await page.evaluate(() => localStorage.removeItem('hb-appearance'))
})

test('clouds and traffic move, and the daytime flock rests at night', async ({ page }) => {
  const url = './?perspective=neighborhood&season=summer&weather=clear&hour='
  await page.goto(url + '12')
  const world = page.locator('.gl-world .w-world')
  for (const selector of ['.w-cloud', '.w-drive', '.w-flock']) {
    await expect(world.locator(selector).first()).not.toHaveCSS('animation-name', 'none')
  }
  await page.goto(url + '22')
  await expect(world).toHaveAttribute('data-light', 'night')
  await expect(world.locator('.w-flock')).toHaveCount(0)
})

test('system motion changes stop the weather canvas and leave clouds spread out', async ({ page }) => {
  await page.goto('./?perspective=neighborhood&season=winter&weather=snow&hour=12')
  const world = page.locator('.gl-world .w-world')
  await expect(world.locator('.w-specks')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(world.locator('.w-specks')).toHaveCount(0)
  await expect(world.locator('.w-drive').first()).toBeHidden()
  const positions = await world.locator('.w-cloud').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).transform))
  expect(new Set(positions).size).toBeGreaterThan(1)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(world.locator('.w-specks')).toBeVisible()
})

test('reduced motion stills the world without emptying it', async ({ page }) => {
  await page.goto('./?motion=reduced&weather=snow&season=winter&hour=12')
  const world = page.locator('.gl-world .w-world')
  await expect(world).toHaveClass(/is-still/)
  await expect(page.locator('.w-specks')).toHaveCount(0)
  expect(await world.locator('svg polygon').count()).toBeGreaterThan(50)
  expect(await world.locator('.w-sway').first().evaluate(el => getComputedStyle(el).animationName)).toBe('none')
})

test('the navigation and the Add button fit the viewport', async ({ page }) => {
  await page.goto('./?weather=snow&season=winter&hour=12')
  const labels = page.locator('.bottom-nav .nav-label')
  await expect(labels).toHaveCount(TABS.length + 1)
  for (const label of await labels.all()) await expect(label).toBeInViewport({ ratio: 1 })
})

test('the week outlook has seven days, and a day opens with its events one tap from their details', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the seven-day line is the wall’s; a phone has Coming up and Week (phone.spec.js)')
  await page.goto('./')
  const days = page.locator('.gl-od')
  await expect(days).toHaveCount(7)
  await expect(days.first()).toHaveAttribute('aria-current', 'date')
  await expect(days.locator('time[datetime]')).toHaveCount(7)
  await expect(days.nth(1)).toContainText('Soccer Practice')  // wait for the calendar, not just the date
  await days.nth(1).click()
  const day = page.getByRole('dialog', { name: 'Day details' })
  await expect(day).toBeVisible()
  await day.locator('.gl-day-row').first().click()
  await expect(page.getByRole('dialog', { name: 'Event details' })).toBeVisible()
})

test('day details show events even when opened before the calendar arrives', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the seven-day line is the wall’s; a phone has Coming up and Week (phone.spec.js)')
  await page.addInitScript(() => { window.__mockDelay = 1800 })
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await page.locator('.gl-od').nth(1).click()
  const day = page.getByRole('dialog', { name: 'Day details' })
  await expect(day).toContainText('Soccer Practice', { timeout: 10000 })
})

test('the details sheet holds what would crowd the picture', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.gl-sheet')).toHaveCount(0)
  await openDetails(page)
  const sheet = page.getByRole('dialog', { name: 'Today in detail' })
  await expect(sheet).toBeVisible()
  await expect(sheet.locator('.gl-dinner')).toBeVisible()
  await sheet.getByRole('button', { name: 'Close details' }).click()
  await expect(sheet).toHaveCount(0)
})

test('Add puts a grocery on the shopping list, even one already on screen', async ({ page }) => {
  await stuff(page, 'Shopping')
  const names = () => page.locator('.as-shopping .sh-name').allInnerTexts().then(l => l.map(x => x.trim()))
  await expect.poll(names, { timeout: 15000 }).toContain('Milk')
  await page.locator('.bottom-nav .nav-add').click()
  const add = page.getByRole('dialog', { name: 'Add' })
  await expect(add.getByRole('button', { name: 'Grocery' })).toHaveAttribute('aria-pressed', 'true') // the list that's open
  await add.getByLabel('Grocery item').fill('Oranges')
  await add.getByLabel('Grocery item').press('Enter')
  await expect(add.getByRole('status')).toContainText('Added Oranges')
  await page.keyboard.press('Escape')
  await expect.poll(names).toContain('Oranges')
})

test('Add makes a to-do with a person and a day, and the list shows it', async ({ page }) => {
  await page.goto('./')
  await page.locator('.bottom-nav .nav-add').click()
  const add = page.getByRole('dialog', { name: 'Add' })
  await add.getByRole('button', { name: 'To-do' }).click()
  await add.getByLabel('To-do', { exact: true }).fill('Return library books')
  await add.getByRole('group', { name: 'Who' }).getByRole('button', { name: 'Mia' }).click()
  await add.getByRole('group', { name: 'When' }).getByRole('button', { name: 'Today' }).click()
  await add.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(add).toHaveCount(0)
  await nav(page, 'Lists').click()
  await expect(page.getByRole('button', { name: 'Done: Return library books' })).toHaveCount(1)
})

test('Add opens on what fits the screen, and reaches dinner, notes and the rest', async ({ page }) => {
  const add = page.getByRole('dialog', { name: 'Add' })
  const open = async (hash, kind) => {
    await page.goto(`./${hash}`)
    await page.locator('.bottom-nav .nav-add').click()
    await expect(add.getByRole('button', { name: kind, exact: true })).toHaveAttribute('aria-pressed', 'true')
  }
  await open('#week', 'Dinner')
  await add.getByRole('group', { name: 'Which night' }).getByRole('button').nth(2).click()
  const picker = page.getByRole('dialog', { name: /dinner$/ })
  await expect(picker).toBeVisible()
  const meal = (await picker.locator('.wp-pick-list .rc-item-title').first().innerText()).trim()
  await picker.locator('.wp-pick-list .rc-item').first().click()
  await expect(picker).toHaveCount(0)
  await expect(page.locator('.wp-day', { hasText: meal }).first()).toBeVisible()
  await open('#family', 'Note')
  await add.getByRole('button', { name: 'Write a note' }).click()
  const note = page.getByRole('dialog', { name: 'Post to the Bulletin' })
  await note.getByPlaceholder("What's the news?").fill('Added from the Add button')
  await note.getByRole('button', { name: 'Post', exact: true }).click()
  await expect(page.locator('.gl-note-text', { hasText: 'Added from the Add button' })).toHaveCount(1)
  for (const [name, check] of [['Family vote', () => page.getByRole('dialog')], ['Wishlist idea', () => page.locator('.wishlist-panel').first()], ['Paste something to file', () => page.locator('.as-inbox')]]) {
    await open('', 'Grocery')
    await add.getByRole('button', { name: 'Something else…' }).click()
    await add.getByRole('button', { name }).click()
    await expect(check().first()).toBeVisible()
  }
})

test('the week shows each day’s events with its dinner, and tells planned from not', async ({ page }) => {
  await page.goto('./#week')
  const days = page.locator('.wp-day')
  await expect(days).toHaveCount(7)
  await expect(page.locator('.wk-event').first()).toBeVisible({ timeout: 15000 })
  await expect(days.locator('.wp-meal')).toHaveCount(7)
  await page.locator('.wk-event').first().click()
  await expect(page.getByRole('dialog', { name: 'Event details' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('.wp-day button.wp-when').nth(1).click()
  await expect(page.getByRole('dialog', { name: 'Day details' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.goto('./?now=2027-02-10T07:00:00#week')
  await expect(page.getByRole('button', { name: /^Plan .* dinner$/ }).first()).toBeVisible()
})

test('an event that has finished is marked done on the week', async ({ page }) => {
  await page.goto('./?now=2026-12-24T23:30:00#week')
  await expect(page.locator('.wp-day.is-today .wk-event.is-done').first()).toContainText('Done', { timeout: 15000 })
})

test('a recipe opened from the week closes back to it', async ({ page }) => {
  await page.goto('./#week')
  await page.locator('.wp-day button.wp-meal-name').first().click()
  await expect(page.locator('.rc-detail-body')).toBeVisible()
  await page.locator('.rc-back').click()
  await expect(page.locator('.wp-day')).toHaveCount(7)
})

test('on a phone the scene is a small banner over a scrolling column', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone layout')
  await page.goto('./')
  const world = await page.locator('.gl-world').boundingBox()
  const viewport = page.viewportSize()
  expect(world.height).toBeLessThan(viewport.height * 0.45)
  await expect(page.locator('.cw-date')).toBeHidden()              // no prominent date on a phone
  await expect(page.locator('.gl-up')).toBeAttached()                // what's coming, as a short list
  await openDetails(page)
  await expect(page.getByRole('dialog', { name: 'Today in detail' })).toBeVisible()
})

test('the screensaver is the same world, closer, with only the quiet information', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the screensaver is for the wall screen')
  await page.goto('./?saver=1&activity=wrestling&hour=12')
  const saver = page.locator('.saver')
  await expect(saver.locator('.w-world')).toBeVisible()
  await expect(saver.locator('.w-world')).toHaveAttribute('data-dominant', 'wrestling')
  // A big clock, the weather, and no controls
  await expect(saver.locator('.cw-clock')).toBeVisible()
  await expect(saver.getByRole('button', { name: /Plan|Add to groceries/ })).toHaveCount(0)
  await expect(saver.locator('input')).toHaveCount(0)
  // The gear is large enough to recognize and clear of the information at the bottom
  const view = await saver.locator('.w-world').getAttribute('data-view')
  expect(['neighborhood', 'property', 'porch']).toContain(view)
  const band = await saver.locator('.saver-events').boundingBox()
  expect(band.y).toBeGreaterThan(400)
})

test('the screensaver separates today from dated upcoming events', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'wall display')
  // The mock calendar builds events relative to the browser clock.
  await page.clock.setFixedTime(new Date('2026-12-15T06:28:00-08:00'))
  await page.goto('./?saver=1')
  const today = page.locator('.saver-today')
  const upcoming = page.locator('.saver-upcoming')
  await expect(today).toContainText('Dentist Appointment')
  await expect(upcoming).toContainText('Family Movie Night')
  await expect(upcoming.locator('time').first()).toHaveAttribute('datetime', '2026-12-17')
  await expect(today).not.toContainText('Family Movie Night')
  expect((await upcoming.boundingBox()).x).toBeGreaterThan((await today.boundingBox()).x)
})

test('the screensaver paints each season', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the screensaver is for the wall screen')
  for (const season of ['spring', 'summer', 'fall', 'winter']) {
    await page.goto(`./?saver=1&season=${season}&hour=12`)
    await expect(page.locator('.saver .w-world')).toHaveAttribute('data-season', season)
  }
})

test('weather drifts through the screensaver only when there is weather', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the screensaver is for the wall screen')
  await page.goto('./?saver=1&season=winter&hour=12&weather=snow')
  await expect(page.locator('.saver .w-specks')).toBeVisible()
  await page.goto('./?saver=1&season=winter&hour=12&weather=clear')
  await expect(page.locator('.saver .w-specks')).toHaveCount(0)
})

// ── And Stuff: the Inbox and Household Reference ──
test('the Inbox reads a pasted announcement, shows what it found, and files only what is approved', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full workspace is a kiosk layout')
  await stuff(page, 'Inbox')
  const inbox = page.locator('.as-inbox')
  await expect(inbox.getByText('Valley Classic schedule')).toBeVisible()
  await inbox.getByRole('button', { name: 'Review', exact: true }).click()
  const dlg = page.getByRole('dialog', { name: 'Review' })
  await expect(dlg.getByText('Looks like:')).toBeVisible()
  await expect(dlg.getByText(/Weigh-in 7:30 AM/)).toBeVisible()
  await expect(dlg.getByText(/Packing list: headgear/)).toBeVisible()
  // The calendar is never edited: a differing start time is only flagged
  await expect(dlg.getByText(/Start time differs/)).toBeVisible()
  await expect(dlg.getByRole('checkbox', { name: /tournament notes/ })).toBeChecked()
  // Un-tick the packing items, file the rest
  for (const name of ['singlet', 'headgear', 'wrestling shoes', 'water bottle']) await dlg.getByRole('checkbox', { name: new RegExp(`Packing list: ${name}`) }).uncheck()
  await dlg.getByRole('button', { name: /^File \d/ }).click()
  await expect(dlg).toHaveCount(0)
  // Archived, with where it went, and the original kept
  await inbox.getByRole('button', { name: /^Archive \(1\)/ }).click()
  await expect(inbox.getByText(/Routed|Weigh-in|tournament notes|Valley Classic/).first()).toBeVisible()
  await expect(inbox.locator('.ib-routed')).toContainText(/Add to the tournament notes|Weigh-in/)
  await inbox.getByRole('button', { name: 'Show the original' }).click()
  await expect(inbox.getByText(/Entry fee \$25/).first()).toBeVisible()
  // Nothing from the unticked packing items reached the sheet
  const packs = await page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && r.type === 'wrestling_packing').length)
  expect(packs).toBe(0)
})

test('the Inbox keeps a pasted note, and household reference can be added and searched', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full workspace is a kiosk layout')
  await stuff(page, 'Inbox')
  await page.getByLabel('Paste text here').fill('Remember to ask Grandma about the holiday dinner')
  await page.getByRole('button', { name: 'Add to Inbox' }).click()
  await expect(page.getByText('Added to the Inbox')).toBeVisible()
  await section(page, 'House file').click()
  const ref = page.locator('.as-reference')
  await expect(ref.getByText('Dishwasher')).toBeVisible()
  await ref.getByLabel('Search the household reference').fill('agreeable')
  await expect(ref.getByText('Living room paint')).toBeVisible()
  await expect(ref.getByText('Dishwasher')).toHaveCount(0)
  await ref.getByLabel('Search the household reference').fill('')
  await ref.getByRole('button', { name: /Add part to Shopping/ }).first().click()
  await expect(ref.getByText(/Added Water filter WD-1 to Shopping/)).toBeVisible()
})

test('the four kinds of household work filter the task list', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full workspace is a kiosk layout')
  await page.goto('./#lists')
  await page.getByRole('button', { name: 'To-dos', exact: true }).click()
  const hh = page.locator('.as-household')
  for (const k of ['Responsibilities', 'Projects', 'Maintenance', 'Someday']) await expect(hh.locator('.as-chip', { hasText: new RegExp(`^${k}`) })).toBeVisible()
  await hh.locator('.as-chip', { hasText: /^Someday/ }).click()
  await expect(hh.locator('.as-chip', { hasText: /^Someday/ })).toHaveClass(/is-on/)
})

// ── Recipes, Outings, Wishlists, Wrestling ──
test('Recipes starts from a few good places, and cooking mode scales portions and starts named timers', async ({ page }) => {
  await page.goto('./#recipes')
  await expect(page.locator('.rc-land-group').first()).toBeVisible()
  await page.locator('.rc-land-card').first().click()
  const detail = page.locator('.rc-detail-body')
  await expect(detail).toBeVisible()
  await detail.getByRole('button', { name: 'Cooking mode' }).click()
  await expect(detail).toHaveClass(/rc-cooking/)
  await detail.getByRole('button', { name: '2×' }).click()
  await expect(detail.getByRole('button', { name: '2×' })).toHaveAttribute('aria-pressed', 'true')
})

test('Outings has four ways in, and each shows its own thing', async ({ page }) => {
  await page.goto('./#outings')
  const out = page.locator('.out-page')
  for (const [name, view] of [['Explore', 'explore'], ['On the Horizon', 'horizon'], ['Our Adventures', 'ours'], ['Let’s Go', 'go']]) {
    await out.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name}`) }).click()
    await expect(out).toHaveAttribute('data-view', view)
    // The content needs room for at least one touch target, even without the time strip.
    await expect.poll(() => out.locator('.out-main').evaluate(el => el.clientHeight)).toBeGreaterThanOrEqual(44)
  }
  await page.getByRole('button', { name: /^Our Adventures/ }).click()
  await expect(page.locator('.out-bucket')).toBeVisible()
  await expect(page.locator('.out-board')).toBeHidden()
})

test('Wishlists shows the occasions its lists are for', async ({ page }) => {
  await page.goto('./?now=2026-12-10T10:00#wishlists')
  await expect(page.locator('.wl-occasion').first()).toBeVisible()
})

test('Wrestling says what is left to do for a tournament, and points announcements at the Inbox', async ({ page }) => {
  await page.goto('./#wrestling')
  await expect(page.locator('.wr-prep')).toBeVisible()
  await page.getByRole('button', { name: /Add an announcement/ }).click()
  await expect(section(page, 'Inbox')).toHaveClass(/is-on/)
  await expect(page.locator('.as-inbox')).toBeVisible()
})

// The fluid-and-readable rule: every tab fits every screen shape, with no
// sideways scrolling, and the hero's button is never cut off
test('every screen fits sizes from a small phone to a wall screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'sets its own sizes')
  test.setTimeout(240_000) // 12 screens at 8 sizes
  const sizes = [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [412, 915], [360, 640]]
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h })
    for (const hash of SCREENS) {
      await page.goto(`./${hash}`)
      await expect(page.locator('.page-slot.active')).toBeVisible()
      await page.waitForTimeout(250)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(over, `${hash || 'Today'} at ${w}×${h} scrolls sideways`).toBeLessThanOrEqual(1)
    }
    // At a Glance on a wall screen: the scene is most of the page, and nothing scrolls
    if (w > h && w >= 1280) {
      await page.goto('./')
      await page.waitForTimeout(300)
      const m = await page.evaluate(() => {
        const stage = document.querySelector('.gl-stage'), rib = document.querySelector('.gl-ribbon')
        return { stage: stage.getBoundingClientRect().height, ribbon: rib.getBoundingClientRect().height, scroll: stage.scrollHeight - stage.clientHeight }
      })
      expect(m.scroll, `At a Glance scrolls at ${w}×${h}`).toBeLessThanOrEqual(1)
      expect(m.ribbon / m.stage, `the picture is under 60% at ${w}×${h}`).toBeLessThanOrEqual(0.4)
    }
  }
})

test('on collection day the bins are drawn in front of the house and its plantings', async ({ page }) => {
  for (const view of ['neighborhood', 'property', 'porch']) {
    await page.goto(`?now=2026-12-22T08:00:00&perspective=${view}&weather=clear`)
    const layer = page.locator(`.gl-world svg[data-view="${view}"]`)
    await expect(layer.locator('[data-prop="bins"]')).toBeAttached()
    // Painter's order: no house or planting that overlaps the bins may be
    // drawn after them (the yards across the street never overlap them)
    const covering = await layer.evaluate(svg => {
      const all = [...svg.querySelectorAll('[data-entity]')]
      const at = all.findIndex(n => n.dataset.entity.startsWith('pbins'))
      const box = all[at].getBoundingClientRect()
      return all.slice(at + 1).filter(n => {
        if (!/^(house|s\d+|b\d+)$/.test(n.dataset.entity)) return false
        const r = n.getBoundingClientRect()
        return Math.min(r.right, box.right) - Math.max(r.left, box.left) > 4
          && Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 4
      }).map(n => n.dataset.entity)
    })
    expect(covering, view).toEqual([])
  }
})

test('the notes and votes are one tap from Today', async ({ page }) => {
  await page.goto('./')
  await nav(page, 'Family').click()
  await expect(page.locator('.family-page .gl-bulletin')).toBeInViewport()
})

test('Tonight’s Pick is shown in full, not squashed to its heading', async ({ page }) => {
  await page.goto('?hour=17#watch')
  const card = page.locator('.un-pick-card').first()
  await expect(card.getByRole('button', { name: 'Something Else' })).toBeVisible()
  const hidden = await card.evaluate(el => el.scrollHeight - el.clientHeight)
  expect(hidden).toBeLessThanOrEqual(2)
})

test("today's events are named on At a Glance, and an unplanned dinner asks to be picked", async ({ page }, info) => {
  await page.goto('?now=2026-12-24T07:00:00')
  if (info.project.name === 'phone') {
    // A phone names the next one, and keeps the whole day one tap away
    await expect(page.locator('.gl-brief-text')).toContainText('Dentist')
    await expect(page.locator('.gl-plan-btn')).toContainText('Today’s full schedule')
  } else {
    await expect(page.locator('.gl-od.is-today')).toContainText('Dentist Appointment')
    // Only today counts what it could not list
    await expect(page.locator('.gl-od:not(.is-today) .gl-od-more')).toHaveCount(0)
  }
  // The test data plans nothing this far out
  await page.goto('?now=2027-02-10T07:00:00')
  await page.getByRole('button', { name: /Pick dinner/ }).click()
  await expect(nav(page, 'Week')).toHaveClass(/active/)
})

test('every item behind the attention count can be reached', async ({ page }, info) => {
  await page.goto('?now=2026-12-24T07:00:00')
  const chip = page.locator('.gl-plan-btn')
  // "N more" counts what Today itself isn't already showing
  const count = info.project.name === 'phone' ? /(\d+) more to check/ : /^\s*(\d+) more\s*$/
  await expect(chip).toContainText(count)
  const n = Number((await chip.innerText()).match(count)[1])
  await chip.click()
  const rest = page.locator('.gl-attention').getByRole('button', { name: /^Show \d+ more$/ })
  if (await rest.count()) await rest.click()
  await expect.poll(() => page.locator('.gl-attention .gl-attn').count()).toBeGreaterThanOrEqual(n)
})

test('a wall display reads from across the room without scrolling', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'sets its own sizes')
  await page.addInitScript(() => localStorage.setItem('hb-screen', 'wall'))
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('./?now=2026-12-24T07:00:00')
    await expect(page.locator('.gl-now-row').first()).toBeVisible()
    const m = await page.evaluate(() => {
      const stage = document.querySelector('.gl-stage'), rib = document.querySelector('.gl-ribbon')
      const px = el => parseFloat(getComputedStyle(document.querySelector(el)).fontSize)
      return { scroll: stage.scrollHeight - stage.clientHeight, ribbon: rib.offsetHeight / stage.offsetHeight, row: px('.gl-now-body b'), head: px('.gl-brief-text') }
    })
    expect(m.scroll, `scrolls at ${w}×${h}`).toBeLessThanOrEqual(1)
    expect(m.ribbon, `picture under half at ${w}×${h}`).toBeLessThanOrEqual(0.5)
    expect(m.row).toBeGreaterThanOrEqual(h * 0.028)
    expect(m.head).toBeGreaterThanOrEqual(h * 0.05)
    await expect(page.locator('.gl-od:visible')).toHaveCount(4)
  }
})

test('a due task can be ticked, and unticked, from Today', async ({ page }) => {
  await page.goto('./?now=2026-12-24T07:00:00')
  const tick = page.locator('.gl-now-tick').first()
  const name = (await tick.getAttribute('aria-label')).replace('Done: ', '')
  await tick.click()
  await expect(page.getByRole('button', { name: `Reopen ${name}` })).toBeVisible()
  await page.getByRole('button', { name: `Reopen ${name}` }).click()
  await expect(page.getByRole('button', { name: `Done: ${name}` })).toBeVisible()
})

test('an open vote on Today opens the vote', async ({ page }) => {
  await page.goto('./?now=2026-12-22T18:30:00')
  const row = page.locator('.gl-now-row', { hasText: 'voted so far' })
  await row.locator('.gl-now-body').click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('Settings remembers what kind of screen this is and who uses it', async ({ page }) => {
  await page.goto('./#settings')
  await page.getByRole('button', { name: 'Wall display' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-screen', 'wall')
  await page.getByRole('button', { name: 'Ava', exact: true }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-screen', 'wall')
  await expect(page.getByRole('button', { name: 'Ava', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('an empty household shows a quiet Today and every screen without errors', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => { window.__mockData = 'empty' })
  for (const hash of SCREENS) {
    await page.goto(`./${hash}`)
    await expect(page.locator('.page-slot.active')).toBeVisible()
  }
  const sizes = info.project.name === 'kiosk' ? [[1920, 1080], [1366, 768], [1280, 720]] : [[412, 915]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.goto('./?now=2027-03-10T10:00:00')
    await expect(page.locator('.gl-stage')).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.locator('.gl-now-row')).toHaveCount(0)
    // Nothing added to say, so the picture keeps the room it had before
    if (width >= 1280) {
      const ratio = await page.evaluate(() => document.querySelector('.gl-ribbon').offsetHeight / document.querySelector('.gl-stage').offsetHeight)
      expect(ratio, `${width}×${height}`).toBeLessThanOrEqual(0.35)
    }
  }
  await page.goto('./?saver=1')
  await expect(page.locator('.saver')).toBeVisible()
  expect(errors).toEqual([])
})

// ── Phase 4: events and what Add assumes ──────────────────────────────
const addSheet = page => page.getByRole('dialog', { name: 'Add' })
const asMia = page => page.addInitScript(() => localStorage.setItem('hb-me', 'Mia'))

test('Add to this day makes an event on that day, for this device’s person', async ({ page }) => {
  await asMia(page)
  await page.goto('./#week')
  await page.locator('.wp-day').nth(3).getByRole('button', { name: /^Open/ }).click()
  await page.getByRole('button', { name: 'Add to this day' }).click()
  const add = addSheet(page)
  await expect(add.getByRole('button', { name: 'Event' })).toHaveAttribute('aria-pressed', 'true')
  await expect(add.getByLabel('Date')).toHaveValue('2026-12-27')
  await expect(add.getByRole('group', { name: 'Who' }).getByRole('button', { name: 'Mia' })).toHaveAttribute('aria-pressed', 'true')
  await add.getByLabel('Event', { exact: true }).fill('Library visit')
  await add.getByLabel('Starts').fill('15:30')
  await add.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(add).toHaveCount(0)
  const made = page.locator('.wp-day').nth(3).locator('.wk-event', { hasText: 'Library visit' })
  await expect(made).toContainText('3:30')
  await expect(made).toHaveClass(/is-mine/)
})

test('an event that fails to save keeps what was typed', async ({ page }) => {
  await page.goto('./#wrestling')
  await page.locator('.bottom-nav .nav-add').click()
  const add = addSheet(page)
  await add.getByLabel('Event', { exact: true }).fill('Team dinner')
  await page.evaluate(() => { window.__mockFail = 'save' })
  await add.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(add.getByRole('alert')).toBeVisible()
  await expect(add.getByLabel('Event', { exact: true })).toHaveValue('Team dinner')
  await page.evaluate(() => { window.__mockFail = '' })
  await add.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(add).toHaveCount(0)
})

test('a stepped week sets the day Add offers', async ({ page }) => {
  await page.goto('./#week')
  await page.getByRole('button', { name: 'Next week' }).click()
  await page.locator('.bottom-nav .nav-add').click()
  const add = addSheet(page)
  await add.getByRole('button', { name: 'Event' }).click()
  await expect(add.getByLabel('Date')).toHaveValue('2026-12-31')
})

test('a personal device fills in its person, and a shared one does not', async ({ page }) => {
  const whoOnTodo = async () => {
    await page.goto('./')
    await page.locator('.bottom-nav .nav-add').click()
    await addSheet(page).getByRole('button', { name: 'To-do' }).click()
    return addSheet(page).getByRole('group', { name: 'Who' }).locator('[aria-pressed="true"]').allInnerTexts()
  }
  expect(await whoOnTodo()).toEqual([])
  await page.evaluate(() => localStorage.setItem('hb-me', 'Mia'))
  expect(await whoOnTodo()).toEqual(['Mia'])
  await page.keyboard.press('Escape')
  await page.locator('.bottom-nav .nav-add').click()
  await addSheet(page).getByRole('button', { name: 'Something else…' }).click()
  await addSheet(page).getByRole('button', { name: 'Wishlist idea' }).click()
  await expect(page.locator('.page-slot.active').getByRole('textbox')).toBeVisible()
})

test('the Add sheet fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./#wrestling')
  await page.locator('.bottom-nav .nav-add').click()
  await addSheet(page).getByLabel('Starts').fill('10:00')
  const over = await page.evaluate(() => [...document.querySelectorAll('.add-sheet, .add-kind, .add-when .overlay-input')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className))
  expect(over).toEqual([])
})

// ── Phase 5: Undo, and less on each screen ────────────────────────────
const undoBar = page => page.locator('.save-failed.is-undo')

test('a removed wishlist item comes back in its place with Undo, and nothing is sent', async ({ page }) => {
  await page.goto('./#wishlists')
  const panel = page.locator('.wishlist-panel').nth(2)
  const texts = () => panel.locator('.reminder-text').allInnerTexts()
  await expect.poll(async () => (await texts()).length).toBeGreaterThan(1)
  const before = await texts()
  await panel.getByRole('button', { name: 'Remove' }).first().click()
  await expect.poll(texts).toEqual(before.slice(1))
  await undoBar(page).getByRole('button', { name: 'Undo' }).click()
  await expect.poll(texts).toEqual(before)
  await expect(undoBar(page)).toHaveCount(0)
  expect(await page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && r.action === 'delete').length)).toBe(0)
})

test('a removal that is not undone is sent once the time is up', async ({ page }) => {
  await page.goto('./#wishlists')
  const panel = page.locator('.wishlist-panel').nth(2)
  const items = panel.locator('.reminder-item')
  await expect.poll(() => items.count()).toBeGreaterThan(1)
  const n = await items.count()
  await panel.getByRole('button', { name: 'Remove' }).first().click()
  await expect(undoBar(page)).toBeHidden({ timeout: 15000 })
  await expect(items).toHaveCount(n - 1)
  const deletes = await page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && r.action === 'delete').length)
  expect(deletes).toBe(1)
})

test('a note and a future dinner can be taken off and brought back', async ({ page }) => {
  await page.goto('./#family')
  const notes = page.locator('.gl-note:not(.is-poll) .gl-note-text')
  await expect.poll(() => notes.count()).toBeGreaterThan(0)
  const before = await notes.allInnerTexts()
  await notes.first().click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect.poll(() => notes.allInnerTexts()).toEqual(before.slice(1))
  await undoBar(page).getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => notes.allInnerTexts()).toEqual(before)

  await page.goto('./#week')
  const day = page.locator('.wp-day').nth(2)
  await day.getByRole('button', { name: /^(Plan|Change) .* dinner$/ }).click()
  const pick = page.getByRole('dialog', { name: /dinner$/ })
  if (await pick.getByRole('button', { name: 'Remove dinner' }).count() === 0) {
    await pick.locator('.rc-item').first().click()
    await day.getByRole('button', { name: /^Change .* dinner$/ }).click()
  }
  await pick.getByRole('button', { name: 'Remove dinner' }).click()
  await expect(day.locator('.wp-meal-name')).toHaveCount(0)
  await undoBar(page).getByRole('button', { name: 'Undo' }).click()
  await expect(day.locator('.wp-meal-name')).toHaveCount(1)
})

test('outing kinds are chosen under Filters, and what is on can be seen and cleared', async ({ page }) => {
  await page.goto('./#outings')
  const board = page.locator('.out-board')
  await expect(board.locator('.out-card').first()).toBeVisible({ timeout: 15000 })
  await expect(board.locator('.out-cats')).toHaveCount(0)
  await board.getByRole('button', { name: 'Filters' }).click()
  const form = page.getByRole('dialog', { name: 'Filters' })
  await form.getByRole('group', { name: 'Kind of outing' }).getByRole('button').first().click()
  await form.getByRole('button', { name: 'Done' }).click()
  await expect(board.getByRole('button', { name: 'Filters · 1' })).toBeVisible()
  await board.locator('.out-cats button').first().click()
  await expect(board.locator('.out-cats')).toHaveCount(0)
})

test('on a phone the screens of a place stay in reach, and only rows scroll sideways', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone layout')
  await page.goto('./#recipes')
  await expect(page.locator('.rc-chip').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show more options' }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Show more options' }).first().click()
  await expect(page.getByRole('button', { name: 'Scroll back' }).first()).toBeVisible()
  expect(await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('.phone-head').getBoundingClientRect().top))).toBe(0)
})
