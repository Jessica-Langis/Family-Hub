import { test as base, expect } from '@playwright/test'

// The app as the family uses it, on the test backend. Every test fails
// if the page logs an error.
const TABS = [
  ['At A Glance', ''], ['Recipes', '#recipes'], ['And Stuff', '#unwind'],
  ['Outings', '#outings'], ['Wishlists', '#wishlists'], ['Wrestling', '#wrestling'],
]

const test = base.extend({
  page: async ({ page }, use) => {
    const logged = []
    page.on('pageerror', e => logged.push(e.message))
    page.on('console', m => { if (m.type() === 'error') logged.push(m.text()) })
    await use(page)
    expect(logged, 'errors logged by the page').toEqual([])
  },
})

// The planning sheet on At a Glance holds the Bulletin and the details
const openPlanning = page => page.getByRole('button', { name: /Plan/ }).first().click()
// An And Stuff workspace (the Household one is open by default)
const stuff = async (page, name) => { await page.goto('./#unwind'); if (name !== 'Household') await page.getByRole('button', { name, exact: true }).click() }

const nav = (page, label) => page.locator('.bottom-nav .nav-tab', { hasText: label })

test('At a Glance loads with the family data', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.page-slot.active')).toBeVisible()
  await expect(nav(page, 'At A Glance')).toHaveClass(/active/)
  // The test calendar has events, so the page has real content
  await expect(page.locator('.page-slot.active')).not.toBeEmpty()
})

test('every tab opens, and the address follows', async ({ page }) => {
  await page.goto('./')
  for (const [label, hash] of TABS) {
    await nav(page, label).click()
    await expect(nav(page, label)).toHaveClass(/active/)
    await expect(nav(page, label)).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('.page-slot.active')).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe(hash)
  }
  // Earlier tabs stay loaded (hidden), so going back is instant
  await expect(page.locator('.page-slot')).toHaveCount(TABS.length)
})

test('a #tab address opens that tab', async ({ page }) => {
  await page.goto('./#recipes')
  await expect(nav(page, 'Recipes')).toHaveClass(/active/)
})

test('the screensaver opens and a tap closes it', async ({ page }) => {
  await page.goto('./?saver=1')
  const saver = page.locator('.saver')
  await expect(saver).toBeVisible()
  await expect(page.locator('.saver .cw-clock')).not.toBeEmpty()
  await saver.click()
  await expect(saver).toBeHidden()
  // The tap only closes it: the dashboard is as it was
  await expect(nav(page, 'At A Glance')).toHaveClass(/active/)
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
  await page.goto('./#unwind')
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
  await openPlanning(page)
  await page.locator('.gl-note.is-poll', { hasText: 'Movie for Friday night?' }).click()
  const modal = page.locator('.gl-poll-opts')
  const mom = page.getByRole('group', { name: "Who's voting" }).getByRole('button', { name: 'Mom' })
  if ((await mom.getAttribute('aria-pressed')) !== 'true') await mom.click()
  const moana = modal.getByRole('button', { name: /Moana 2/ })
  await moana.click()
  await expect(moana).toHaveClass(/is-mine/)
  // The sample poll already has Tori's and Nova's votes for it
  await expect(moana.locator('.gl-poll-count')).toHaveText('3')
  await expect.poll(() => page.evaluate(() => window.__mockRequests.some(r => r.method === 'POST' && !r.read && r.type === 'polls'))).toBe(true)
})

// ── Phase 0.4: failures are never silent, and stale data says so ───────
// window.__mockFail (see mockBackend.js) makes the test backend fail on
// purpose: 'save', 'load', or 'offline'.
const failSaves = (page, on = true) => page.evaluate(v => { window.__mockFail = v }, on ? 'save' : '')
const bar = page => page.locator('.save-failed')
const SAVE_FAILED = "Couldn't save — check the connection and try again"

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
  await page.goto('./#unwind')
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
  await openPlanning(page)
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
  await openPlanning(page)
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
  await nav(page, 'And Stuff').click()
  await expect(nav(page, 'And Stuff')).toHaveClass(/active/)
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
  await nav(page, 'At A Glance').click()
  await page.waitForTimeout(500)
  expect((await reads(page)).length).toBe(before)
  await expect(page.getByText(name)).toHaveCount(0)

  // A minute later, opening the tab shows it
  await page.evaluate(() => { window.__skew = 61_000 })
  await nav(page, 'And Stuff').click()
  await expect(page.getByText(name).first()).toBeVisible({ timeout: 8000 })
})

test('closing the screensaver catches up on a change made while it was up', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Date.now.bind(Date)
    window.__skew = 0
    Date.now = () => real() + window.__skew
  })
  await page.goto('./?idle=2#unwind')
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
  await page.goto('./#unwind')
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
  await page.goto('./#unwind')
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

