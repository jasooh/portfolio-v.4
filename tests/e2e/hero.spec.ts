import { expect, keepLocal, pageWithoutJs, test } from './helpers'

// The full fixture: name 'Test Person', phrases Developer and Maker, status 'Open to work.', no "currently".
const NAME = 'Test Person'
const hero = '#top'
const nameText = (page: import('@playwright/test').Page) =>
  page.locator(`${hero} h1 > span`).evaluateAll((els) => els.map((e) => e.textContent).join(' '))

test('the h1 is named with the stored name, not whatever its letters show', async ({ page }) => {
  await page.goto('/')
  const h1 = page.getByRole('heading', { level: 1 })
  await expect(h1).toHaveAccessibleName(NAME)
  // The letters themselves are hidden from screen readers (they scramble during the entrance).
  for (const span of await h1.locator('span').all())
    await expect(span).toHaveAttribute('aria-hidden', 'true')
})

test('the name settles to the real words after the entrance', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  await expect(page.locator(hero)).not.toHaveAttribute('data-hero', 'intro')
})

test('the entrance plays once per visit', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  await page.reload()
  // Second load in the same tab: no strip, and the name never scrambles.
  for (const wait of [0, 300, 1000]) {
    await page.waitForTimeout(wait)
    expect(await nameText(page)).toBe(NAME)
  }
})

test('the phrase line is never empty while it changes', async ({ page }) => {
  await page.goto('/')
  const say = page.locator(`${hero} [data-intro] [data-say]`)
  const seen = new Set<string>()
  for (let i = 0; i < 30; i++) {
    const text = (await say.textContent()) ?? ''
    expect(text.trim()).not.toBe('')
    seen.add(text)
    await page.waitForTimeout(250)
  }
  // It moved on from the first phrase at least once in those 7.5 seconds.
  expect(seen.size).toBeGreaterThan(1)
})

test('with reduced motion the name is readable at once and nothing scrambles', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL })
  await keepLocal(context)
  const page = await context.newPage()
  await page.goto('/')
  for (const wait of [0, 300, 1200]) {
    await page.waitForTimeout(wait)
    expect(await nameText(page)).toBe(NAME)
    await expect(page.locator(hero)).not.toHaveAttribute('data-hero', 'intro')
  }
  await expect(page.locator(`${hero} [data-intro] [data-say]`)).toHaveText('Developer')
  await expect(page.locator(`${hero} .caret`)).toHaveCSS('animation-name', 'none')
  await context.close()
})

test('with JavaScript off the name, every phrase, the status and no empty lines show', async ({
  browser,
  baseURL,
}) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.goto('/')
  const section = page.locator(hero)
  await expect(section.locator('h1')).toBeVisible()
  expect(await nameText(page)).toBe(NAME)
  await expect(section.locator('[data-say]')).toBeVisible()
  await expect(section.locator('[data-say]')).toHaveText('Developer / Maker')
  await expect(section.getByText('Open to work.')).toBeVisible()
  // "currently" is empty in the fixture: its line is not there at all, so it leaves no gap.
  const about = section.locator('[data-about] > p')
  await expect(about).toHaveCount(1)
  await page.context().close()
})

test('the drawing is hidden from screen readers and the hero fills the screen', async ({
  page,
}) => {
  await page.goto('/')
  const canvases = page.locator(`${hero} canvas`)
  expect(await canvases.count()).toBeGreaterThan(0)
  for (const c of await canvases.all()) {
    const hidden = await c.evaluate((el) => el.closest('[aria-hidden="true"]') !== null)
    expect(hidden).toBe(true)
  }
  const box = await page.locator(hero).boundingBox()
  const vh = page.viewportSize()!.height
  expect(box!.height).toBeGreaterThanOrEqual(Math.min(vh, 560) - 1)
})

test('the hero never scrolls sideways', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(800)
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw).toBeLessThanOrEqual(cw)
})
