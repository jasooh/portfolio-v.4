import { expect, test } from './helpers'

test('the page sits on the paper colour', async ({ page }) => {
  await page.goto('/')
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(bg).toBe('rgb(236, 237, 239)')
})

test('headings use League Gothic and body text uses Host Grotesk', async ({ page }) => {
  await page.goto('/')
  const h1 = await page.locator('h1').first().evaluate((el) => getComputedStyle(el).fontFamily)
  expect(h1).toContain('League Gothic')
  const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
  expect(body).toContain('Host Grotesk')
})

test('h2 shows in capitals while the stored text keeps its own capitals', async ({ page }) => {
  await page.goto('/')
  const h2 = page.locator('#contact-heading')
  await expect(h2).toHaveCSS('text-transform', 'uppercase')
  expect(await h2.textContent()).toMatch(/[a-z]/)
  expect(await h2.textContent()).toMatch(/^[A-Z]/)
})

test('the menu is fixed and blends with the page', async ({ page }) => {
  await page.goto('/')
  const header = page.locator('header').first()
  await expect(header).toHaveCSS('position', 'fixed')
  await expect(header).toHaveCSS('mix-blend-mode', 'difference')
  await expect(header.locator('a[href="#top"]')).toBeVisible()
})

test('the 404 page uses the same fonts and still links home', async ({ page }) => {
  await page.goto('/nope')
  const h1 = await page.locator('h1').evaluate((el) => getComputedStyle(el).fontFamily)
  expect(h1).toContain('League Gothic')
  const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
  expect(body).toContain('Host Grotesk')
  await expect(page.getByRole('link', { name: /home/i })).toHaveAttribute('href', '/')
})

for (const path of ['/', '/work/acme', '/nope']) {
  test(`no sideways scroll on ${path}`, async ({ page }) => {
    await page.goto(path)
    const [sw, cw] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ])
    expect(sw).toBeLessThanOrEqual(cw)
  })
}