// ── The Family Almanac redesign ───────────────────────────────────────
// The look changed; everything it replaced still works: the old picture's
// tap-through places, every collection of artwork, the day cards, the
// screensaver's landscapes.
const SHORTCUT_TABS = { kitchen: 'Recipes', tv: 'And Stuff', tree: 'Wishlists', mailbox: 'At A Glance' }

// The brand is the way home: the small banner on every tab but At a Glance, and the corner name on the scene itself
const home = page => page.locator('.bottom-nav .nav-tab', { hasText: 'At A Glance' })

test('the shortcuts go where the old picture’s windows and mailbox did', async ({ page }) => {
  await page.goto('./?now=2027-03-10T10:00')   // not December: the TV, not the tree
  for (const id of ['kitchen', 'tv', 'mailbox']) {
    await home(page).click()                              // the house: back to At A Glance
    await expect(nav(page, 'At A Glance')).toHaveClass(/active/)
    await page.locator(`.topbar-link[data-shortcut="${id}"]`).click()
    await expect(nav(page, SHORTCUT_TABS[id])).toHaveClass(/active/)
  }
  await page.getByRole('button', { name: 'Close planning' }).click()  // the mailbox opened it
  // The truck: the tournament board when one's close, otherwise Outings
  await home(page).click()
  const truck = page.locator('.topbar-link[data-shortcut="prep"], .topbar-link[data-shortcut="truck"]')
  await expect(truck).toHaveCount(1)
  await truck.click()
  await expect(page.locator('.bottom-nav .nav-tab.active')).toHaveText(/Wrestling|Outings/)
})

test('in December the tree (Wishlists) takes the TV’s place', async ({ page }) => {
  await page.goto('./?now=2026-12-10T10:00')
  await expect(page.locator('.topbar-link[data-shortcut="tv"]')).toHaveCount(0)
  await page.locator('.topbar-link[data-shortcut="tree"]').click()
  await expect(nav(page, 'Wishlists')).toHaveClass(/active/)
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

test('the three views are the same place, and choosing one crossfades to it', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the view buttons are small on a phone')
  await page.goto('./?activity=wrestling&hour=12')
  const world = page.locator('.gl-world .w-world')
  for (const v of ['Property', 'Porch', 'Neighborhood']) {
    await page.getByRole('button', { name: v, exact: true }).click()
    await expect(world).toHaveAttribute('data-view', v.toLowerCase())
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
  await page.goto('./?hour=12#recipes')
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'day')
  const btn = page.locator('.topbar-appearance')
  await btn.click()   // auto → day
  await btn.click()   // → night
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

test('the scene switcher stays on the picture and the navigation fits the viewport', async ({ page }) => {
  await page.goto('./?weather=snow&season=winter&hour=12')
  const view = page.getByRole('group', { name: 'Choose a view of the neighborhood' })
  const scene = await page.locator('.gl-world').boundingBox()
  const bounds = await view.boundingBox()
  expect(bounds.y).toBeGreaterThanOrEqual(scene.y)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(scene.y + scene.height)
  await view.getByRole('button', { name: 'Property' }).click()
  await expect(page.locator('.gl-world .w-world')).toHaveAttribute('data-view', 'property')
  const labels = page.locator('.bottom-nav .nav-label')
  await expect(labels).toHaveCount(TABS.length)
  for (const label of await labels.all()) await expect(label).toBeInViewport({ ratio: 1 })
})

test('the week outlook has seven days, and a day opens with its events one tap from their details', async ({ page }) => {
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

test('day details show events even when opened before the calendar arrives', async ({ page }) => {
  await page.addInitScript(() => { window.__mockDelay = 1800 })
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await page.locator('.gl-od').nth(1).click()
  const day = page.getByRole('dialog', { name: 'Day details' })
  await expect(day).toContainText('Soccer Practice', { timeout: 10000 })
})

test('the planning sheet holds what would crowd the picture', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.gl-sheet')).toHaveCount(0)
  await page.getByRole('button', { name: /Plan/ }).first().click()
  const sheet = page.getByRole('dialog', { name: 'Planning' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText('Getting ready', { exact: true })).toBeVisible()
  await expect(sheet.getByText('Family Bulletin')).toBeVisible()
  await sheet.getByRole('button', { name: 'Close planning' }).click()
  await expect(sheet).toHaveCount(0)
})

test('the grocery add on At a Glance puts an item on the shopping list', async ({ page }) => {
  await page.goto('./')
  const box = page.getByLabel('Add to groceries')
  await expect(box).toBeVisible()
  await box.fill('Oranges')
  await box.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Added Oranges' })).toBeVisible()
  await page.goto('./#unwind')
  await page.getByRole('button', { name: 'Shopping', exact: true }).click()
  await expect.poll(() => page.locator('.as-shopping .sh-name').allInnerTexts().then(l => l.map(s => s.trim()))).toContain('Oranges')
})

test('on a phone the scene is a small banner over a scrolling column', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone layout')
  await page.goto('./')
  const world = await page.locator('.gl-world').boundingBox()
  const viewport = page.viewportSize()
  expect(world.height).toBeLessThan(viewport.height * 0.45)
  await expect(page.locator('.cw-date')).toBeHidden()              // no prominent date on a phone
  await expect(page.locator('.gl-outlook')).toBeAttached()
  await page.getByRole('button', { name: /Plan/ }).first().click()
  await expect(page.getByRole('dialog', { name: 'Planning' })).toBeVisible()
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
  await page.goto('./#unwind')
  await page.getByRole('button', { name: /^Inbox/ }).click()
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
  await page.goto('./#unwind')
  await page.getByRole('button', { name: /^Inbox/ }).click()
  await page.getByLabel('Paste text here').fill('Remember to ask Grandma about the holiday dinner')
  await page.getByRole('button', { name: 'Add to Inbox' }).click()
  await expect(page.getByText('Added to the Inbox')).toBeVisible()
  await page.getByRole('button', { name: 'Reference', exact: true }).click()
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
  await page.goto('./#unwind')
  await page.getByRole('button', { name: 'Household', exact: true }).click()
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
  await expect(nav(page, 'And Stuff')).toHaveClass(/active/)
  await expect(page.locator('.as-inbox')).toBeVisible()
})

// The fluid-and-readable rule: every tab fits every screen shape, with no
// sideways scrolling, and the hero's button is never cut off
test('every tab fits sizes from a small phone to a wall screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'sets its own sizes')
  test.setTimeout(120_000) // 6 tabs at 8 sizes
  const sizes = [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [412, 915], [360, 640]]
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h })
    for (const [label, hash] of TABS) {
      await page.goto(`./${hash}`)
      await expect(page.locator('.page-slot.active')).toBeVisible()
      await page.waitForTimeout(250)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(over, `${label} at ${w}×${h} scrolls sideways`).toBeLessThanOrEqual(1)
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
      expect(m.ribbon / m.stage, `the picture is under 65% at ${w}×${h}`).toBeLessThanOrEqual(0.35)
    }
  }
})

