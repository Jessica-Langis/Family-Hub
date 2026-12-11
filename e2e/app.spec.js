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
  await expect.poll(names).toContain('Milk')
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
