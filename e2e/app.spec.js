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
  await expect(page.locator('.saver-clock')).not.toBeEmpty()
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
  await page.goto('./#unwind')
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
  const writes = () => page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && r.type === 'chores').length)
  await expect.poll(writes).toBe(2)
  // …and the reload that follows still has it done
  await expect.poll(writes, { timeout: 8000 }).toBe(2)
  await expect(tick).toHaveCount(0)
})

test('a poll vote counts', async ({ page }) => {
  await page.goto('./')
  await page.locator('.gl-note.is-poll', { hasText: 'Movie for Friday night?' }).click()
  const modal = page.locator('.gl-poll-opts')
  const mom = page.getByRole('group', { name: "Who's voting" }).getByRole('button', { name: 'Mom' })
  if ((await mom.getAttribute('aria-pressed')) !== 'true') await mom.click()
  const moana = modal.getByRole('button', { name: /Moana 2/ })
  await moana.click()
  await expect(moana).toHaveClass(/is-mine/)
  // The sample poll already has Tori's and Nova's votes for it
  await expect(moana.locator('.gl-poll-count')).toHaveText('3')
  await expect.poll(() => page.evaluate(() => window.__mockRequests.some(r => r.method === 'POST' && r.type === 'polls'))).toBe(true)
})

// ── Phase 0.4: failures are never silent, and stale data says so ───────
// window.__mockFail (see mockBackend.js) makes the test backend fail on
// purpose: 'save', 'load', or 'offline'.
const failSaves = (page, on = true) => page.evaluate(v => { window.__mockFail = v }, on ? 'save' : '')
const bar = page => page.locator('.save-failed')
const SAVE_FAILED = "Couldn't save — check the connection and try again"

test('a failed save shows the shared message, and Retry saves it (hub table)', async ({ page }, info) => {
  test.skip(info.project.name !== 'kiosk', 'the full Shopping column is a kiosk layout')
  await page.goto('./#unwind')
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
  const adds = await page.evaluate(() => window.__mockRequests.filter(r => r.method === 'POST' && r.type === 'chores').length)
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
