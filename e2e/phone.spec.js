import { test as base, expect } from '@playwright/test'

// The phone presentation: what's where, how Back behaves, and the things
// the family does most. Same invented household and day as app.spec.js.
const test = base.extend({
  page: async ({ page }, use, info) => {
    info.skip(info.project.name !== 'phone', 'the phone layout')
    const logged = []
    page.on('pageerror', e => logged.push(e.message))
    page.on('console', m => { if (m.type() === 'error') logged.push(m.text()) })
    await page.clock.setSystemTime(new Date('2026-12-24T09:00:00-08:00'))
    await use(page)
    expect(logged, 'errors logged by the page').toEqual([])
  },
})

const nav = (page, label) => page.locator('.bottom-nav .nav-tab', { hasText: label })
const hash = page => page.evaluate(() => window.location.hash)
const inView = async (page, locator) => {
  const box = await locator.boundingBox()
  const bar = await page.locator('.bottom-nav').boundingBox()
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
}

test('the next event and tonight’s dinner are on screen without scrolling', async ({ page }) => {
  for (const [width, height] of [[360, 800], [390, 844], [412, 915]]) {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await expect(page.locator('.gl-brief-text')).toContainText('Dentist')
    await inView(page, page.locator('.gl-brief-text'))
    await inView(page, page.locator('.gl-dinner-chip'))
    const scene = await page.locator('.gl-world').boundingBox()
    expect(scene.height).toBeGreaterThanOrEqual(160)
    expect(Math.round(scene.height)).toBeLessThanOrEqual(220)
  }
})

test('dinner changes within three taps from Today', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /^Change tonight/ }).click()           // 1
  const picker = page.getByRole('dialog', { name: /dinner$/ })
  const meal = (await picker.locator('.rc-item-title').nth(1).innerText()).trim()
  await picker.locator('.rc-item').nth(1).click()                                // 2
  await expect(picker).toHaveCount(0)
  await expect(page.locator('.wp-day.is-today .wp-meal-name')).toHaveText(meal)
})

test('tomorrow is one tap away, and coming up names what follows', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.gl-up-row')).toHaveCount(3)
  await nav(page, 'Week').click()
  await expect(page.locator('.wp-day').nth(1)).toContainText('Tomorrow')
  await expect(page.locator('.wp-day').nth(1)).toContainText('Soccer Practice')
})

test('a day opens from Week even before the calendar arrives, and an event from Coming up', async ({ page }) => {
  await page.addInitScript(() => { window.__mockDelay = 1800 })
  await page.goto('./#week', { waitUntil: 'domcontentloaded' })
  await page.locator('.wp-day').nth(1).getByRole('button', { name: /^Open / }).click()
  const day = page.getByRole('dialog', { name: 'Day details' })
  await expect(day).toContainText('Soccer Practice', { timeout: 10000 })
  await day.locator('.gl-day-row').first().click()
  await expect(page.getByRole('dialog', { name: 'Event details' })).toBeVisible()
  await page.goto('./')
  await page.locator('.gl-up-row').first().click()
  await expect(page.getByRole('dialog', { name: 'Event details' })).toBeVisible()
})

test('Back closes a sheet first, then goes up, then to Today', async ({ page }) => {
  await page.goto('./')
  await nav(page, 'Family').click()
  await page.locator('.fam-place.is-outings').click()
  await expect.poll(() => hash(page)).toBe('#outings')
  await page.locator('.bottom-nav .nav-add').click()
  await expect(page.getByRole('dialog', { name: 'Add' })).toBeVisible()
  await page.waitForTimeout(100)
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await hash(page)).toBe('#outings')
  await page.goBack()
  await expect.poll(() => hash(page)).toBe('#family')
  await expect(nav(page, 'Family')).toHaveClass(/active/)
  await page.goBack()
  await expect.poll(() => hash(page)).toBe('')
  await expect(nav(page, 'Today')).toHaveClass(/active/)
})

test('a sheet closed on screen leaves nothing for Back to trip on', async ({ page }) => {
  await page.goto('./')
  await nav(page, 'Lists').click()
  await page.locator('.bottom-nav .nav-add').click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForTimeout(150)
  await page.goBack()
  await expect(nav(page, 'Today')).toHaveClass(/active/)
})