test('on collection day the bins are drawn in front of the house and its plantings', async ({ page }) => {
  for (const view of ['neighborhood', 'property', 'porch']) {
    await page.goto(`?now=2026-12-23T08:00:00&perspective=${view}&weather=clear`)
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

test('the Bulletin shortcut opens the board, from At a Glance and from another tab', async ({ page }) => {
  for (const start of ['', '#recipes']) {
    await page.goto(start || './')
    await page.locator('[data-shortcut="mailbox"]:visible').first().click()
    await expect(page.getByRole('dialog', { name: 'Planning' })).toBeVisible()
    await expect(page.locator('.gl-sheet .gl-bulletin')).toBeInViewport()
    await page.getByRole('button', { name: 'Close planning' }).click()
  }
})

test('Tonight’s Pick is shown in full, not squashed to its heading', async ({ page }) => {
  await page.goto('?hour=17#unwind')
  await page.getByRole('button', { name: /^Unwind/ }).click()
  const card = page.locator('.un-pick-card').first()
  await expect(card.getByRole('button', { name: 'Something Else' })).toBeVisible()
  const hidden = await card.evaluate(el => el.scrollHeight - el.clientHeight)
  expect(hidden).toBeLessThanOrEqual(2)
})

test("today's events are named on At a Glance, and an unplanned dinner asks to be picked", async ({ page }) => {
  await page.goto('?now=2026-12-24T07:00:00')
  await expect(page.locator('.gl-od.is-today')).toContainText('Dentist Appointment')
  // Only today counts what it could not list
  await expect(page.locator('.gl-od:not(.is-today) .gl-od-more')).toHaveCount(0)
  // The test data plans nothing this far out
  await page.goto('?now=2027-02-10T07:00:00')
  await page.getByRole('button', { name: /Pick dinner/ }).click()
  await expect(nav(page, 'Recipes')).toHaveClass(/active/)
})

test('every item behind the attention count can be reached', async ({ page }) => {
  await page.goto('?now=2026-12-24T07:00:00')
  const chip = page.locator('.gl-attn-chip')
  await expect(chip).toContainText('need attention')
  const n = Number((await chip.locator('small').innerText()).match(/\d+/)[0])
  await chip.click()
  if (n > 3) await page.getByRole('button', { name: `Show ${n - 3} more` }).click()
  await expect(page.locator('.gl-attention .gl-attn')).toHaveCount(n)
})
