import { test, expect } from '@playwright/test'
import { SAMPLE_HOUSEHOLD } from '../src/test/sampleHousehold.js'

const PROFILE = { ...SAMPLE_HOUSEHOLD, peopleFrom: 'sheet', location: null }
const BARE = { people: [{ name: 'Mom', role: 'parent' }], peopleFrom: 'tabs', collection: null, packing: null, kidSuggestions: null, outingStarters: null, location: null }
const KEY = 'fh_cache_household_v1'

// The simulated script: `script.mode` is what it does right now
async function open(page, { mode = 'ok', household = PROFILE, saved = null, hash = '' } = {}) {
  const script = { mode, household }
  await page.route(url => !url.hostname.startsWith('localhost'), route => route.abort())
  await page.route('https://script.invalid/**', async route => {
    if (script.mode === 'down') return route.abort('internetdisconnected')
    const json = body => route.fulfill({ json: body, headers: { 'Access-Control-Allow-Origin': '*' } })
    if (script.mode === 'missing') return route.fulfill({ status: 404, body: 'Not found' })
    if (script.mode === 'expired') return json({ error: 'unauthorized', authRequired: true, code: 'auth' })
    const body = route.request().postData() || ''
    const field = name => body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`))?.[1]
    const one = type => (type === 'household' ? script.household : [])
    const reads = field('reads')
    return json(reads ? { results: JSON.parse(reads).map(r => one(r.type)) } : one(field('type')))
  })
  await page.addInitScript(([key, saved]) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('fh_session', JSON.stringify({ token: 't', expiresAt: '2099-01-01', email: 'x' }))
    if (saved) localStorage.setItem(key, JSON.stringify({ value: saved, ts: Date.now() }))
  }, [KEY, saved])
  await page.goto(`./${hash}`)
  return script
}
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.value ?? null, KEY)
const gap = page => page.locator('.hh-gap')

for (const mode of ['down', 'missing']) {
  test(`a new device says so when the script is ${mode}, saves nothing, and recovers`, async ({ page }) => {
    const script = await open(page, { mode })
    await expect(gap(page)).toContainText('haven’t loaded')
    await expect(page.locator('.gl-stage')).toBeVisible()
    expect(await saved(page)).toBeNull()
    script.mode = 'ok'
    await gap(page).getByRole('button', { name: 'Try again' }).click()
    await expect(gap(page)).not.toContainText('haven’t loaded')
    expect((await saved(page)).people).toEqual(PROFILE.people)
  })
}

for (const mode of ['down', 'missing']) {
  test(`saved details stay in use when the script is ${mode}`, async ({ page }) => {
    await open(page, { mode, saved: PROFILE, hash: '#wishlists' })
    await expect(page.getByText('Ava', { exact: false }).first()).toBeVisible()
    await page.waitForTimeout(1500)
    await expect(gap(page)).toHaveCount(0)
    expect(await saved(page)).toEqual(PROFILE)
  })
}

test('an incomplete answer is reported on a new device', async ({ page }) => {
  await open(page, { household: BARE })
  await expect(gap(page)).toContainText('incomplete: names, packing list, bin night, home location')
})

test('an incomplete answer does not erase saved details', async ({ page }) => {
  await open(page, { household: BARE, saved: PROFILE })
  await page.waitForTimeout(1500)
  const kept = await saved(page)
  expect(kept.people).toEqual(PROFILE.people)
  expect(kept.packing).toEqual(PROFILE.packing)
  expect(kept.collection).toEqual(PROFILE.collection)
})

test('an expired sign-in asks to sign in again and keeps what the device had', async ({ page }) => {
  await open(page, { mode: 'expired', saved: PROFILE })
  await expect(page.getByText('Sign in with a family Google account')).toBeVisible()
  await expect(page.locator('.gl-stage')).toHaveCount(0)
  expect(await saved(page)).toEqual(PROFILE)
})

test('a visitor who is not signed in sees only the sign-in page', async ({ page }) => {
  await page.route(url => !url.hostname.startsWith('localhost'), route => route.abort())
  const asked = []
  page.on('request', r => { if (r.url().includes('script.invalid')) asked.push(r.url()) })
  await page.goto('./')
  await expect(page.getByText('Sign in with a family Google account')).toBeVisible()
  expect(asked).toEqual([])
})

test('losing the network keeps the open app usable', async ({ page, context }) => {
  await open(page, { saved: PROFILE })
  await expect(page.locator('.gl-stage')).toBeVisible()
  await context.setOffline(true)
  for (const hash of ['#week', '#lists', '#family', '#wishlists', '']) {
    await page.evaluate(h => { window.location.hash = h }, hash)
    await expect(page.locator('.page-slot.active')).toBeVisible()
  }
  expect(await saved(page)).toEqual(PROFILE)
})

test('a waiting update is not loaded until the site can be reached', async ({ page, context }) => {
  await open(page, { saved: PROFILE, hash: '?saver=1' })
  await expect(page.locator('.saver')).toBeVisible()
  await page.evaluate(() => { window.__same = true })
  const announce = () => page.evaluate(() => {
    document.documentElement.dataset.updateReady = 'next'
    window.dispatchEvent(new CustomEvent('fh-update-ready'))
  })
  await context.setOffline(true)
  await announce()
  await page.waitForTimeout(2000)
  expect(await page.evaluate(() => window.__same)).toBe(true)
  await context.setOffline(false)
  await announce()
  await page.waitForFunction(() => !window.__same)
})

test('the notice leaves every control reachable on a phone, and stays dismissed', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await open(page, { household: BARE })
  await expect(gap(page)).toBeVisible()
  await page.locator('[data-shortcut="settings"]:visible').first().click({ timeout: 5000 })
  await expect(page).toHaveURL(/#settings/)
  await page.locator('.bottom-nav button').first().click({ timeout: 5000 })
  await gap(page).getByRole('button', { name: 'Dismiss' }).click()
  await page.reload()
  await expect(page.locator('.gl-stage')).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(gap(page)).toHaveCount(0)
})