test('switching places does not pile up, and the header arrow goes up', async ({ page }) => {
  await page.goto('./')
  await nav(page, 'Week').click()
  await page.getByRole('button', { name: 'Tournaments', exact: true }).click()
  await page.getByRole('button', { name: 'Back to Week' }).click()
  await expect.poll(() => hash(page)).toBe('#week')
  await page.getByRole('button', { name: 'Recipes', exact: true }).click()
  await nav(page, 'Lists').click()
  await expect.poll(() => hash(page)).toBe('#lists')
  await nav(page, 'Family').click()
  await expect.poll(() => hash(page)).toBe('#family')
  await page.goBack()
  await expect(nav(page, 'Today')).toHaveClass(/active/)
})

test('a screen opened by its address still has a way up', async ({ page }) => {
  await page.goto('./#wishlists')
  await page.getByRole('button', { name: 'Back to Family' }).click()
  await expect.poll(() => hash(page)).toBe('#family')
})

test('a grocery goes on in two taps from Lists, and one tap ticks it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('as_section', 'shopping'))
  await page.goto('./')
  await nav(page, 'Lists').click()                          // 1
  const quick = page.getByLabel('Quick add')
  await quick.click()                                       // 2
  await quick.fill('Kiwis')
  await quick.press('Enter')
  await page.getByRole('button', { name: 'Bought: Kiwis' }).click()
  // Bought things fold away, and can be opened again
  const cart = page.getByRole('button', { name: /^In the cart/ })
  await expect(page.getByRole('button', { name: 'Not bought: Kiwis' })).toHaveCount(0)
  await cart.click()
  await expect(page.getByRole('button', { name: 'Not bought: Kiwis' })).toBeVisible()
})

test('an item is removed from its details, with Undo', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('as_section', 'shopping'))
  await page.goto('./#lists')
  await page.locator('.as-shopping .sh-item-body', { hasText: 'Milk' }).click()
  await page.getByRole('dialog', { name: 'Milk' }).getByRole('button', { name: 'Remove' }).click()
  await expect(page.locator('.sh-item', { hasText: 'Milk' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('.sh-item', { hasText: 'Milk' })).toHaveCount(1)
})

test('list filters are behind Filter, and every one is still there', async ({ page }) => {
  await page.goto('./#lists')
  await page.getByRole('button', { name: 'To-dos', exact: true }).click()
  const hh = page.locator('.as-household')
  await expect(hh.getByRole('group', { name: 'Whose tasks' })).toBeVisible()
  await expect(hh.getByRole('group', { name: 'Kind of work' })).toHaveCount(0)
  await hh.getByRole('button', { name: 'Filter' }).click()
  await hh.locator('.as-chip', { hasText: /^Someday/ }).click()
  await expect(hh.getByRole('button', { name: 'Someday', exact: true })).toBeVisible()
})

test('Family shows its places, and outings are two taps from anywhere', async ({ page }) => {
  await page.goto('./')
  await nav(page, 'Family').click()
  await expect(page.locator('.fam-place')).toHaveCount(3)
  await expect(page.locator('.family-page .gl-note').first()).toBeVisible()
  for (const [id, where] of [['outings', '#outings'], ['watch', '#watch'], ['wishlists', '#wishlists']]) {
    await page.locator(`.fam-place.is-${id}`).click()
    await expect.poll(() => hash(page)).toBe(where)
    await page.getByRole('button', { name: 'Back to Family' }).click()
    await expect.poll(() => hash(page)).toBe('#family')
  }
})

test('no screen scrolls sideways on a narrow or turned phone', async ({ page }) => {
  for (const [width, height] of [[360, 800], [844, 390]]) {
    await page.setViewportSize({ width, height })
    for (const h of ['', '#week', '#recipes', '#wrestling', '#lists', '#family', '#outings', '#watch', '#wishlists', '#settings']) {
      await page.goto(`./${h}`)
      await page.waitForTimeout(250)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${h} at ${width}`).toBeLessThanOrEqual(1)
    }
  }
})

test('long names wrap instead of spilling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(() => localStorage.setItem('as_section', 'shopping'))
  await page.goto('./#lists')
  const long = 'Extra-large-family-size-unsweetened-vanilla-oat-milk-from-the-far-aisle'
  await page.getByLabel('Quick add').fill(long)
  await page.getByLabel('Quick add').press('Enter')
  await expect(page.locator('.sh-item', { hasText: long })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})
